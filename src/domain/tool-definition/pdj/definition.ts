// PDJ as one typed tool definition (INC-004 criterion 1). Every Polish text below is copied from
// the client's specification, docs/kb/sources/pdj/PDJ - Dokumentacja do klikadla.md, unless it is
// marked [PROPOSAL] or [OPEN]: those are ours and wait for the client's answer (INC-004 open points).
// Changing one of them is a change of this data, not of the code that uses it.

import type { AgeRange } from "../../age";
import type { AnswerItem } from "../answer-items";
import type { ReportTemplate } from "./report-template";

export type PdjSex = "female" | "male";

export interface ChoiceFieldOption<V extends string = string> {
  readonly value: V;
  readonly label: string;
}

/** The demographic form fields of PDJ (metryczka), in their four frames. */
export const PDJ_RESIDENCE_OPTIONS = [
  { value: "city", label: "miasto" },
  { value: "village", label: "wieś" },
] as const satisfies readonly ChoiceFieldOption[];

export const PDJ_EDUCATION_OPTIONS = [
  { value: "primary", label: "podstawowe/gimnazjalne" },
  { value: "vocational", label: "zasadnicze zawodowe" },
  { value: "secondary", label: "średnie" },
  { value: "higher", label: "wyższe" },
  { value: "unknown", label: "brak danych" },
] as const satisfies readonly ChoiceFieldOption[];

export const PDJ_SEX_OPTIONS = [
  { value: "female", label: "Kobieta" },
  { value: "male", label: "Mężczyzna" },
] as const satisfies readonly ChoiceFieldOption<PdjSex>[];

export type PdjResidence = (typeof PDJ_RESIDENCE_OPTIONS)[number]["value"];
export type PdjEducation = (typeof PDJ_EDUCATION_OPTIONS)[number]["value"];

export type PdjFormFieldId =
  | "firstName"
  | "birthDate"
  | "sex"
  | "residence"
  | "fatherEducation"
  | "motherEducation"
  | "examiner"
  | "examinationDate"
  | "age";

export type PdjFormField =
  | { readonly id: PdjFormFieldId; readonly label: string; readonly kind: "text"; readonly required: true; readonly maxLength: number }
  | { readonly id: PdjFormFieldId; readonly label: string; readonly kind: "date"; readonly required: true; readonly defaultsToToday?: true }
  | { readonly id: PdjFormFieldId; readonly label: string; readonly kind: "choice"; readonly required: true; readonly options: readonly ChoiceFieldOption[] }
  | { readonly id: PdjFormFieldId; readonly label: string; readonly kind: "computed-age"; readonly required: false };

export interface PdjFormFrame {
  /** Not shown to the diagnostician: the frames are drawn, not titled. Used in the admin view. */
  readonly name: string;
  readonly fields: readonly PdjFormField[];
}

/**
 * How the examined person's first name, the birth date and the examiner's name may be kept
 * [PROPOSAL, open question 23 to the client]. "report-only": used for the report header (and the
 * age) only, kept in the examination's server memory until it ends, never logged or exported.
 * Switching to "store" is this one value; `exportablePdjDetails` and every future store or export
 * read it.
 */
export type PersonalDataPolicy = "report-only" | "store";

/** Upper bound on a typed name, so the server never takes unbounded text. [PROPOSAL] */
const NAME_MAX_LENGTH = 100;

export const PDJ_ITEM_IDS = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L", "M", "N", "O", "P", "R", "S", "T", "U", "W"] as const;
export type PdjItemId = (typeof PDJ_ITEM_IDS)[number];

const oneTwoThree = ["1", "2", "3"] as const;
const single = (id: PdjItemId, options: readonly string[], required = true): AnswerItem => ({ kind: "single", id, options, required });

/** The answer screen, items A–W in the order of the specification (INC-004 criterion 12). */
const PDJ_ITEMS: readonly AnswerItem[] = [
  single("A", oneTwoThree, false),
  { kind: "number", id: "B", min: 0, max: 150, required: true },
  { kind: "multi", id: "C", options: ["1", "2", "3", "4", "5"], required: true, exclusiveOption: "1" },
  single("D", ["1u", "1", "2", "3", "4", "5", "6/7", "8"]),
  single("E", ["1", "2"]),
  single("F", ["1", "2", "3", "4", "5", "6"]),
  { kind: "multi", id: "G", options: ["1", "2", "3", "4", "5"], required: true, exclusiveOption: "1" },
  single("H", oneTwoThree),
  single("I", oneTwoThree),
  { kind: "multi", id: "J", options: oneTwoThree, required: false },
  single("K", oneTwoThree),
  single("L", oneTwoThree),
  single("M", oneTwoThree),
  single("N", oneTwoThree),
  single("O", ["1", "2"]),
  single("P", oneTwoThree),
  single("R", oneTwoThree),
  single("S", oneTwoThree),
  single("T", oneTwoThree),
  single("U", oneTwoThree),
  single("W", oneTwoThree),
];

