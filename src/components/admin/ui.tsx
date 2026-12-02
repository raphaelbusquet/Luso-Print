import type { CSSProperties, ReactNode } from 'react'
import {
  isValidEmail, isValidNif, isValidPhone, isValidPostalCode,
  normalizeEmail, normalizeNif, normalizePhone, normalizePostalCode,
} from '../../lib/validation'

/* ─── Estilos partilhados do admin ─── */
export const inputStyle: CSSProperties = {
  width: '100%', padding: '10px 14px', border: '1px solid var(--rule)',
  borderRadius: 4, fontSize: 13, color: 'var(--ink)', background: 'var(--paper)',
  fontFamily: 'inherit', outline: 'none', boxSizing: 'border-box',
}

// Menus de escolha: seta própria com espaço à direita (a seta nativa fica colada à borda).
export const selectStyle: CSSProperties = {
  ...inputStyle,
  appearance: 'none', WebkitAppearance: 'none', MozAppearance: 'none',
  background: undefined, backgroundColor: 'var(--paper)',
  paddingRight: 40, cursor: 'pointer',
  backgroundImage: `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#8a7f76" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>')}")`,
  backgroundRepeat: 'no-repeat', backgroundPosition: 'right 14px center', backgroundSize: '12px',
}

export const labelStyle: CSSProperties = {
  fontSize: 10, letterSpacing: '0.2em', textTransform: 'uppercase',
  color: 'var(--ink-mute)', display: 'block', marginBottom: 6,
}

export const cardStyle: CSSProperties = {
  background: 'var(--paper)', borderRadius: 8, padding: '20px 24px',
  boxShadow: '0 1px 4px rgba(43,39,34,0.06)',
}

export const cardTitleStyle: CSSProperties = {
  fontSize: 10, letterSpacing: '0.22em', textTransform: 'uppercase',
  color: 'var(--ink-mute)', marginBottom: 14,
}

export const primaryButton = (enabled = true): CSSProperties => ({
  padding: '11px 24px', borderRadius: 999, border: 'none',
  background: enabled ? 'var(--ink)' : 'var(--rule)',
  color: enabled ? '#fff' : 'var(--ink-mute)',
  cursor: enabled ? 'pointer' : 'default',
  fontSize: 11, letterSpacing: '0.16em', textTransform: 'uppercase',
  fontFamily: 'inherit', whiteSpace: 'nowrap', transition: 'all 200ms',
})

export const ghostButton: CSSProperties = {
  padding: '11px 22px', borderRadius: 999, border: '1px solid var(--rule)',
  background: 'transparent', cursor: 'pointer', fontSize: 11,
  letterSpacing: '0.14em', textTransform: 'uppercase', fontFamily: 'inherit',
  color: 'var(--ink-soft)', whiteSpace: 'nowrap',
}

export const linkButton: CSSProperties = {
  display: 'flex', alignItems: 'center', gap: 6, background: 'none', border: 'none',
  cursor: 'pointer', color: 'var(--ink-soft)', fontSize: 11, letterSpacing: '0.16em',
  textTransform: 'uppercase', fontFamily: 'inherit', padding: 0,
}

export function Field({ label, children, error }: { label: string; children: ReactNode; error?: string }) {
  return (
    <div>
      <label style={labelStyle}>{label}</label>
      {children}
      {error && <div style={{ fontSize: 11, color: 'var(--terracotta)', marginTop: 4 }}>{error}</div>}
    </div>
  )
}

export function Badge({ tone, children }: { tone: 'ok' | 'warn' | 'neutral' | 'bad'; children: ReactNode }) {
  const colors = {
    ok:      { bg: 'rgba(60,160,80,0.12)',  fg: 'rgb(50,140,70)' },
    warn:    { bg: 'rgba(201,130,110,0.12)', fg: 'var(--terracotta)' },
    neutral: { bg: 'rgba(43,39,34,0.06)',   fg: 'var(--ink-mute)' },
    bad:     { bg: 'rgba(160,60,60,0.10)',  fg: 'rgb(150,60,60)' },
  }[tone]
  return (
    <span style={{
      fontSize: 9, letterSpacing: '0.16em', textTransform: 'uppercase',
      padding: '4px 10px', borderRadius: 999, background: colors.bg, color: colors.fg,
      whiteSpace: 'nowrap',
    }}>{children}</span>
  )
}

export function Modal({ title, onClose, children, width = 600 }: { title: string; onClose: () => void; children: ReactNode; width?: number }) {
  return (
    <>
      <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 400, background: 'rgba(43,39,34,0.5)', backdropFilter: 'blur(4px)' }} />
      <div role="dialog" aria-label={title} style={{
        position: 'fixed', zIndex: 401, top: '50%', left: '50%', transform: 'translate(-50%,-50%)',
        width: `min(${width}px, 96vw)`, maxHeight: '90vh', overflowY: 'auto',
        background: 'var(--paper)', borderRadius: 8,
        boxShadow: '0 32px 80px -12px rgba(43,39,34,0.3)',
        padding: 'clamp(20px, 4vw, 32px)', boxSizing: 'border-box',
      }}>
        <div className="serif" style={{ fontSize: 22, fontWeight: 400, marginBottom: 24 }}>{title}</div>
        {children}
      </div>
    </>
  )
}

