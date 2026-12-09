/**
 * The structure of an e-mail address, as the report's e-mail field checks it (spec B3/6 Ekran 4, RAMKA3):
 * a local part with the special characters allowed in addresses (RFC 5322 dot-atom), "@", and a domain of
 * at least two labels. No dot at the start or end of the local part, no two dots in a row.
 */
const LOCAL = /^[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*$/
const LABEL = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/

export function isEmail(raw: string): boolean {
  const s = raw.trim()
  const at = s.lastIndexOf("@")
  if (at < 1 || s.length > 254) return false
  const local = s.slice(0, at), domain = s.slice(at + 1)
  if (local.length > 64 || !LOCAL.test(local)) return false
  const labels = domain.split(".")
  return labels.length >= 2 && labels.every((l) => LABEL.test(l)) && /^[A-Za-z]{2,}$/.test(labels[labels.length - 1])
}
