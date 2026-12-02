import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react'
import { supabase } from '../../lib/supabase'
import { useIsMobile } from '../../hooks/useIsMobile'
import { cardStyle, cardTitleStyle, inputStyle, labelStyle, primaryButton, ghostButton } from './ui'

// Analytics: € do dia = encomendas PAGAS do admin (dia do pagamento, hora de Lisboa)
// + vendas fora do site escritas à mão (Instagram…); mensagens enviadas por dia (à mão) e metas do mês.

type PaidOrder = { total: number; refunded_amount: number | null; paid_at: string | null; created_at: string }
type Activity = { messages_sent: number; other_revenue: number }
type Goals = { month: string; daily_revenue_goal: number; daily_messages_goal: number; monthly_revenue_goal: number }

const WEEKDAYS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']
const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
const MONTHS_SHORT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
// A Lusoprint começou em outubro de 2026: o Analytics não mostra meses anteriores.
const START_MONTH = '2026-10'
const DEFAULT_GOALS = { daily_revenue_goal: 100, daily_messages_goal: 100, monthly_revenue_goal: 2000 }

const GOOD_BG = 'rgba(60,160,80,0.14)'
const GOOD_INK = 'rgb(40,120,60)'
const BAR = 'var(--terracotta)'

// "2026-12-02" no fuso de Lisboa.
const lisbonDay = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Lisbon' }).format(d)
const pad = (n: number) => String(n).padStart(2, '0')
const monthKey = (y: number, m: number) => `${y}-${pad(m + 1)}` // m: 0–11
const euro = (n: number, cents = true) =>
  `€${n.toLocaleString('pt-PT', { minimumFractionDigits: cents && n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`
const net = (o: PaidOrder) => Number(o.total) - Number(o.refunded_amount ?? 0)

