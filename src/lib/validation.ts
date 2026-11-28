// Validações de dados de cliente (Portugal).

export const isValidEmail = (email: string) =>
  /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim()) && email.trim().length <= 254

export const normalizeEmail = (email: string) => email.trim().toLowerCase()

// NIF português: 9 dígitos, o último é dígito de controlo (módulo 11).
export function isValidNif(raw: string): boolean {
  const nif = raw.replace(/\s/g, '')
  if (!/^[1-9][0-9]{8}$/.test(nif)) return false
  const digits = nif.split('').map(Number)
  const sum = digits.slice(0, 8).reduce((s, d, i) => s + d * (9 - i), 0)
  const rest = sum % 11
  const check = rest < 2 ? 0 : 11 - rest
  return check === digits[8]
}

export const normalizeNif = (raw: string) => raw.replace(/\s/g, '')

// Código postal PT: NNNN-NNN (aceita "1000000" e devolve "1000-000").
export function normalizePostalCode(raw: string, country = 'Portugal'): string {
  const v = raw.trim()
  if (country !== 'Portugal') return v
  const digits = v.replace(/\D/g, '')
  return digits.length === 7 ? `${digits.slice(0, 4)}-${digits.slice(4)}` : v
}

export const isValidPostalCode = (raw: string, country = 'Portugal') =>
  country !== 'Portugal' || /^\d{4}-\d{3}$/.test(normalizePostalCode(raw, country))

// Telefone: aceita +351 e espaços; exige 9 a 15 dígitos.
export function isValidPhone(raw: string): boolean {
  const digits = raw.replace(/[\s().-]/g, '').replace(/^\+/, '')
  return /^\d{9,15}$/.test(digits)
}

export const normalizePhone = (raw: string) => raw.trim().replace(/\s+/g, ' ')
