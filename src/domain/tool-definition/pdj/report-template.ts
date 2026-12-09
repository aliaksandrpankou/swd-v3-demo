/**
 * A text report template: paragraphs with placeholders (see domain/report/assemble-report.ts for
 * their meaning) and, for each multi-choice item, the words that introduce the list of its texts.
 */
export interface ReportTemplate {
  readonly paragraphs: readonly string[];
  readonly lists: Readonly<Record<string, { readonly intro: string }>>;
}
