// The report dictionary (słownik): for every option key a text for a female and for a male
// examined person. Uploaded as CSV in our format (INC-004 criterion 24, docs/pdj-report-data.md):
// UTF-8, separator `;`, header `klucz;kobieta;mezczyzna`, one row per key, both texts required.

export interface DictionaryTexts {
  readonly female: string;
  readonly male: string;
}

export type Dictionary = Readonly<Record<string, DictionaryTexts>>;

export const DICTIONARY_SEPARATOR = ";";
export const DICTIONARY_HEADER = ["klucz", "kobieta", "mezczyzna"] as const;
export type DictionaryTextColumn = "kobieta" | "mezczyzna";

/** Row numbers are lines of the file, the header being row 1. */
export interface DictionaryReport {
  /** A problem with the whole file; when set, no row was read. */
  readonly fileProblem?: "not-utf8" | "empty" | "bad-header" | "unclosed-quote";
  readonly acceptedRows: readonly { readonly row: number; readonly key: string }[];
  readonly missingKeys: readonly string[];
  readonly unknownKeys: readonly { readonly row: number; readonly key: string }[];
  readonly emptyTexts: readonly { readonly row: number; readonly key: string; readonly columns: readonly DictionaryTextColumn[] }[];
  readonly duplicateKeys: readonly { readonly row: number; readonly key: string; readonly firstRow: number }[];
  /** Rows without exactly three columns. */
  readonly malformedRows: readonly { readonly row: number; readonly columns: number }[];
}

export type DictionaryParseResult =
  | { readonly ok: true; readonly dictionary: Dictionary; readonly report: DictionaryReport }
  | { readonly ok: false; readonly report: DictionaryReport };

interface CsvRow {
  readonly line: number;
  readonly fields: readonly string[];
}

const BOM = "﻿";

/**
 * Splits CSV text into rows of fields: `"` quotes a field, `""` inside quotes is one `"`, a quoted
 * field may hold the separator and line breaks. Lines are LF, CRLF or CR. Blank lines are skipped.
 */
export function parseCsv(text: string, separator: string): { readonly rows: readonly CsvRow[] } | { readonly unclosedQuoteAt: number } {
  const rows: CsvRow[] = [];
  let line = 1;
  let rowLine = 1;
  let fields: string[] = [];
  let field = "";
  let quoted = false;
  let fieldStarted = false;

  const endRow = () => {
    fields.push(field);
    if (!(fields.length === 1 && fields[0].trim() === "" && !fieldStarted)) rows.push({ line: rowLine, fields });
    fields = [];
    field = "";
    fieldStarted = false;
  };

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          quoted = false;
        }
      } else {
        if (ch === "\n" || (ch === "\r" && text[i + 1] !== "\n")) line++;
        field += ch;
      }
      continue;
    }
    if (ch === '"' && field.trim() === "") {
      quoted = true;
      fieldStarted = true;
      field = "";
    } else if (ch === separator) {
      fields.push(field);
      field = "";
      fieldStarted = true;
    } else if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      endRow();
      line++;
      rowLine = line;
    } else {
      field += ch;
    }
  }
  if (quoted) return { unclosedQuoteAt: rowLine };
  if (field !== "" || fields.length > 0 || fieldStarted) endRow();
  return { rows };
}

const emptyReport = (fileProblem?: DictionaryReport["fileProblem"]): DictionaryReport => ({
  fileProblem,
  acceptedRows: [],
  missingKeys: [],
  unknownKeys: [],
  emptyTexts: [],
  duplicateKeys: [],
  malformedRows: [],
});

/** Reads the bytes of an uploaded file as UTF-8; a byte sequence that is not UTF-8 is refused. */
export function decodeUtf8(bytes: Uint8Array): string | null {
  try {
    return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
  } catch {
    return null;
  }
}

