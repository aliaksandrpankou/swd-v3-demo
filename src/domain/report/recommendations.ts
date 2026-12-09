// The choice of recommendations for a report. Deterministic: the same access code always gives the same
// items, so the report on the screen, in the PDF and in the e-mail cannot differ. The client's calculator
// picks at random; this rule is ours (spec PRACOWNIA-2, item 12) and is a setting of the tool definition.

export interface SelectionOptions {
  readonly selection: "perAccessCode" | "firstN";
  /** Items taken from each group. */
  readonly perGroup: number;
  /** Required for `perAccessCode`. */
  readonly accessCode?: string;
}

/** `perAccessCode` was asked for without an access code: a defect of the caller, named so it can be told apart. */
export class MissingAccessCodeError extends Error {
  constructor() {
    super("Choosing recommendations per access code needs an access code, and none was given.");
    this.name = "MissingAccessCodeError";
  }
}

const BULLET = "•";

/** The items of a dictionary cell: one per line starting with a bullet (the bullet is kept). */
export function splitItems(text: string): string[] {
  const items: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (line === "") continue;
    if (line.startsWith(BULLET) || items.length === 0) items.push(line);
    else items[items.length - 1] = `${items[items.length - 1]} ${line}`;
  }
  return items;
}

/** cyrb53: a 53-bit string hash. Not for security; it only orders items in a stable way. */
function hash(text: string): number {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ code, 2654435761);
    h2 = Math.imul(h2 ^ code, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
}

/**
 * The chosen items of every group, group by group. `firstN`: the first `perGroup` of each group.
 * `perAccessCode`: the items of a group are put in the order of the hash of the code, the group and
 * the item's place, the first `perGroup` are taken and shown in the dictionary's order.
 */
export function selectRecommendations(groups: readonly (readonly string[])[], options: SelectionOptions): string[][] {
  const { selection, perGroup, accessCode } = options;
  if (selection === "firstN") return groups.map((items) => items.slice(0, perGroup));
  if (accessCode === undefined || accessCode.trim() === "") throw new MissingAccessCodeError();
  return groups.map((items, g) =>
    items
      .map((item, index) => ({ item, index, rank: hash(`${accessCode}\u0000${g}\u0000${index}`) }))
      .sort((a, b) => a.rank - b.rank || a.index - b.index)
      .slice(0, perGroup)
      .sort((a, b) => a.index - b.index)
      .map(({ item }) => item),
  );
}