/* ─── Formulário de cliente (usado no CRM e no "Novo pedido") ─── */
export type CustomerDraft = {
  name: string
  email: string
  phone: string
  nif: string
  address_line: string
  postal_code: string
  city: string
  country: string
  notes: string
}

export const emptyCustomerDraft = (): CustomerDraft => ({
  name: '', email: '', phone: '', nif: '', address_line: '',
  postal_code: '', city: '', country: 'Portugal', notes: '',
})

export function validateCustomerDraft(d: CustomerDraft): Partial<Record<keyof CustomerDraft, string>> {
  const e: Partial<Record<keyof CustomerDraft, string>> = {}
  if (!d.name.trim()) e.name = 'Obrigatório'
  if (!d.email.trim()) e.email = 'Obrigatório'
  else if (!isValidEmail(d.email)) e.email = 'E-mail inválido'
  if (d.phone.trim() && !isValidPhone(d.phone)) e.phone = 'Telefone inválido'
  if (d.nif.trim() && !isValidNif(d.nif)) e.nif = 'NIF inválido'
  if (d.postal_code.trim() && !isValidPostalCode(d.postal_code, d.country)) e.postal_code = 'Formato 0000-000'
  return e
}

const orNull = (v: string) => (v.trim() ? v.trim() : null)

// Converte o rascunho em colunas da tabela `customers`.
export const draftToRow = (d: CustomerDraft) => ({
  name: d.name.trim(),
  email: normalizeEmail(d.email),
  phone: d.phone.trim() ? normalizePhone(d.phone) : null,
  nif: d.nif.trim() ? normalizeNif(d.nif) : null,
  address_line: orNull(d.address_line),
  postal_code: d.postal_code.trim() ? normalizePostalCode(d.postal_code, d.country) : null,
  city: orNull(d.city),
  country: d.country.trim() || 'Portugal',
  notes: orNull(d.notes),
})

export function CustomerForm({
  value, onChange, errors, compact = false, showNotes = true,
}: {
  value: CustomerDraft
  onChange: (d: CustomerDraft) => void
  errors: Partial<Record<keyof CustomerDraft, string>>
  compact?: boolean
  showNotes?: boolean
}) {
  const set = (k: keyof CustomerDraft) => (e: { target: { value: string } }) => onChange({ ...value, [k]: e.target.value })
  const cols = compact ? '1fr' : 'repeat(auto-fit, minmax(220px, 1fr))'
  return (
    <div style={{ display: 'grid', gridTemplateColumns: cols, gap: 12 }}>
      <Field label="Nome *" error={errors.name}>
        <input style={inputStyle} value={value.name} onChange={set('name')} placeholder="Nome do cliente" autoComplete="off" />
      </Field>
      <Field label="E-mail *" error={errors.email}>
        <input style={inputStyle} type="email" value={value.email} onChange={set('email')} placeholder="email@exemplo.com" autoComplete="off" />
      </Field>
      <Field label="Telefone" error={errors.phone}>
        <input style={inputStyle} value={value.phone} onChange={set('phone')} placeholder="+351 9xx xxx xxx" autoComplete="off" />
      </Field>
      <Field label="NIF" error={errors.nif}>
        <input style={inputStyle} value={value.nif} onChange={set('nif')} placeholder="123456789" inputMode="numeric" autoComplete="off" />
      </Field>
      <div style={{ gridColumn: '1 / -1' }}>
        <Field label="Morada">
          <input style={inputStyle} value={value.address_line} onChange={set('address_line')} placeholder="Rua, número, andar" autoComplete="off" />
        </Field>
      </div>
      <Field label="Código postal" error={errors.postal_code}>
        <input style={inputStyle} value={value.postal_code} onChange={set('postal_code')} placeholder="0000-000" autoComplete="off" />
      </Field>
      <Field label="Localidade">
        <input style={inputStyle} value={value.city} onChange={set('city')} placeholder="Lisboa" autoComplete="off" />
      </Field>
      <Field label="País">
        <input style={inputStyle} value={value.country} onChange={set('country')} autoComplete="off" />
      </Field>
      {showNotes && (
        <div style={{ gridColumn: '1 / -1' }}>
          <Field label="Notas internas">
            <textarea style={{ ...inputStyle, resize: 'vertical', minHeight: 56 }} value={value.notes} onChange={set('notes')} placeholder="Preferências, observações…" />
          </Field>
        </div>
      )}
    </div>
  )
}

/* ─── CSV (separador ; e BOM, para abrir certo no Excel em pt-PT) ─── */
export function downloadCsv(filename: string, header: string[], rows: (string | number | null | undefined)[][]) {
  const esc = (v: string | number | null | undefined) => {
    const s = v == null ? '' : String(v)
    return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const body = [header, ...rows].map(r => r.map(esc).join(';')).join('\r\n')
  const blob = new Blob(['﻿' + body], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
