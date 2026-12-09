// Age groups of a tool: ranges of `years;months`, BOTH bounds included, counted in whole months
// ("3;0–3;2" is months 36-38, so 3;2 belongs to it and 3;3 to the next group). This is how the client
// writes every table; the exclusive right bound of the first spec draft does not apply.

import { ageInMonths, type Age } from "./age";

/** A group as the tool definition writes it: `from` and `to` are `years;months`. */
export interface AgeGroupRange {
  readonly id: string;
  readonly from: string;
  readonly to: string;
}

export const AGE_OUT_OF_RANGE = "wiek poza zakresem";

export type AgeGroupResult<G extends AgeGroupRange> =
  | { readonly ok: true; readonly group: G }
  | { readonly ok: false; readonly error: typeof AGE_OUT_OF_RANGE };

/** Months of a `years;months` text such as `3;2`. Returns null for anything else. */
export function parseAgeMonths(text: string): number | null {
  const match = /^(\d{1,2});(\d{1,2})$/.exec(text);
  if (!match) return null;
  const months = Number(match[2]);
  return months > 11 ? null : Number(match[1]) * 12 + months;
}

/** The group the age falls into, or the error "wiek poza zakresem" when no group contains it. */
export function ageGroupFor<G extends AgeGroupRange>(age: Age, groups: readonly G[]): AgeGroupResult<G> {
  const months = ageInMonths(age);
  const group = groups.find((g) => {
    const from = parseAgeMonths(g.from);
    const to = parseAgeMonths(g.to);
    return from !== null && to !== null && months >= from && months <= to;
  });
  return group ? { ok: true, group } : { ok: false, error: AGE_OUT_OF_RANGE };
}
