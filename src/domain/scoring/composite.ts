// Step `composite`: an indicator built from other indicators (test -> scale -> area -> total), by sum or
// weighted sum. Steps may be declared in any order: they are evaluated in dependency order. An indicator
// that depends on an inactive one is inactive. A reference to an unknown indicator or a cycle is an error.

import { ScoringError } from "./types";

export interface CompositeStep {
  readonly output: string;
  readonly inputs: readonly { readonly indicator: string; readonly weight: number }[];
  /**
   * Inactive inputs add nothing instead of making the output inactive; the output is inactive only when
   * every input is. For a scale built from different tests in different age groups.
   */
  readonly skipInactive?: boolean;
}

export interface IndicatorState {
  readonly values: Readonly<Record<string, number>>;
  /** Indicators without a value because they are inactive. */
  readonly inactive: ReadonlySet<string>;
}

/**
 * Evaluates the composite steps on top of the indicators already known (`known`). An output that is
 * already in `known.inactive` stays inactive. Returns the known indicators plus the composite ones.
 */
export function evaluateComposites(steps: readonly CompositeStep[], known: IndicatorState): IndicatorState {
  const byOutput = new Map<string, CompositeStep>();
  for (const step of steps) {
    if (byOutput.has(step.output)) throw new ScoringError("duplicate-output", step.output);
    byOutput.set(step.output, step);
  }
  // No prototype: a plain object would silently drop an indicator named `__proto__`.
  const values: Record<string, number> = Object.assign(Object.create(null) as Record<string, number>, known.values);
  const inactive = new Set(known.inactive);
  const done = new Set<string>();
  const visiting = new Set<string>();

  const resolve = (key: string): void => {
    if (done.has(key)) return;
    const step = byOutput.get(key);
    if (!step) {
      if (Object.hasOwn(values, key) || inactive.has(key)) return;
      throw new ScoringError("unknown-indicator", key);
    }
    if (visiting.has(key)) throw new ScoringError("cycle", key);
    visiting.add(key);
    for (const input of step.inputs) resolve(input.indicator);
    visiting.delete(key);
    done.add(key);
    if (inactive.has(key)) return;
    const live = step.inputs.filter((input) => !inactive.has(input.indicator));
    if (step.skipInactive ? live.length === 0 : live.length < step.inputs.length) {
      inactive.add(key);
      return;
    }
    values[key] = live.reduce((total, input) => total + input.weight * values[input.indicator], 0);
  };

  for (const step of steps) resolve(step.output);
  return { values, inactive };
}