export function parseDictionaryFile(bytes: Uint8Array, keys: readonly string[]): DictionaryParseResult {
  const text = decodeUtf8(bytes);
  if (text === null) return { ok: false, report: emptyReport("not-utf8") };
  return parseDictionaryCsv(text, keys);
}

/**
 * Reads and checks a dictionary file against the keys of the tool definition. The file is valid
 * only when every key is present once with both texts, and nothing else is in it.
 */
export function parseDictionaryCsv(text: string, keys: readonly string[]): DictionaryParseResult {
  const content = text.startsWith(BOM) ? text.slice(1) : text;
  const parsed = parseCsv(content, DICTIONARY_SEPARATOR);
  if ("unclosedQuoteAt" in parsed) return { ok: false, report: emptyReport("unclosed-quote") };
  const [header, ...rows] = parsed.rows;
  if (!header) return { ok: false, report: emptyReport("empty") };
  const headerNames = header.fields.map((name) => name.trim().toLowerCase());
  if (headerNames.length !== DICTIONARY_HEADER.length || headerNames.some((name, i) => name !== DICTIONARY_HEADER[i])) {
    return { ok: false, report: emptyReport("bad-header") };
  }

  const known = new Set(keys);
  const firstRowOf = new Map<string, number>();
  const dictionary: Record<string, DictionaryTexts> = {};
  const report = {
    acceptedRows: [] as { row: number; key: string }[],
    unknownKeys: [] as { row: number; key: string }[],
    emptyTexts: [] as { row: number; key: string; columns: DictionaryTextColumn[] }[],
    duplicateKeys: [] as { row: number; key: string; firstRow: number }[],
    malformedRows: [] as { row: number; columns: number }[],
  };

  for (const { line, fields } of rows) {
    if (fields.length !== DICTIONARY_HEADER.length) {
      report.malformedRows.push({ row: line, columns: fields.length });
      continue;
    }
    const [key, female, male] = fields.map((value) => value.trim());
    if (!known.has(key)) {
      report.unknownKeys.push({ row: line, key });
      continue;
    }
    const firstRow = firstRowOf.get(key);
    if (firstRow !== undefined) {
      report.duplicateKeys.push({ row: line, key, firstRow });
      continue;
    }
    firstRowOf.set(key, line);
    const empty: DictionaryTextColumn[] = [];
    if (female === "") empty.push("kobieta");
    if (male === "") empty.push("mezczyzna");
    if (empty.length > 0) {
      report.emptyTexts.push({ row: line, key, columns: empty });
      continue;
    }
    dictionary[key] = { female, male };
    report.acceptedRows.push({ row: line, key });
  }

  const missingKeys = keys.filter((key) => !firstRowOf.has(key));
  const full: DictionaryReport = { ...report, missingKeys };
  const ok =
    missingKeys.length === 0 &&
    report.unknownKeys.length === 0 &&
    report.emptyTexts.length === 0 &&
    report.duplicateKeys.length === 0 &&
    report.malformedRows.length === 0;
  return ok ? { ok: true, dictionary, report: full } : { ok: false, report: full };
}

/** Whether stored dictionary data hold both texts for every key. */
export function isCompleteDictionary(dictionary: Dictionary | null, keys: readonly string[]): boolean {
  return (
    dictionary !== null &&
    keys.every((key) => {
      const texts = dictionary[key];
      return texts !== undefined && texts.female.trim() !== "" && texts.male.trim() !== "";
    })
  );
}

/**
 * The empty template to fill in: the header and one row per key, both texts empty. Starts with a
 * byte order mark so that a spreadsheet opens it as UTF-8; lines end with CRLF, as spreadsheets
 * write them.
 */
export function dictionaryTemplateCsv(keys: readonly string[]): string {
  const lines = [DICTIONARY_HEADER.join(DICTIONARY_SEPARATOR), ...keys.map((key) => `${key}${DICTIONARY_SEPARATOR}${DICTIONARY_SEPARATOR}`)];
  return `${BOM}${lines.join("\r\n")}\r\n`;
}
