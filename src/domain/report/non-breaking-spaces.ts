/** U+00A0 NO-BREAK SPACE. */
export const NBSP = " ";

/**
 * No orphans (INC-004 criterion 20, the specification's "sierotki"): the space after a one-letter
 * conjunction or preposition — „a", „i", „o", „u", „w", „z", in any case — becomes a non-breaking
 * space, so the word moves to the next line together with what follows it. A one-letter word is one
 * not preceded by a letter or digit; it may follow a space, a quote or a bracket, or another such
 * word ("i w domu" → "i w domu" with both spaces non-breaking).
 */
export function withNonBreakingSpaces(text: string): string {
  return text.replace(/(?<![\p{L}\p{N}])([aiouwz]) +(?=\S)/giu, `$1${NBSP}`);
}