export function AnalyticsAdmin() {
  const mobile = useIsMobile()
  const today = lisbonDay(new Date())
  const [ym, setYm] = useState(() => ({ y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) - 1 }))
  const [orders, setOrders] = useState<PaidOrder[]>([])
  const [activity, setActivity] = useState<Record<string, Activity>>({})
  const [goalRows, setGoalRows] = useState<Goals[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const key = monthKey(ym.y, ym.m)
  const daysInMonth = new Date(ym.y, ym.m + 1, 0).getDate()
  const firstWeekday = new Date(ym.y, ym.m, 1).getDay() // 0 = domingo

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    // 12 meses até ao fim do mês escolhido (com margem de 1 dia por causa do fuso).
    const from = new Date(Date.UTC(ym.y, ym.m - 11, 1) - 86400000).toISOString()
    const to = new Date(Date.UTC(ym.y, ym.m + 1, 1) + 86400000).toISOString()
    const first = `${monthKey(new Date(ym.y, ym.m - 11, 1).getFullYear(), new Date(ym.y, ym.m - 11, 1).getMonth())}-01`
    const last = `${key}-${pad(daysInMonth)}`
    const [o, a, g] = await Promise.all([
      supabase.from('orders').select('total,refunded_amount,paid_at,created_at')
        .eq('payment_status', 'paid')
        .or(`and(paid_at.gte.${from},paid_at.lt.${to}),and(paid_at.is.null,created_at.gte.${from},created_at.lt.${to})`)
        .limit(5000),
      supabase.from('daily_activity').select('day,messages_sent,other_revenue').gte('day', first).lte('day', last).limit(1000),
      supabase.from('analytics_goals').select('*').order('month'),
    ])
    const err = o.error ?? a.error ?? g.error
    if (err) setError(err.message)
    setOrders((o.data ?? []) as PaidOrder[])
    setActivity(Object.fromEntries((a.data ?? []).map(r => [r.day, { messages_sent: r.messages_sent, other_revenue: Number(r.other_revenue ?? 0) }])))
    setGoalRows((g.data ?? []).map(r => ({
      month: r.month, daily_revenue_goal: Number(r.daily_revenue_goal),
      daily_messages_goal: Number(r.daily_messages_goal), monthly_revenue_goal: Number(r.monthly_revenue_goal),
    })))
    setLoading(false)
  }, [ym.y, ym.m, key, daysInMonth])

  useEffect(() => { load() }, [load])

  // Meta de um mês: o registo desse mês ou o último anterior.
  const goalsFor = useCallback((k: string) => {
    const rows = goalRows.filter(r => r.month.slice(0, 7) <= k)
    return rows.length ? rows[rows.length - 1] : { month: `${k}-01`, ...DEFAULT_GOALS }
  }, [goalRows])
  const goals = goalsFor(key)

  // Faturamento por dia e por mês: encomendas pagas (dia do pagamento em Lisboa) + vendas fora do site.
  const { siteByDay, countByDay, byMonth, siteByMonth, countByMonth } = useMemo(() => {
    const siteByDay: Record<string, number> = {}, countByDay: Record<string, number> = {}
    const byMonth: Record<string, number> = {}, siteByMonth: Record<string, number> = {}, countByMonth: Record<string, number> = {}
    for (const o of orders) {
      const d = lisbonDay(new Date(o.paid_at ?? o.created_at))
      const m = d.slice(0, 7)
      siteByDay[d] = (siteByDay[d] ?? 0) + net(o)
      countByDay[d] = (countByDay[d] ?? 0) + 1
      siteByMonth[m] = (siteByMonth[m] ?? 0) + net(o)
      byMonth[m] = (byMonth[m] ?? 0) + net(o)
      countByMonth[m] = (countByMonth[m] ?? 0) + 1
    }
    for (const [d, a] of Object.entries(activity)) {
      const m = d.slice(0, 7)
      byMonth[m] = (byMonth[m] ?? 0) + a.other_revenue
    }
    return { siteByDay, countByDay, byMonth, siteByMonth, countByMonth }
  }, [orders, activity])
  const dayTotal = (d: string) => (siteByDay[d] ?? 0) + (activity[d]?.other_revenue ?? 0)

  const days = Array.from({ length: daysInMonth }, (_, i) => `${key}-${pad(i + 1)}`)
  const elapsed = days.filter(d => d <= today).length
  const monthRevenue = byMonth[key] ?? 0
  const monthSite = siteByMonth[key] ?? 0
  const monthOrders = countByMonth[key] ?? 0
  const monthMessages = days.reduce((s, d) => s + (activity[d]?.messages_sent ?? 0), 0)
  const daysOnGoal = days.filter(d => goals.daily_revenue_goal > 0 && dayTotal(d) >= goals.daily_revenue_goal).length

  // Grava só o campo mudado (o upsert não mexe nas outras colunas do dia).
  const saveDay = async (day: string, field: keyof Activity, value: number) => {
    const prev = activity[day]
    if ((prev?.[field] ?? 0) === value && (prev || value === 0)) return
    const base = prev ?? { messages_sent: 0, other_revenue: 0 }
    setActivity(a => ({ ...a, [day]: { ...base, [field]: value } }))
    const { data: u } = await supabase.auth.getUser()
    const { error: err } = await supabase.from('daily_activity')
      .upsert({ day, [field]: value, updated_by: u.user?.email ?? null, updated_at: new Date().toISOString() })
    if (err) {
      setActivity(a => { const n = { ...a }; if (prev) n[day] = prev; else delete n[day]; return n })
      setError(`Não foi possível guardar o dia ${day}: ${err.message}`)
    }
  }

  const shiftMonth = (delta: number) => setYm(({ y, m }) => {
    const d = new Date(y, m + delta, 1)
    if (monthKey(d.getFullYear(), d.getMonth()) < START_MONTH) return { y, m }
    return { y: d.getFullYear(), m: d.getMonth() }
  })
  const isCurrentMonth = key === today.slice(0, 7)

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 20, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button onClick={() => shiftMonth(-1)} disabled={key <= START_MONTH} style={{ ...navButton, opacity: key <= START_MONTH ? 0.3 : 1, cursor: key <= START_MONTH ? 'default' : 'pointer' }} aria-label="Mês anterior">‹</button>
          <h2 className="serif" style={{ fontSize: mobile ? 24 : 30, fontWeight: 400, margin: 0, minWidth: mobile ? 0 : 230, textAlign: 'center' }}>
            {MONTHS[ym.m]} {ym.y}
          </h2>
          <button onClick={() => shiftMonth(1)} style={navButton} aria-label="Mês seguinte">›</button>
        </div>
        {!isCurrentMonth && (
          <button onClick={() => setYm({ y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) - 1 })} style={ghostButton}>Voltar ao mês atual</button>
        )}
      </div>

      {error && <div role="alert" style={{ fontSize: 12, color: 'var(--terracotta)', marginBottom: 12 }}>{error}</div>}

      {/* Números do mês */}
      <div style={{ display: 'grid', gridTemplateColumns: mobile ? '1fr 1fr' : 'repeat(4, 1fr)', gap: 12, marginBottom: 20 }}>
        <Stat label="Faturado no mês" value={euro(monthRevenue)}
          sub={`meta ${euro(goals.monthly_revenue_goal, false)} · ${goals.monthly_revenue_goal > 0 ? Math.round(monthRevenue / goals.monthly_revenue_goal * 100) : 0}%`}
          progress={goals.monthly_revenue_goal > 0 ? monthRevenue / goals.monthly_revenue_goal : 0} />
        <Stat label="Dias com a meta €" value={`${daysOnGoal}`} sub={`de ${elapsed} dias · meta ${euro(goals.daily_revenue_goal, false)}/dia`} />
        <Stat label="Vendas do site" value={euro(monthSite)}
          sub={`${monthOrders} pedido${monthOrders === 1 ? '' : 's'} pago${monthOrders === 1 ? '' : 's'} · fora do site ${euro(monthRevenue - monthSite)}`} />
        <Stat label="Mensagens enviadas" value={monthMessages.toLocaleString('pt-PT')}
          sub={`meta ${(goals.daily_messages_goal * elapsed).toLocaleString('pt-PT')} até hoje (${goals.daily_messages_goal}/dia)`}
          progress={goals.daily_messages_goal * elapsed > 0 ? monthMessages / (goals.daily_messages_goal * elapsed) : 0} />
      </div>

      {/* Calendário */}
      <div style={{ ...cardStyle, padding: mobile ? 10 : 20, marginBottom: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, flexWrap: 'wrap', marginBottom: 12 }}>
          <div style={{ ...cardTitleStyle, marginBottom: 0 }}>Calendário</div>
          <div style={{ fontSize: 11, color: 'var(--ink-mute)', display: 'flex', gap: 14, flexWrap: 'wrap' }}>
            <span>Em cima: mensagens</span>
            <span>Em baixo: € vendidos (pedidos pagos + vendas fora do site)</span>
            <span>Clique num número para o editar</span>
            <span style={{ color: GOOD_INK }}><span style={{ display: 'inline-block', width: 10, height: 10, background: GOOD_BG, border: `1px solid ${GOOD_INK}`, borderRadius: 2, marginRight: 5, verticalAlign: -1 }} />✓ meta de {euro(goals.daily_revenue_goal, false)} alcançada</span>
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: mobile ? 3 : 6 }}>
          {WEEKDAYS.map((w, i) => (
            <div key={i} style={{ textAlign: 'center', fontSize: 11, letterSpacing: '0.18em', color: 'var(--ink-mute)', padding: '2px 0 6px' }}>{w}</div>
          ))}
          {Array.from({ length: firstWeekday }, (_, i) => <div key={`v${i}`} />)}
          {days.map(d => (
            <DayCell
              key={d}
              day={d}
              mobile={mobile}
              site={siteByDay[d] ?? 0}
              other={activity[d]?.other_revenue ?? 0}
              orders={countByDay[d] ?? 0}
              messages={activity[d]?.messages_sent}
              goals={goals}
              isToday={d === today}
              isFuture={d > today}
              loading={loading}
              onSaveMessages={v => saveDay(d, 'messages_sent', v)}
              onSaveOther={v => saveDay(d, 'other_revenue', v)}
            />
          ))}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: mobile ? '1fr' : 'minmax(0, 2fr) minmax(0, 1fr)', gap: 20, alignItems: 'start' }}>
        <MonthlyChart
          endY={ym.y} endM={ym.m} byMonth={byMonth} countByMonth={countByMonth} goalsFor={goalsFor} selected={key}
          onSelect={(y, m) => setYm({ y, m })}
        />
        <GoalsEditor month={key} monthLabel={`${MONTHS[ym.m]} ${ym.y}`} goals={goals} inherited={goals.month.slice(0, 7) !== key} onSaved={load} />
      </div>
    </div>
  )
}

