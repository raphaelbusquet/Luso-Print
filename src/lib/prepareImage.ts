// Fotos do telemóvel podem ter 10 MB: acima do limite (ou formatos que o banco não aceita) reduz o lado maior e grava em JPEG.
export async function prepareImage(file: File, maxSide = 2000, keepUnder = 2.5 * 1024 * 1024): Promise<Blob> {
  const okType = ['image/png', 'image/jpeg', 'image/webp'].includes(file.type)
  if (okType && file.size <= keepUnder) return file
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale); canvas.height = Math.round(bitmap.height * scale)
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  const blob = await new Promise<Blob | null>(r => canvas.toBlob(r, 'image/jpeg', 0.86))
  if (!blob) throw new Error('não foi possível converter a imagem')
  return blob
}

