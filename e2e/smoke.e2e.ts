/* Smoke test before showing the prototype to the client: password gate → B3/6 b36-07 to the result →
   DKCP pdj-02 to the result → admin "Przypadki testowe" 10/10 and 8/8. Runs against `vite preview` of dist/. */
import { readFileSync } from "node:fs"
import { expect, test, type Page } from "@playwright/test"

const json = (f: string) => JSON.parse(readFileSync(new URL(`../src/data/tools/${f}`, import.meta.url), "utf8"))
const B36 = json("b3-6.json"), PDJ = json("pdj.json")
const caseOf = (d: any, id: string) => d.cases.find((c: any) => c.id === id)
const flat = (s: string) => s.replace(/\s+/g, " ").trim()

/** Only the hash of the password is in the repo; the test reads it to open the gate when E2E_PASSWORD is not given. */
const HASH = /const HASH = "([0-9a-f]{64})"/.exec(readFileSync(new URL("../src/proto/Gate.tsx", import.meta.url), "utf8"))![1]

async function signIn(page: Page) {
  await page.goto("./")
  await expect(page.getByText("Dostęp chroniony hasłem")).toBeVisible()
  const pw = page.getByLabel("Hasło")
  await pw.fill("to-nie-jest-haslo")
  await page.getByRole("button", { name: "Wejdź" }).click()
  await expect(page.getByText("Nieprawidłowe hasło.")).toBeVisible()
  if (process.env.E2E_PASSWORD) {
    await pw.fill(process.env.E2E_PASSWORD)
    await page.getByRole("button", { name: "Wejdź" }).click()
  } else {
    test.info().annotations.push({ type: "gate", description: "E2E_PASSWORD not set: wrong password checked, the gate opened with the stored hash" })
    await page.evaluate((h) => localStorage.setItem("swd-v3-gate", h), HASH)
    await page.reload()
  }
  await expect(page.getByRole("heading", { name: "System Wsparcia Diagnosty" })).toBeVisible()
}

/** Tool page → "Rozpocznij badanie" → fill the metric with a reference case from the prototype bar → "Dalej". */
async function startWithExample(page: Page, short: string, caseId: string) {
  await page.goto("./#/")
  await page.getByRole("link", { name: new RegExp(short.replace("/", "\\/")) }).click()
  await page.getByRole("button", { name: "Rozpocznij badanie" }).click()
  await page.getByRole("combobox", { name: "Wypełnij przykładem" }).click()
  await page.getByRole("option", { name: new RegExp(`^${caseId}`) }).click()
  await expect(page.getByText(`Wypełniono przykładem ${caseId}`)).toBeVisible()
  await page.getByRole("button", { name: "Dalej" }).click()
}
const confirmNext = (page: Page) => page.getByRole("button", { name: "Rozumiem, idź dalej" }).click()

let errors: string[] = []
test.beforeEach(({ page }) => {
  errors = []
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()) })
  page.on("pageerror", (e) => errors.push(e.message))
})
test.afterEach(() => expect(errors, "console errors").toEqual([]))