/* ─── Peças ─── */

const navButton: CSSProperties = {
  width: 34, height: 34, borderRadius: 999, border: '1px solid var(--rule)', background: 'transparent',
  cursor: 'pointer', color: 'var(--ink)', fontSize: 18, lineHeight: 1, fontFamily: 'inherit',
}

function Stat({ label, value, sub, progress }: { label: string; value: string; sub: string; progress?: number }) {
  return (
    <div style={{ ...cardStyle, padding: 16 }}>
      <div style={{ ...labelStyle, marginBottom: 8 }}>{label}</div>
      <div className="serif" style={{ fontSize: 28, color: 'var(--ink)', lineHeight: 1.1 }}>{value}</div>
      {progress != null && (
        <div style={{ height: 4, background: 'var(--rule)', borderRadius: 2, marginTop: 10, overflow: 'hidden' }}>
          <div style={{ width: `${Math.min(100, Math.max(0, progress * 100))}%`, height: '100%', background: progress >= 1 ? GOOD_INK : 'var(--ink-soft)', borderRadius: 2 }} />
        </div>
      )}
      <div style={{ fontSize: 11, color: 'var(--ink-mute)', marginTop: 8, lineHeight: 1.4 }}>{sub}</div>
    </div>
  )
}

function DayCell({ day, mobile, site, other, orders, messages, goals, isToday, isFuture, loading, onSaveMessages, onSaveOther }: {
  day: string; mobile: boolean; site: number; other: number; orders: number; messages: number | undefined; goals: Goals
  isToday: boolean; isFuture: boolean; loading: boolean; onSaveMessages: (v: number) => void; onSaveOther: (v: number) => void
}) {
  const [msgDraft, setMsgDraft] = useState<string | null>(null)
  const [eurDraft, setEurDraft] = useState<string | null>(null)
  const revenue = site + other
  const hit = goals.daily_revenue_goal > 0 && revenue >= goals.daily_revenue_goal
  const msgHit = goals.daily_messages_goal > 0 && (messages ?? 0) >= goals.daily_messages_goal
  const n = Number(day.slice(8))
  const commitMsg = () => {
    if (msgDraft == null) return
    const v = Math.max(0, Math.min(100000, Math.round(Number(msgDraft.replace(/\D/g, '')) || 0)))
    setMsgDraft(null)
    onSaveMessages(v)
  }
  const commitEur = () => {
    if (eurDraft == null) return
    const v = Math.max(0, Math.min(1000000, Math.round((Number(eurDraft.replace(/\s/g, '').replace(',', '.')) || 0) * 100) / 100))
    setEurDraft(null)
    onSaveOther(v)
  }
  const title = `${n}: ${messages ?? 0} mensagens · ${euro(revenue)}` +
    (site > 0 ? ` (site ${euro(site)} em ${orders} pedido${orders > 1 ? 's' : ''}${other > 0 ? ` + fora do site ${euro(other)}` : ''})` : '') +
    (hit ? ' · meta alcançada' : '')
  const field: CSSProperties = {
    width: '100%', boxSizing: 'border-box', border: '1px dashed transparent', borderRadius: 4, background: 'transparent',
    fontFamily: 'inherit', outline: 'none',
  }
  const hoverOn = (e: { currentTarget: HTMLInputElement }) => { e.currentTarget.style.borderColor = 'var(--rule)' }
  const hoverOff = (e: { currentTarget: HTMLInputElement }) => { if (document.activeElement !== e.currentTarget) e.currentTarget.style.borderColor = 'transparent' }
  return (
    <div
      title={title}
      style={{
        minHeight: mobile ? 76 : 108, borderRadius: 6, padding: mobile ? '4px 4px 5px' : '8px 10px',
        background: hit ? GOOD_BG : 'var(--paper)',
        border: isToday ? '2px solid var(--ink)' : `1px solid ${hit ? 'rgba(40,120,60,0.35)' : 'var(--rule)'}`,
        display: 'flex', flexDirection: 'column', justifyContent: 'space-between', boxSizing: 'border-box', minWidth: 0,
        opacity: isFuture ? 0.55 : 1,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 4 }}>
        <span style={{ fontSize: mobile ? 10 : 11, color: isToday ? 'var(--ink)' : 'var(--ink-mute)', fontWeight: isToday ? 600 : 400 }}>{n}</span>
        {hit && <span aria-label="meta alcançada" style={{ fontSize: mobile ? 10 : 12, color: GOOD_INK, fontWeight: 600 }}>✓</span>}
      </div>
      <div style={{ textAlign: 'left' }}>
        <input
          aria-label={`Mensagens enviadas no dia ${n}`}
          value={msgDraft ?? (messages != null ? String(messages) : '')}
          placeholder={isFuture ? '' : '0'}
          disabled={loading}
          inputMode="numeric"
          onFocus={e => { setMsgDraft(messages != null ? String(messages) : ''); e.currentTarget.select(); hoverOn(e) }}
          onChange={e => setMsgDraft(e.target.value.replace(/\D/g, '').slice(0, 6))}
          onBlur={e => { commitMsg(); e.currentTarget.style.borderColor = 'transparent' }}
          onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') { setMsgDraft(null); e.currentTarget.blur() } }}
          onMouseEnter={hoverOn} onMouseLeave={hoverOff}
          style={{ ...field, padding: mobile ? '1px 2px' : '2px 4px', fontSize: mobile ? 12 : 15, color: msgHit ? GOOD_INK : 'var(--ink)', fontWeight: msgHit ? 600 : 400 }}
        />
        {!mobile && <span style={{ fontSize: 9, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--ink-mute)', paddingLeft: 4 }}>msg</span>}
      </div>
      <div style={{ borderTop: '1px solid var(--rule)', paddingTop: mobile ? 2 : 4, marginTop: 2, textAlign: 'right' }}>
        {/* Mostra o total do dia; ao editar, escreve-se só o valor vendido FORA do site (os pedidos pagos somam-se sozinhos). */}
        <input
          aria-label={`Vendas fora do site no dia ${n}`}
          value={eurDraft ?? euro(revenue)}
          disabled={loading}
          inputMode="decimal"
          onFocus={e => { const el = e.currentTarget; setEurDraft(other ? String(other).replace('.', ',') : ''); requestAnimationFrame(() => { if (document.activeElement === el) el.select() }); hoverOn(e) }}
          onChange={e => setEurDraft(e.target.value.replace(/[^\d.,]/g, '').slice(0, 10))}
          onBlur={e => { commitEur(); e.currentTarget.style.borderColor = 'transparent' }}
          onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') { setEurDraft(null); e.currentTarget.blur() } }}
          onMouseEnter={hoverOn} onMouseLeave={hoverOff}
          placeholder="0"
          className="serif"
          style={{ ...field, textAlign: 'right', padding: mobile ? '0 2px' : '1px 4px', fontSize: mobile ? 12 : 17, color: revenue > 0 || eurDraft != null ? 'var(--ink)' : 'var(--ink-mute)' }}
        />
        {eurDraft != null && !mobile && (
          <div style={{ fontSize: 9, color: 'var(--ink-mute)' }}>vendas fora do site{site > 0 ? ` (+ site ${euro(site)})` : ''}</div>
        )}
        {eurDraft == null && !mobile && site > 0 && (
          <div style={{ fontSize: 9, color: 'var(--ink-mute)' }}>{orders} pedido{orders > 1 ? 's' : ''} do site{other > 0 ? ` + ${euro(other)}` : ''}</div>
        )}
      </div>
    </div>
  )
}

function MonthlyChart({ endY, endM, byMonth, countByMonth, goalsFor, selected, onSelect }: {
  endY: number; endM: number; byMonth: Record<string, number>; countByMonth: Record<string, number>
  goalsFor: (k: string) => Goals; selected: string; onSelect: (y: number, m: number) => void
}) {
  const [hover, setHover] = useState<number | null>(null)
  const mobile = useIsMobile()
  const MAX = mobile ? 6 : 12 // no telemóvel, até 6 meses com letra legível
  const months = Array.from({ length: MAX }, (_, i) => {
    const d = new Date(endY, endM - (MAX - 1) + i, 1)
    const k = monthKey(d.getFullYear(), d.getMonth())
    return { y: d.getFullYear(), m: d.getMonth(), k, value: byMonth[k] ?? 0, count: countByMonth[k] ?? 0, goal: goalsFor(k).monthly_revenue_goal }
  }).filter(x => x.k >= START_MONTH)
  const N = Math.max(1, months.length)
  const max = Math.max(1, ...months.map(x => Math.max(x.value, x.goal)))
  const nice = niceMax(max)
  const W = mobile ? 340 : 640, H = mobile ? 210 : 240, L = mobile ? 40 : 44, R = 8, T = 16, B = 28
  const fs = mobile ? 11 : 10
  const pw = W - L - R, ph = H - T - B
  const slot = pw / N, bw = Math.min(N <= 4 ? 56 : 28, slot * 0.56)
  const y = (v: number) => T + ph - (v / nice) * ph
  const ticks = [0, nice / 2, nice]
  const h = hover != null ? months[hover] : null

  return (
    <div style={{ ...cardStyle, padding: 20 }}>
      <div style={{ ...cardTitleStyle }}>Faturamento por mês</div>
      <div style={{ fontSize: 11, color: 'var(--ink-mute)', marginTop: -6, marginBottom: 10 }}>
        Pedidos pagos (sem reembolsos) + vendas fora do site · <span style={{ borderTop: '1.5px dashed var(--ink-soft)', display: 'inline-block', width: 16, verticalAlign: 3 }} /> meta do mês · clique numa barra para ver esse mês
      </div>
      <div style={{ position: 'relative' }}>
        <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`Faturamento dos últimos ${N} meses`} style={{ display: 'block' }}>
          {ticks.map(t => (
            <g key={t}>
              <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="var(--rule)" strokeWidth={1} />
              <text x={L - 6} y={y(t) + 4} textAnchor="end" fontSize={fs} fill="var(--ink-mute)">{euro(t, false)}</text>
            </g>
          ))}
          {months.map((x, i) => {
            const cx = L + slot * i + slot / 2
            const top = y(x.value)
            const sel = x.k === selected
            const hgt = Math.max(0, T + ph - top)
            return (
              <g key={x.k}>
                {hgt > 0 && (
                  <path
                    d={roundedTop(cx - bw / 2, top, bw, hgt, Math.min(4, hgt))}
                    fill={BAR} opacity={sel || hover === i ? 1 : 0.55}
                  />
                )}
                <line x1={cx - slot / 2 + 4} x2={cx + slot / 2 - 4} y1={y(x.goal)} y2={y(x.goal)} stroke="var(--ink-soft)" strokeWidth={1.5} strokeDasharray="4 3" />
                <text x={cx} y={H - 10} textAnchor="middle" fontSize={fs} fill={sel ? 'var(--ink)' : 'var(--ink-mute)'} fontWeight={sel ? 600 : 400}>
                  {MONTHS_SHORT[x.m]}
                </text>
                {sel && x.value > 0 && (
                  // Valor do mês escolhido: por cima da barra, ou dentro dela se estiver encostada à meta/topo.
                  Math.abs(top - y(x.goal)) < 14 || top < T + 14
                    ? (hgt > 22 && <text x={cx} y={top + 14} textAnchor="middle" fontSize={fs - 1} fill="var(--paper)">{euro(Math.round(x.value), false)}</text>)
                    : <text x={cx} y={top - 6} textAnchor="middle" fontSize={fs} fill="var(--ink)">{euro(Math.round(x.value), false)}</text>
                )}
                {/* área de clique maior que a barra */}
                <rect x={cx - slot / 2} y={T} width={slot} height={ph + B} fill="transparent" style={{ cursor: 'pointer' }}
                  onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onClick={() => onSelect(x.y, x.m)} />
              </g>
            )
          })}
          <line x1={L} x2={W - R} y1={T + ph} y2={T + ph} stroke="var(--ink-mute)" strokeWidth={1} />
        </svg>
        {h && (
          <div style={{
            position: 'absolute', top: 0, left: `${((L + slot * hover! + slot / 2) / W) * 100}%`, transform: 'translateX(-50%)',
            background: 'var(--ink)', color: 'var(--paper)', fontSize: 11, padding: '6px 9px', borderRadius: 6, pointerEvents: 'none', whiteSpace: 'nowrap',
          }}>
            <strong>{MONTHS[h.m]} {h.y}</strong> · {euro(h.value)} · {h.count} pedido{h.count === 1 ? '' : 's'}
            <br />meta {euro(h.goal, false)} · {h.goal > 0 ? Math.round(h.value / h.goal * 100) : 0}%
          </div>
        )}
      </div>
      <details style={{ marginTop: 10 }}>
        <summary style={{ fontSize: 11, color: 'var(--ink-mute)', cursor: 'pointer' }}>Ver em tabela</summary>
        <table style={{ width: '100%', fontSize: 12, borderCollapse: 'collapse', marginTop: 8 }}>
          <thead><tr style={{ color: 'var(--ink-mute)', textAlign: 'left' }}><th style={th}>Mês</th><th style={thR}>Faturado</th><th style={thR}>Pedidos</th><th style={thR}>Meta</th></tr></thead>
          <tbody>
            {[...months].reverse().map(x => (
              <tr key={x.k}><td style={td}>{MONTHS[x.m]} {x.y}</td><td style={tdR}>{euro(x.value)}</td><td style={tdR}>{x.count}</td><td style={tdR}>{euro(x.goal, false)}</td></tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  )
}

const th: CSSProperties = { padding: '4px 0', fontWeight: 400, borderBottom: '1px solid var(--rule)' }
const thR: CSSProperties = { ...th, textAlign: 'right' }
const td: CSSProperties = { padding: '5px 0', borderBottom: '1px solid var(--rule)', color: 'var(--ink)' }
const tdR: CSSProperties = { ...td, textAlign: 'right' }

function niceMax(v: number) {
  const p = Math.pow(10, Math.floor(Math.log10(v)))
  for (const s of [1, 2, 2.5, 5, 10]) if (s * p >= v) return s * p
  return 10 * p
}

// Barra com cantos de 4px só em cima (a base fica presa ao eixo).
function roundedTop(x: number, y: number, w: number, h: number, r: number) {
  return `M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${y + h} Z`
}

function GoalsEditor({ month, monthLabel, goals, inherited, onSaved }: {
  month: string; monthLabel: string; goals: Goals; inherited: boolean; onSaved: () => void
}) {
  const [daily, setDaily] = useState(String(goals.daily_revenue_goal))
  const [msgs, setMsgs] = useState(String(goals.daily_messages_goal))
  const [monthly, setMonthly] = useState(String(goals.monthly_revenue_goal))
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  // Campos acompanham as metas carregadas; a mensagem só se limpa ao mudar de mês.
  useEffect(() => {
    setDaily(String(goals.daily_revenue_goal)); setMsgs(String(goals.daily_messages_goal)); setMonthly(String(goals.monthly_revenue_goal))
  }, [goals.daily_revenue_goal, goals.daily_messages_goal, goals.monthly_revenue_goal, month])
  useEffect(() => { setMsg('') }, [month])

  const num = (s: string) => Number(s.replace(',', '.'))
  const valid = [daily, msgs, monthly].every(s => s.trim() !== '' && Number.isFinite(num(s)) && num(s) >= 0)

  const save = async () => {
    if (!valid) return
    setBusy(true)
    const { error } = await supabase.from('analytics_goals').upsert({
      month: `${month}-01`, daily_revenue_goal: num(daily), daily_messages_goal: Math.round(num(msgs)),
      monthly_revenue_goal: num(monthly), updated_at: new Date().toISOString(),
    })
    setBusy(false)
    setMsg(error ? `Erro: ${error.message}` : 'Metas guardadas.')
    if (!error) onSaved()
  }

  return (
    <div style={{ ...cardStyle, padding: 20 }}>
      <div style={cardTitleStyle}>Metas de {monthLabel}</div>
      {inherited && (
        <div style={{ fontSize: 11, color: 'var(--ink-mute)', marginTop: -6, marginBottom: 10, lineHeight: 1.5 }}>
          Este mês ainda não tem metas próprias: está a usar as do último mês definido.
        </div>
      )}
      {([
        ['Meta € por dia', daily, setDaily, '€'],
        ['Meta de mensagens por dia', msgs, setMsgs, ''],
        ['Meta € do mês', monthly, setMonthly, '€'],
      ] as const).map(([label, value, set, unit]) => (
        <label key={label} style={{ display: 'block', marginBottom: 12 }}>
          <span style={{ ...labelStyle, display: 'block', marginBottom: 5 }}>{label}</span>
          <div style={{ position: 'relative' }}>
            {unit && <span aria-hidden style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--ink-mute)', fontSize: 13 }}>{unit}</span>}
            <input aria-label={label} value={value} onChange={e => { set(e.target.value); setMsg('') }} inputMode="decimal"
              style={{ ...inputStyle, paddingLeft: unit ? 24 : undefined }} />
          </div>
        </label>
      ))}
      <button onClick={save} disabled={!valid || busy} style={{ ...primaryButton(valid && !busy), width: '100%' }}>
        {busy ? 'A guardar…' : 'Guardar metas'}
      </button>
      {msg && <div style={{ fontSize: 12, marginTop: 8, color: msg.startsWith('Erro') ? 'var(--terracotta)' : GOOD_INK }}>{msg}</div>}
    </div>
  )
}
