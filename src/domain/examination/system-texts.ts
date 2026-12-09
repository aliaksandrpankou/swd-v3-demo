// The Polish texts that belong to the examination flow and the report of every tool, not to one tool:
// the disclaimer, the form and answer-screen messages, the report heading and buttons, the e-mail.
// They were the tool-independent part of the PDJ definition of INC-004 and are copied from it unchanged
// (the client's specification, docs/kb/sources/pdj/). The texts of a particular tool (fields, template,
// full name) are in its definition document. Texts marked [OPEN] wait for the client's answer.

export const SYSTEM_TEXTS = {
  disclaimer:
    "Zamieszczone w Systemie Wsparcia Diagnosty generatory opisów wyników mają charakter wyłącznie pomocniczy i stanowią materiał wyjściowy do dalszych analiz i opracowań. Pełna odpowiedzialność za opisy poszczególnych wyników oraz formułowane diagnozy spoczywa wyłącznie na diagnoście.",

  /** Shown on the portal for a tool that has no published version. */
  notReadyNote: "Narzędzie w przygotowaniu.",

  form: {
    requiredLegend: "UWAGA: * przy nazwie pola, oznacza wymagane pole do uzupełnienia.",
    ageOutOfRange: "UWAGA wiek osoby badanej jest poza zakresem wiekowym narzędzia!",
    invalidForm:
      "Błędnie uzupełniony formularz! Nie wszystkie pola zostały prawidłowo uzupełnione. Prosimy uzupełnić brakujące dane lub poprawić ewentualne błędy.",
    /** Upper bound on a typed text, so the server never takes unbounded input. [PROPOSAL] */
    textMaxLength: 100,
  },

  answers: {
    nothingFilled: "Nie wypełniono żadnych danych.",
    incomplete: "Nie uzupełniono wszystkich pozycji. Sprawdź wprowadzone dane.",
    outOfRange: "Wpisane wyniki znajdują się poza możliwym przedziałem wartości, sprawdź wprowadzone dane.",
    /** `{min}` and `{max}` are the item's bounds. */
    outOfRangeAtItem: "Wartość poza dopuszczalnym zakresem ({min}-{max})",
    confirm: "Upewnij się, czy wszystkie dane zostały wprowadzone prawidłowo. Nie będzie możliwości powrotu do tego ekranu.",
    checkAnswers: "Chcę sprawdzić dane",
    goOn: "Rozumiem, idź dalej",
    /** The buttons of a step that can be skipped, and what the skip asks. A tool may word the message itself. */
    skip: "POMIŃ",
    next: "DALEJ",
    skipConfirm: "Czy na pewno chcesz pominąć ten krok?",
    enterData: "Chcę wprowadzić dane",
  },

  report: {
    heading: "SYSTEM WSPARCIA DIAGNOSTY",
    exportButton: "Eksportuj do PDF",
    emailLabel: "Adres email, do wysyłki raportu:",
    emailButton: "Wyślij raport e-mailem",
    emailFailed: "Wysyłka raportu nie powiodła się – sprawdź poprawność wprowadzonego adresu e-mail.",
    emailSent:
      "Raport został wysłany na podany adres e-mail. Jeśli nie odnajdujesz wiadomości w skrzynce odbiorczej, prosimy o sprawdzenie folderu spam.",
    /** The results table (Ws, STEN, level, interval) of a tool whose definition has one. */
    resultsTable: {
      caption: "Tabela wyników",
      indicator: "Wskaźnik",
      ws: "Ws",
      sten: "STEN",
      level: "Poziom",
      interval: "Przedział ufności",
    },
    /** `{code}` is the access code used. */
    pdfFileName: "raport_{code}.pdf",
  },

  email: {
    from: "wyniki@pracowniatestow.pl",
    /** [OPEN] The specification gives no subject line. `{tool}` is the short name of the tool. */
    subject: "Raport z badania {tool}",
    paragraphs: [
      "Dzień dobry!",
      "W załączniku znajduje się raport z wykonanego badania. Ma on charakter wyłącznie pomocniczy i stanowi materiał wyjściowy do dalszych analiz i opracowań. Pełna odpowiedzialność za opisy poszczególnych wyników oraz formułowane diagnozy spoczywa wyłącznie na diagnoście.",
      "Niniejsza wiadomość, w szczególności jej załącznik jest poufna. W przypadku gdy nie jest Pan/Pani zamierzonym jej adresatem informujemy, że wszelkie rozpowszechnianie, dystrybucja lub powielanie powyższej wiadomości oraz treści załącznika jest zabronione. Jednocześnie prosimy o niezwłoczne usunięcie powyższej wiadomości.",
      "Wiadomość generowana automatycznie, prosimy nie odpowiadać.",
    ],
    /** The Pracownia logo under the text. */
    logoPath: "/logo.png",
    logoAlt: "PTPiP – Pracownia Testów Psychologicznych i Pedagogicznych",
  },
} as const;

/** The banner of a tool, when the client supplies one: `public/tools/<slug>/banner.png`. */
export function bannerPath(slug: string): string {
  return `/tools/${slug}/banner.png`;
}
