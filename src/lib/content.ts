/* Texts and structure taken from the client specification (B3/6, DKCP). */
export const AREAS: { key: string; label: string; scales: string[]; color: string }[] = [
  { key: "area_poz", color: "var(--chart-1)", label: "Poznawczy", scales: ["pwp", "fon", "pam", "plan", "tempo"] },
  { key: "area_mot", color: "var(--chart-2)", label: "Motoryczny", scales: ["mal"] },
  { key: "area_es", color: "var(--chart-3)", label: "Emocjonalno-społeczny", scales: ["emo", "empatia"] },
  { key: "area_ke", color: "var(--chart-4)", label: "Kompetencje edukacyjne", scales: ["pisanie", "czy", "rozum", "orient", "wiedza"] },
];
export const SCALE_TESTS = { pwp: [1, 18, 23], fon: [9, 10, 11, 12, 14], pam: [2, 3, 6], plan: [17], tempo: [22], mal: ["7a", "7b", 8], emo: [4, 5], empatia: [24], pisanie: [13], czy: [15, 16], rozum: [19], orient: [20], wiedza: [21] };
export const DISC = "Zamieszczone w Systemie Wsparcia Diagnosty generatory opisów wyników mają charakter wyłącznie pomocniczy i stanowią materiał wyjściowy do dalszych analiz i opracowań. Pełna odpowiedzialność za opisy poszczególnych wyników oraz formułowane diagnozy spoczywa wyłącznie na diagnoście.";
export const MSG = {
  form: "Błędnie uzupełniony formularz! Nie wszystkie pola zostały prawidłowo uzupełnione. Prosimy uzupełnić brakujące dane lub poprawić ewentualne błędy.",
  code: "Wprowadzono błędny lub zużyty kod!",
  age: "UWAGA: wiek osoby badanej jest poza zakresem wiekowym narzędzia!",
  confirm: "Upewnij się, czy wszystkie dane zostały wprowadzone prawidłowo. Nie będzie możliwości powrotu do tego ekranu.",
  partial: "Nie uzupełniono wszystkich pozycji. Sprawdź wprowadzone dane.",
  empty: "Nie wypełniono żadnych danych.",
  skip: "Czy na pewno chcesz pominąć ten krok?",
  scores: "Wpisane wyniki znajdują się poza możliwym przedziałem wartości, sprawdź wprowadzone dane.",
};
