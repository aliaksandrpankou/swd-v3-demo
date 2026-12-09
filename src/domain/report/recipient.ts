/**
 * The address a report is sent to, as typed: trimmed, one address of the usual form
 * `name@domain.tld`, no spaces, separators or line breaks. Null when it is empty or not an address
 * (INC-004 criterion 23: then the sending fails with the client's message).
 */
export function parseRecipientAddress(input: string): string | null {
  const address = input.trim();
  if (address.length > 254) return null;
  return /^[^\s@,;:<>()[\]\\"]+@[^\s@,;:<>()[\]\\".]+(\.[^\s@,;:<>()[\]\\".]+)+$/u.test(address) ? address : null;
}
