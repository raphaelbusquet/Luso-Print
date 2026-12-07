import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'

// Exige o código de 6 dígitos (TOTP) antes de mostrar o admin.
// Na primeira vez mostra o QR code para ativar numa app (Google Authenticator, 1Password, Authy…).
// Depois de verificado, a sessão fica em nível aal2 — é isso que as políticas do banco exigem.

type Step = 'checking' | 'enroll' | 'challenge' | 'ok' | 'error'

// O Supabase pode devolver o QR como SVG puro ou como data URL não codificado
// ("data:image/svg+xml;utf-8,<svg…#…>"), que parte no navegador por causa do "#".
// Normaliza tudo para um data URL codificado.
function toImgSrc(qr: string) {
  const m = qr.match(/^data:image\/svg\+xml;([^,]*),([\s\S]*)$/)
  if (m && /base64/i.test(m[1])) return qr
  let svg = m ? m[2] : qr
  if (/^%3C/i.test(svg)) svg = decodeURIComponent(svg)
  return svg.trimStart().startsWith('<') ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` : qr
}

export function MfaGate({ email, children }: { email?: string; children: ReactNode }) {
  const [step, setStep] = useState<Step>('checking')
  const [factorId, setFactorId] = useState('')
  const [qr, setQr] = useState('')
  const [secret, setSecret] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [showSecret, setShowSecret] = useState(false)

  const startEnroll = useCallback(async () => {
    // Remove tentativas de ativação que ficaram a meio (senão o Supabase recusa outra).
    const { data: list } = await supabase.auth.mfa.listFactors()
    for (const f of list?.all ?? []) {
      if (f.status !== 'verified') await supabase.auth.mfa.unenroll({ factorId: f.id })
    }
    const { data, error: err } = await supabase.auth.mfa.enroll({
      factorType: 'totp',
      friendlyName: `Lusoprint ${new Date().toISOString().slice(0, 16)}`,
      issuer: 'Lusoprint Admin',
    })
    if (err || !data) {
      setError(err?.message ?? 'Não foi possível iniciar a ativação.')
      setStep('error')
      return
    }
    setFactorId(data.id)
    setQr(data.totp.qr_code)
    setSecret(data.totp.secret)
    setStep('enroll')
  }, [])

  const check = useCallback(async () => {
    setError('')
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
    if (aal?.currentLevel === 'aal2') { setStep('ok'); return }
    const { data: list, error: err } = await supabase.auth.mfa.listFactors()
    if (err) { setError(err.message); setStep('error'); return }
    const verified = (list?.totp ?? []).filter(f => f.status === 'verified')
    if (verified.length > 0) {
      setFactorId(verified[0].id)
      setStep('challenge')
    } else {
      await startEnroll()
    }
  }, [startEnroll])

  useEffect(() => { check() }, [check])

  const verify = async (value = code) => {
    if (!/^\d{6}$/.test(value) || busy) return
    setBusy(true)
    setError('')
    const { error: err } = await supabase.auth.mfa.challengeAndVerify({ factorId, code: value })
    setBusy(false)
    if (err) {
      setError('Código inválido. Confira a hora do telemóvel e tente o código atual.')
      setCode('')
      return
    }
    setStep('ok')
  }

  if (step === 'ok') return <>{children}</>

  const signOut = async () => { await supabase.auth.signOut({ scope: 'local' }); window.location.href = '/' }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--linen)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div style={{ width: 'min(420px, 100%)', background: 'var(--paper)', borderRadius: 12, padding: 'clamp(24px, 6vw, 40px)', boxShadow: '0 8px 40px rgba(43,39,34,0.10)', boxSizing: 'border-box' }}>
        <div style={{ fontSize: 10, letterSpacing: '0.28em', textTransform: 'uppercase', color: 'var(--ink-mute)', marginBottom: 12 }}>Lusoprint · Admin</div>

        {step === 'checking' && <div style={{ fontSize: 13, color: 'var(--ink-mute)' }}>A verificar…</div>}

        {step === 'error' && (
          <>
            <h1 className="serif" style={{ fontSize: 26, fontWeight: 400, margin: '0 0 12px' }}>Algo correu mal</h1>
            <p style={{ fontSize: 13, color: 'var(--ink-soft)', lineHeight: 1.6 }}>{error}</p>
            <button onClick={check} className="btn btn-solid" style={{ marginTop: 16, borderRadius: 999 }}>Tentar de novo</button>
          </>
        )}

        {step === 'enroll' && (
          <>
            <h1 className="serif" style={{ fontSize: 26, fontWeight: 400, margin: '0 0 10px' }}>Ativar código de acesso</h1>
            <p style={{ fontSize: 13, color: 'var(--ink-soft)', lineHeight: 1.6, margin: '0 0 18px' }}>
              Para proteger os dados dos clientes, o admin pede um código de 6 dígitos.
              Leia este QR code com uma app de autenticação (Google Authenticator, 1Password, Authy…)
              e escreva o código que aparecer.
            </p>
            <div style={{ display: 'flex', justifyContent: 'center', margin: '0 0 12px' }}>
              <img src={toImgSrc(qr)} alt="QR code para a app de autenticação" width={200} height={200} style={{ background: '#fff', borderRadius: 8, padding: 8 }} />
            </div>
            <div style={{ textAlign: 'center', marginBottom: 18 }}>
              {showSecret ? (
                <code style={{ fontSize: 12, letterSpacing: '0.08em', wordBreak: 'break-all', color: 'var(--ink)' }}>{secret}</code>
              ) : (
                <button onClick={() => setShowSecret(true)} style={{ background: 'none', border: 'none', color: 'var(--ink-mute)', fontSize: 11, textDecoration: 'underline', cursor: 'pointer', fontFamily: 'inherit' }}>
                  Não consigo ler o QR — mostrar chave para escrever
                </button>
              )}
            </div>
          </>
        )}

        {step === 'challenge' && (
          <>
            <h1 className="serif" style={{ fontSize: 26, fontWeight: 400, margin: '0 0 10px' }}>Código de acesso</h1>
            <p style={{ fontSize: 13, color: 'var(--ink-soft)', lineHeight: 1.6, margin: '0 0 18px' }}>
              Abra a app de autenticação e escreva o código de 6 dígitos da Lusoprint.
            </p>
          </>
        )}

        {(step === 'enroll' || step === 'challenge') && (
          <>
            <label htmlFor="mfa-code" style={{ display: 'block', fontSize: 10, letterSpacing: '0.22em', textTransform: 'uppercase', color: 'var(--ink-mute)', marginBottom: 6 }}>Código</label>
            <input
              id="mfa-code"
              value={code}
              onChange={e => {
                const v = e.target.value.replace(/\D/g, '').slice(0, 6)
                setCode(v)
                setError('')
                if (v.length === 6) verify(v)
              }}
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
              placeholder="000000"
              style={{
                width: '100%', padding: '14px', fontSize: 24, letterSpacing: '0.4em', textAlign: 'center',
                border: `1px solid ${error ? 'var(--terracotta)' : 'var(--rule)'}`, borderRadius: 6,
                background: 'var(--paper)', color: 'var(--ink)', fontFamily: 'monospace', boxSizing: 'border-box',
              }}
            />
            {error && <div role="alert" style={{ fontSize: 12, color: 'var(--terracotta)', marginTop: 8 }}>{error}</div>}
            <button
              onClick={() => verify()}
              disabled={busy || code.length !== 6}
              className="btn btn-solid"
              style={{ width: '100%', justifyContent: 'center', borderRadius: 999, marginTop: 16, opacity: busy || code.length !== 6 ? 0.5 : 1 }}
            >
              {busy ? 'A verificar…' : step === 'enroll' ? 'Ativar e entrar' : 'Entrar'}
            </button>
            {step === 'challenge' && (
              <p style={{ fontSize: 11, color: 'var(--ink-mute)', lineHeight: 1.6, marginTop: 14 }}>
                Perdeu o telemóvel? Peça ao Raphael para repor o código pelo banco de dados.
              </p>
            )}
          </>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 24, fontSize: 11 }}>
          <Link to="/" style={{ color: 'var(--ink-mute)', letterSpacing: '0.12em', textTransform: 'uppercase' }}>← Voltar ao site</Link>
          <button onClick={signOut} style={{ background: 'none', border: 'none', color: 'var(--ink-mute)', letterSpacing: '0.12em', textTransform: 'uppercase', cursor: 'pointer', fontFamily: 'inherit', fontSize: 11 }}>
            Sair{email ? ` (${email})` : ''}
          </button>
        </div>
      </div>
    </div>
  )
}
