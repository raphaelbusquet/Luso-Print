import type { CSSProperties, ReactNode } from 'react'

// Estilos da app de filamentos: pensada para o polegar no iPhone (alvos grandes, texto ≥ 15 px).

export const bigButton = (primary: boolean): CSSProperties => ({
  width: '100%', padding: '17px 18px', borderRadius: 14, fontSize: 17, fontFamily: 'inherit', fontVariantNumeric: 'lining-nums',
  border: primary ? 'none' : '1px solid var(--rule)', background: primary ? 'var(--ink)' : 'var(--paper)',
  color: primary ? '#fff' : 'var(--ink)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
  cursor: 'pointer',
})

export const chip = (on: boolean): CSSProperties => ({
  padding: '11px 15px', borderRadius: 999, fontSize: 15, fontFamily: 'inherit', fontVariantNumeric: 'lining-nums', cursor: 'pointer',
  border: `1px solid ${on ? 'var(--ink)' : 'var(--rule)'}`, background: on ? 'var(--ink)' : 'var(--paper)',
  color: on ? '#fff' : 'var(--ink)',
})

export const fieldLabel: CSSProperties = {
  fontSize: 11, letterSpacing: '0.18em', textTransform: 'uppercase', color: 'var(--ink-mute)', margin: '22px 0 10px',
}

export const textInput: CSSProperties = {
  width: '100%', boxSizing: 'border-box', padding: '13px 14px', fontSize: 16, border: '1px solid var(--rule)',
  borderRadius: 10, background: 'var(--paper)', fontFamily: 'inherit', color: 'var(--ink)', outline: 'none',
}

// Ecrã por cima (folha), com cabeçalho fixo e botão de voltar.
export function Sheet({ title, onClose, children, right }: { title: string; onClose: () => void; children: ReactNode; right?: ReactNode }) {
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 30, background: 'var(--linen)', overflowY: 'auto', WebkitOverflowScrolling: 'touch', fontVariantNumeric: 'lining-nums' }}>
      <div style={{ position: 'sticky', top: 0, zIndex: 2, background: 'var(--linen)', borderBottom: '1px solid var(--rule)', padding: 'calc(10px + env(safe-area-inset-top)) 12px 10px', display: 'flex', alignItems: 'center', gap: 6 }}>
        <button onClick={onClose} aria-label="Voltar" style={{ border: 'none', background: 'transparent', fontSize: 26, padding: '4px 10px', color: 'var(--ink)', cursor: 'pointer' }}>‹</button>
        <div className="serif" style={{ fontSize: 22, flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{title}</div>
        {right}
      </div>
      <div style={{ padding: '18px 18px calc(30px + env(safe-area-inset-bottom))', maxWidth: 560, margin: '0 auto' }}>{children}</div>
    </div>
  )
}