test("pokaz: B3/6 b36-07, DKCP pdj-02, przypadki testowe", async ({ page }) => {
  await signIn(page)

  await test.step("B3/6 b36-07 → wynik, 4 obszary", async () => {
    await startWithExample(page, "B3/6", "b36-07")
    // b36-07 has "Przerwy w badaniu" = 2, not offered by the definition: the behaviour step is skipped
    await page.getByRole("button", { name: "Pomiń" }).click()
    await confirmNext(page)
    await expect(page.getByText("Wyniki surowe testów.")).toBeVisible()
    await page.getByRole("button", { name: "Dalej" }).click()
    await confirmNext(page)
    await expect(page.getByRole("heading", { name: "Podsumowanie metryczki" })).toBeVisible()
    await page.getByRole("button", { name: /Tabela wyników/ }).click() // on screen only, collapsed by default
    const table = page.locator("table").filter({ hasText: "Obszary" }).first()
    for (const [area, sten] of Object.entries(caseOf(B36, "b36-07").expected.areas as Record<string, number>)) {
      const row = table.getByRole("row").filter({ has: page.getByText(area, { exact: true }) })
      await expect(row, area).toHaveCount(1)
      await expect(row.getByRole("cell").nth(2), area).toHaveText(String(sten))
    }
  })

  await test.step("DKCP pdj-02 → wynik, początek opisu", async () => {
    await startWithExample(page, "DKCP", "pdj-02")
    await expect(page.getByRole("button", { name: "Dalej" })).toBeVisible()
    await page.getByRole("button", { name: "Dalej" }).click()
    await confirmNext(page)
    await expect(page.getByRole("heading", { name: "Opis wyników" })).toBeVisible()
    const head = flat(caseOf(PDJ, "pdj-02").expected.text).slice(0, 200)
    expect(flat(await page.locator("article").innerText())).toContain(head)
  })

  for (const [short, key, n] of [["B3/6", "b36", 10], ["DKCP", "dkcp", 8]] as const) {
    await test.step(`admin ${short}: przypadki testowe ${n}/${n}`, async () => {
      await page.goto(`./#/admin/t/${key}`)
      await page.getByRole("button", { name: /^Przypadki testowe/ }).first().click()
      await page.getByRole("button", { name: "Uruchom wszystkie" }).click()
      await expect(page.getByText(`${n}/${n} zgodnych`, { exact: true })).toBeVisible()
    })
  }
})

test("pokaz: admin — nowa wersja, publikacja, powrót; szukanie kodu; generowanie kodów", async ({ page }) => {
  await signIn(page)

  await test.step("B3/6: szkic v2 → publikacja → przywrócenie v1", async () => {
    await page.goto("./#/admin/t/b36")
    await page.getByRole("button", { name: "Nowa wersja (szkic)" }).click()
    await expect(page.getByText("Utworzono szkic v2")).toBeVisible()
    await page.getByRole("button", { name: "Opublikuj v2" }).click()
    const dialog = page.getByRole("alertdialog").or(page.getByRole("dialog"))
    await expect(dialog.getByText("10/10 zgodnych")).toBeVisible()
    await dialog.getByRole("button", { name: "Opublikuj v2" }).click()
    await expect(page.getByText("Opublikowano v2")).toBeVisible()
    await page.getByRole("combobox", { name: "Wersja" }).click()
    await page.getByRole("option", { name: /^v1/ }).click()
    await page.getByRole("button", { name: "Przywróć v1 do pracy" }).click()
    await dialog.getByLabel("Powód (zapisywany w historii)").fill("pokaz")
    await dialog.getByRole("button", { name: "Przywróć v1" }).click()
    await expect(page.getByText("v1 jest znowu aktywna")).toBeVisible()
  })

  await test.step("Kody: szukanie użytego kodu i otwarcie wyniku", async () => {
    await page.goto("./#/admin/kody")
    await page.getByRole("tab", { name: /Badania/ }).click()
    const code = (await page.getByRole("row").nth(1).getByRole("cell").filter({ hasText: /^(B36|DKCP)\d{9}$/ }).first().innerText()).trim()
    await page.getByLabel("Szukaj kodu we wszystkich narzędziach").fill(code)
    await expect(page.getByText(/^użyty /).first()).toBeVisible()
    await page.getByRole("button", { name: "Otwórz wynik" }).first().click()
    await expect(page.getByRole("dialog").getByText(/Opis wyników|Podsumowanie metryczki/).first()).toBeVisible()
    await page.keyboard.press("Escape")
  })

  await test.step("Kody: generowanie partii 100 000", async () => {
    await page.getByRole("button", { name: "Generuj kody" }).click()
    const dialog = page.getByRole("dialog")
    await dialog.getByLabel("Liczba kodów").fill("100000")
    await dialog.getByRole("button", { name: "Generuj", exact: true }).click()
    await expect(dialog.getByText("100 000 / 100 000 kodów")).toBeVisible()
    await expect(dialog.getByRole("button", { name: "Pobierz CSV" })).toBeVisible()
  })
})
