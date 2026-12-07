// PDF das etiquetas (A4, 6 × 3,5 cm cada, 3 colunas × 6 linhas = 18 por folha). No iPhone, a app do ecrã principal não consegue
// imprimir a página (window.print não faz nada fora do Safari): partilha-se o PDF e escolhe-se Imprimir.
import QRCode from 'qrcode'
import { spoolUrl, kg, type Spool, type ColorDef } from './api'

const W = 60, H = 35, COLS = 3, ROWS = 6, MARGIN = 10
export const PER_PAGE = COLS * ROWS

const rgbOf = (hex: string) => {
  const n = parseInt(hex.replace(/^.*?#/, '').slice(0, 6), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255] as const
}

export async function buildLabelsPdf(spools: Spool[], colors: ColorDef[]): Promise<File> {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const pageW = doc.internal.pageSize.getWidth(), pageH = doc.internal.pageSize.getHeight()
  // Espaço igual entre etiquetas, para recortar à mão com folga.
  const gapX = (pageW - 2 * MARGIN - COLS * W) / (COLS - 1)
  const gapY = (pageH - 2 * MARGIN - ROWS * H) / (ROWS - 1)
  const fit = (text: string, maxW: number) => {
    if (doc.getTextWidth(text) <= maxW) return text
    let t = text
    while (t.length > 1 && doc.getTextWidth(`${t}…`) > maxW) t = t.slice(0, -1)
    return `${t.trimEnd()}…`
  }

  for (let i = 0; i < spools.length; i++) {
    const s = spools[i]
    const slot = i % PER_PAGE
    if (i > 0 && slot === 0) doc.addPage()
    const x = MARGIN + (slot % COLS) * (W + gapX), y = MARGIN + Math.floor(slot / COLS) * (H + gapY)

    doc.setDrawColor(153); doc.setLineWidth(0.3); doc.setLineDashPattern([1, 1], 0)
    doc.roundedRect(x, y, W, H, 2, 2, 'S')
    doc.setLineDashPattern([], 0)

    // QR desenhado em vetor (nítido na impressão e o PDF fica com poucos KB).
    const qr = QRCode.create(spoolUrl(s.code), { errorCorrectionLevel: 'M' })
    const n = qr.modules.size, cell = 28 / n
    doc.setFillColor(0, 0, 0)
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (!qr.modules.get(r, c)) continue
        let run = 1
        while (c + run < n && qr.modules.get(r, c + run)) run++
        doc.rect(x + 2.5 + c * cell, y + 3.5 + r * cell, run * cell + 0.01, cell + 0.01, 'F')
        c += run - 1
      }
    }

    const tx = x + 33, tw = W - 33 - 2.5
    doc.setTextColor(17)
    doc.setFont('helvetica', 'bold'); doc.setFontSize(14.5)
    doc.text(s.code, tx, y + 12)
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5)
    doc.text(fit(s.material, tw), tx, y + 17.5)
    const hex = s.color_hex ?? colors.find(c => c.name === s.color)?.hex ?? '#CCCCCC'
    doc.setFillColor(...rgbOf(hex)); doc.setDrawColor(136); doc.setLineWidth(0.2)
    doc.circle(tx + 1.3, y + 21.2, 1.3, 'FD')
    doc.text(fit(s.color_label || s.color, tw - 3.6), tx + 3.6, y + 22.2)
    doc.setTextColor(85); doc.setFontSize(7.4)
    doc.text(fit(`${s.brand} · ${kg(s.initial_g)}`, tw), tx, y + 26.5)
  }

  const name = spools.length === 1 ? `etiqueta-${spools[0].code}.pdf` : `etiquetas-${spools[0].code}-${spools[spools.length - 1].code}.pdf`
  return new File([doc.output('blob')], name, { type: 'application/pdf' })
}