/** The demographic form in its four frames (INC-004 criterion 5). */
const PDJ_FORM_FRAMES: readonly PdjFormFrame[] = [
  {
    name: "Ramka 1",
    fields: [
      { id: "firstName", label: "Imię", kind: "text", required: true, maxLength: NAME_MAX_LENGTH },
      { id: "birthDate", label: "Data urodzenia", kind: "date", required: true },
      { id: "sex", label: "Płeć", kind: "choice", required: true, options: PDJ_SEX_OPTIONS },
    ],
  },
  {
    name: "Ramka 2",
    fields: [{ id: "residence", label: "Miejsce zamieszkania", kind: "choice", required: true, options: PDJ_RESIDENCE_OPTIONS }],
  },
  {
    name: "Ramka 3",
    fields: [
      { id: "fatherEducation", label: "Wykształcenie ojca", kind: "choice", required: true, options: PDJ_EDUCATION_OPTIONS },
      { id: "motherEducation", label: "Wykształcenie matki", kind: "choice", required: true, options: PDJ_EDUCATION_OPTIONS },
    ],
  },
  {
    name: "Ramka 4",
    fields: [
      { id: "examiner", label: "Badający", kind: "text", required: true, maxLength: NAME_MAX_LENGTH },
      { id: "examinationDate", label: "Data badania", kind: "date", required: true, defaultsToToday: true },
      { id: "age", label: "Wiek badanego", kind: "computed-age", required: false },
    ],
  },
];

const PDJ_FULL_NAME = "Pedagogiczna diagnoza umiejętności czytania i pisania u uczniów szkół podstawowych. Pomiar jakościowy";

/** The fixed words of Table 1, in order (INC-004 criterion 24). */
const TABLE1_WORDS = ["pierwszej", "drugiej", "trzeciej", "czwartej", "piątej", "szóstej", "siódmej", "ósmej"] as const;

/**
 * The report template, male version verbatim from the specification ("Opisy wyników").
 * Placeholders: `<X>` is the dictionary text of the chosen option of item X; `<X.>` is the same
 * and ends a sentence after it; `<B>` is the Table 1 word for the value of B; `<C>`, `<G>`, `<J>`
 * are the multi-choice sentences built from `lists`. The specification writes the A sentence as
 * `<A> Tempo…`; `<A.>` keeps that and says that A is a sentence of its own.
 */
const MALE_TEMPLATE: ReportTemplate = {
  paragraphs: [
    "Badanie przeprowadzono z wykorzystaniem „Pedagogicznej diagnostyki umiejętności czytania i pisania u uczniów szkół podstawowych\". Analizie poddano poziom znajomości liter, poziom czytania głośnego a także poprawność zapisu oraz jakość pisma odręcznego. <A.> Tempo czytania głośnego odpowiada poziomowi <B> klasy szkoły podstawowej. Badanie poprawności czytania głośnego wykazało, że <C>",
    "W próbie czytania tekstu narracyjnego Uczeń wykonał zadanie odpowiadające poziomem trudności klasie <D>. Tekst odczytał w <E> tempie, <F>.",
    "<G>",
    "<H>",
    "Uczeń wykazał się <I> rozumieniem czytanych treści.",
    "<J>",
    "W przeprowadzonym dyktandzie uczeń <K> <L> <M> <N>",
    "Przeprowadzona ocena pisma odręcznego dokonana na podstawie analizy <O> wskazuje, że <P> <R> <S> <T> <U> <W>",
  ],
  lists: {
    C: { intro: "podczas czytania uczniowi zdarza się " },
    G: { intro: "Wystąpiły błędy polegające na " },
    J: { intro: "Czytaniu głośnemu towarzyszą " },
  },
};

/**
 * [PROPOSAL, open question 5 to the client] The specification gives the template's fixed words in
 * the male form only. This female version changes exactly those words ("Uczeń wykonał" →
 * "Uczennica wykonała", "odczytał" → "odczytała", "Uczeń wykazał się" → "Uczennica wykazała się",
 * "uczniowi" → "uczennicy", "uczeń" → "uczennica") and must be confirmed by the client.
 */
const FEMALE_TEMPLATE: ReportTemplate = {
  paragraphs: [
    MALE_TEMPLATE.paragraphs[0],
    "W próbie czytania tekstu narracyjnego Uczennica wykonała zadanie odpowiadające poziomem trudności klasie <D>. Tekst odczytała w <E> tempie, <F>.",
    "<G>",
    "<H>",
    "Uczennica wykazała się <I> rozumieniem czytanych treści.",
    "<J>",
    "W przeprowadzonym dyktandzie uczennica <K> <L> <M> <N>",
    MALE_TEMPLATE.paragraphs[7],
  ],
  lists: {
    C: { intro: "podczas czytania uczennicy zdarza się " },
    G: MALE_TEMPLATE.lists.G,
    J: MALE_TEMPLATE.lists.J,
  },
};

