import { useEffect, useRef, useState } from 'react'
import jsQR from 'jsqr'
import { codeFromScan } from './api'

// Câmara traseira a ler a etiqueta QR da bobina. O Safari do iPhone não tem BarcodeDetector,
// por isso cada quadro passa pelo jsQR (rápido o suficiente a ~6 leituras por segundo).
export function Scanner({ onCode, onClose }: { onCode: (code: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const [error, setError] = useState('')
  const [typed, setTyped] = useState('')

  useEffect(() => {
    let stream: MediaStream | null = null
    let timer = 0
    let done = false
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!

    const tick = () => {
      const v = video.current
      if (!done && v && v.readyState >= 2 && v.videoWidth) {
        const scale = Math.min(1, 720 / Math.max(v.videoWidth, v.videoHeight))
        canvas.width = Math.round(v.videoWidth * scale); canvas.height = Math.round(v.videoHeight * scale)
        ctx.drawImage(v, 0, 0, canvas.width, canvas.height)
        const img = ctx.getImageData(0, 0, canvas.width, canvas.height)
        const hit = jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' })
        const code = hit && codeFromScan(hit.data)
        if (code) {
          done = true
          navigator.vibrate?.(60)
          onCode(code)
          return
        }
      }
      timer = window.setTimeout(tick, 160)
    }

    navigator.mediaDevices?.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
      .then(s => {
        stream = s
        if (video.current) { video.current.srcObject = s; void video.current.play() }
        tick()
      })
      .catch(() => setError('Sem acesso à câmara. Autorize a câmara para este site nas definições do Safari, ou escreva o código.'))

    return () => { done = true; clearTimeout(timer); stream?.getTracks().forEach(t => t.stop()) }
  }, [onCode])

  const submitTyped = () => {
    const code = codeFromScan(typed.length && /^\d+$/.test(typed) ? `F${typed.padStart(4, '0')}` : typed)
    if (code) onCode(code)
    else setError('Código inválido. É o F seguido de números, como F0007.')
  }

  return (
    <div style={{ position: 'fixed', inset: 0, background: '#000', zIndex: 50, display: 'flex', flexDirection: 'column' }}>
      <div style={{ position: 'relative', flex: 1, overflow: 'hidden' }}>
        <video ref={video} playsInline muted style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        <div aria-hidden style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }}>
          <div style={{ width: '62vw', maxWidth: 280, aspectRatio: '1', border: '3px solid rgba(255,255,255,0.9)', borderRadius: 18, boxShadow: '0 0 0 100vmax rgba(0,0,0,0.35)' }} />
        </div>
        <p style={{ position: 'absolute', top: 'max(16px, env(safe-area-inset-top))', left: 0, right: 0, textAlign: 'center', color: '#fff', fontSize: 15, margin: 0, padding: '12px 20px' }}>
          Aponte para a etiqueta da bobina
        </p>
      </div>
      <div style={{ background: 'var(--linen)', padding: '16px 18px calc(16px + env(safe-area-inset-bottom))' }}>
        {error && <p role="alert" style={{ color: 'var(--terracotta)', fontSize: 13, margin: '0 0 10px' }}>{error}</p>}
        <div style={{ display: 'flex', gap: 8 }}>
          <input value={typed} onChange={e => { setTyped(e.target.value.toUpperCase()); setError('') }} onKeyDown={e => e.key === 'Enter' && submitTyped()}
            placeholder="Ou escreva o código (F0007)" inputMode="text" autoCapitalize="characters"
            style={{ flex: 1, minWidth: 0, padding: '13px 14px', fontSize: 16, border: '1px solid var(--rule)', borderRadius: 10, background: 'var(--paper)', fontFamily: 'inherit' }} />
          <button onClick={submitTyped} disabled={!typed.trim()} style={{ padding: '0 18px', borderRadius: 10, border: 'none', background: 'var(--ink)', color: '#fff', fontSize: 15, fontFamily: 'inherit', opacity: typed.trim() ? 1 : 0.4 }}>Abrir</button>
        </div>
        <button onClick={onClose} style={{ width: '100%', marginTop: 10, padding: 14, borderRadius: 10, border: '1px solid var(--rule)', background: 'transparent', fontSize: 15, fontFamily: 'inherit', color: 'var(--ink)' }}>Cancelar</button>
      </div>
    </div>
  )
}
