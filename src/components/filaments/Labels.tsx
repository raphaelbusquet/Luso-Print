import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { spoolUrl, spoolSwatch, kg, type Spool, type ColorDef } from './api'
import { buildLabelsPdf, PER_PAGE } from './labelsPdf'

// Telemóvel/tablet: a app do ecrã principal não imprime a página, por isso imprime-se um PDF pela partilha.
const printsAsPdf = () => window.matchMedia('(pointer: coarse)').matches

// Etiquetas para colar nas bobinas: QR (link da bobina) + código + material/cor. Cada etiqueta tem 6 × 3,5 cm.
// No iPhone, "Imprimir" abre a partilha com o PDF (Imprimir → AirPrint, ou Guardar em Ficheiros);
// no computador, a impressão normal da página.
export function Labels({ spools, colors, onPrinted, onClose }: { spools: Spool[]; colors: ColorDef[]; onPrinted?: (spools: Spool[]) => void; onClose: () => void }) {
  const [qrs, setQrs] = useState<Record<string, string>>({})
  const [pdf, setPdf] = useState<File | null>(null)
  const [error, setError] = useState('')

  // O PDF faz-se já ao abrir: a partilha do iPhone só abre se for chamada logo no toque.
  useEffect(() => {
    if (!printsAsPdf()) return
    let alive = true
    buildLabelsPdf(spools, colors).then(f => { if (alive) setPdf(f) }, e => { if (alive) setError(`Não foi possível criar o PDF: ${e instanceof Error ? e.message : String(e)}`) })
    return () => { alive = false }
  }, [spools, colors])

  const print = async () => {
    if (!printsAsPdf()) { window.print(); onPrinted?.(spools); return }
    if (!pdf) return
    setError('')
    if (navigator.canShare?.({ files: [pdf] })) {
      try { await navigator.share({ files: [pdf], title: pdf.name }); onPrinted?.(spools) }
      catch (e) { if (!(e instanceof DOMException && e.name === 'AbortError')) setError(`Não foi possível abrir a partilha: ${e instanceof Error ? e.message : String(e)}`) }
      return
    }
    const url = URL.createObjectURL(pdf)
    const a = document.createElement('a'); a.href = url; a.download = pdf.name; a.click(); onPrinted?.(spools)
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  }

  useEffect(() => {
    let alive = true
    Promise.all(spools.map(async s => [s.code, await QRCode.toDataURL(spoolUrl(s.code), { margin: 0, width: 240, errorCorrectionLevel: 'M' })] as const))
      .then(list => { if (alive) setQrs(Object.fromEntries(list)) })
    return () => { alive = false }
  }, [spools])

  return (
    <div className="filament-labels-screen" style={{ position: 'fixed', inset: 0, zIndex: 40, background: 'var(--linen)', overflowY: 'auto' }}>
      <style>{`
        @media print {
          @page { margin: 8mm; }
          body * { visibility: hidden !important; }
          .filament-labels-print, .filament-labels-print * { visibility: visible !important; }
          .filament-labels-print { position: absolute; left: 0; top: 0; width: 100%; padding: 0 !important; }
          .filament-labels-screen { position: static !important; overflow: visible !important; }
          .no-print { display: none !important; }
        }
      `}</style>
      <div className="no-print" style={{ position: 'sticky', top: 0, background: 'var(--linen)', padding: 'calc(14px + env(safe-area-inset-top)) 18px 14px', borderBottom: '1px solid var(--rule)', display: 'flex', alignItems: 'center', gap: 10, zIndex: 1 }}>
        <div style={{ flex: 1 }}>
          <div className="serif" style={{ fontSize: 24 }}>{spools.length === 1 ? 'Etiqueta' : `${spools.length} etiquetas`}{spools.length > PER_PAGE ? ` · ${Math.ceil(spools.length / PER_PAGE)} folhas` : ''}</div>
          <div style={{ fontSize: 12, color: 'var(--ink-mute)' }}>{printsAsPdf() ? 'Imprimir abre a partilha: escolha Imprimir.' : 'Imprima e cole uma em cada bobina.'}</div>
          {error && <div role="alert" style={{ fontSize: 12, color: 'var(--terracotta)', marginTop: 4 }}>{error}</div>}
        </div>
        <button onClick={print} disabled={printsAsPdf() && !pdf} style={{ padding: '12px 18px', borderRadius: 10, border: 'none', background: 'var(--ink)', color: '#fff', fontSize: 15, fontFamily: 'inherit', opacity: printsAsPdf() && !pdf ? 0.5 : 1 }}>{printsAsPdf() && !pdf ? 'A preparar…' : 'Imprimir'}</button>
        <button onClick={onClose} style={{ padding: '12px 14px', borderRadius: 10, border: '1px solid var(--rule)', background: 'transparent', fontSize: 15, fontFamily: 'inherit', color: 'var(--ink)' }}>Fechar</button>
      </div>
      <div className="filament-labels-print" style={{ padding: 18, display: 'flex', flexWrap: 'wrap', gap: '4mm' }}>
        {spools.map(s => {
          const hex = spoolSwatch(s, colors)
          return (
            <div key={s.id} style={{ width: '60mm', height: '35mm', boxSizing: 'border-box', border: '0.3mm dashed #999', borderRadius: '2mm', padding: '2.5mm', display: 'flex', gap: '2.5mm', alignItems: 'center', background: '#fff', color: '#111', breakInside: 'avoid', fontFamily: 'Helvetica, Arial, sans-serif' }}>
              {qrs[s.code] ? <img src={qrs[s.code]} alt={`QR ${s.code}`} style={{ width: '28mm', height: '28mm', flexShrink: 0 }} /> : <div style={{ width: '28mm', height: '28mm' }} />}
              <div style={{ minWidth: 0, lineHeight: 1.2 }}>
                <div style={{ fontSize: '5.2mm', fontWeight: 600, letterSpacing: '0.04em' }}>{s.code}</div>
                <div style={{ fontSize: '3mm', marginTop: '1mm' }}>{s.material}</div>
                <div style={{ fontSize: '3mm', display: 'flex', alignItems: 'center', gap: '1mm', marginTop: '0.6mm' }}>
                  <span style={{ width: '2.6mm', height: '2.6mm', borderRadius: '50%', background: hex, border: '0.2mm solid #888', flexShrink: 0, WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }} />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.color_label || s.color}</span>
                </div>
                <div style={{ fontSize: '2.6mm', color: '#555', marginTop: '0.6mm' }}>{s.brand} · {kg(s.initial_g)}</div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