export const PDJ_DEFINITION = {
  slug: "pdj",
  name: "PDJ",
  fullName: PDJ_FULL_NAME,
  ageRange: { min: { years: 7, months: 0 }, max: { years: 15, months: 11 } } satisfies AgeRange,

  /** [PROPOSAL, open point 3] `PDJ` and 9 digits, as in the example PDJ713772420. */
  accessCode: { prefix: "PDJ", digits: 9 },

  /**
   * The banner (Baner PDJ.png) has not been supplied. Dropping the file at public/<bannerPath>
   * switches it on; until then the full name is shown as a text header in its place.
   */
  bannerPath: "/tools/pdj/banner.png",

  disclaimer:
    "Zamieszczone w Systemie Wsparcia Diagnosty generatory opisów wyników mają charakter wyłącznie pomocniczy i stanowią materiał wyjściowy do dalszych analiz i opracowań. Pełna odpowiedzialność za opisy poszczególnych wyników oraz formułowane diagnozy spoczywa wyłącznie na diagnoście.",

  /** [PROPOSAL] Shown on the portal while the report data are incomplete (INC-004 criterion 28). */
  notReadyNote: "Narzędzie w przygotowaniu.",

  personalData: "report-only" as PersonalDataPolicy,

  form: {
    requiredLegend: "UWAGA: * przy nazwie pola, oznacza wymagane pole do uzupełnienia.",
    frames: PDJ_FORM_FRAMES,
    nameMaxLength: NAME_MAX_LENGTH,
    ageOutOfRange: "UWAGA wiek osoby badanej jest poza zakresem wiekowym narzędzia!",
    invalidForm:
      "Błędnie uzupełniony formularz! Nie wszystkie pola zostały prawidłowo uzupełnione. Prosimy uzupełnić brakujące dane lub poprawić ewentualne błędy.",
  },

  answers: {
    title: PDJ_FULL_NAME,
    items: PDJ_ITEMS,
    messages: {
      nothingFilled: "Nie wypełniono żadnych danych.",
      incomplete: "Nie uzupełniono wszystkich pozycji. Sprawdź wprowadzone dane.",
      outOfRange: "Wpisane wyniki znajdują się poza możliwym przedziałem wartości, sprawdź wprowadzone dane.",
      /** `{min}` and `{max}` are the item's bounds. */
      outOfRangeAtItem: "Wartość poza dopuszczalnym zakresem ({min}-{max})",
      confirm: "Upewnij się, czy wszystkie dane zostały wprowadzone prawidłowo. Nie będzie możliwości powrotu do tego ekranu.",
      checkAnswers: "Chcę sprawdzić dane",
      goOn: "Rozumiem, idź dalej",
    },
  },

  report: {
    heading: "SYSTEM WSPARCIA DIAGNOSTY",
    /** As in the specification's header table; "Diagnosta" has no colon there. */
    headerLabels: {
      firstName: "Imię:",
      examiner: "Diagnosta",
      age: "Wiek:",
      birthDate: "Data urodzenia:",
      examinationDate: "Data badania:",
    },
    /** The item looked up in Table 1, and the fixed words of its rows. */
    table1: { itemId: "B", words: TABLE1_WORDS },
    templates: { male: MALE_TEMPLATE, female: FEMALE_TEMPLATE } satisfies Record<PdjSex, ReportTemplate>,
    exportButton: "Eksportuj do PDF",
    emailLabel: "Adres email, do wysyłki raportu:",
    emailButton: "Wyślij raport e-mailem",
    emailFailed: "Wysyłka raportu nie powiodła się – sprawdź poprawność wprowadzonego adresu e-mail.",
    emailSent:
      "Raport został wysłany na podany adres e-mail. Jeśli nie odnajdujesz wiadomości w skrzynce odbiorczej, prosimy o sprawdzenie folderu spam.",
    /** `{code}` is the access code used. */
    pdfFileName: "raport_{code}.pdf",
  },

  email: {
    from: "wyniki@pracowniatestow.pl",
    /** [OPEN, open point 7] The specification gives no subject line. */
    subject: "Raport z badania PDJ",
    paragraphs: [
      "Dzień dobry!",
      "W załączniku znajduje się raport z wykonanego badania. Ma on charakter wyłącznie pomocniczy i stanowi materiał wyjściowy do dalszych analiz i opracowań. Pełna odpowiedzialność za opisy poszczególnych wyników oraz formułowane diagnozy spoczywa wyłącznie na diagnoście.",
      "Niniejsza wiadomość, w szczególności jej załącznik jest poufna. W przypadku gdy nie jest Pan/Pani zamierzonym jej adresatem informujemy, że wszelkie rozpowszechnianie, dystrybucja lub powielanie powyższej wiadomości oraz treści załącznika jest zabronione. Jednocześnie prosimy o niezwłoczne usunięcie powyższej wiadomości.",
      "Wiadomość generowana automatycznie, prosimy nie odpowiadać.",
    ],
    /** The Pracownia logo under the text (pdj-image-04-email-footer-logo.png is the same image). */
    logoPath: "/logo.png",
    logoAlt: "PTPiP – Pracownia Testów Psychologicznych i Pedagogicznych",
  },
} as const;

export type PdjDefinition = typeof PDJ_DEFINITION;
