/* The portal on a phone (375 px): B3/6 and DKCP to the result without horizontal scrolling of the page. */
import { expect, test, type Page } from "@playwright/test"
import { readFileSync } from "node:fs"

const HASH = /const HASH = "([0-9a-f]{64})"/.exec(readFileSync(new URL("../src/proto/Gate.tsx", import.meta.url), "utf8"))![1]
test.use({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true })

const noSideScroll = async (page: Page, where: string) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), where).toBeLessThanOrEqual(0)

test("portal 375 px: B3/6 b36-07 i DKCP pdj-02 do wyniku", async ({ page }) => {
  const errors: string[] = []
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()) })
  page.on("pageerror", (e) => errors.push(e.message))
  await page.goto("./")
  await page.evaluate((h) => localStorage.setItem("swd-v3-gate", h), HASH)
  await page.reload()
  await expect(page.getByRole("heading", { name: "System Wsparcia Diagnosty" })).toBeVisible()
  await noSideScroll(page, "lista")
  for (const [short, id, b36] of [["B3/6", "b36-07", true], ["DKCP", "pdj-02", false]] as const) {
    await page.goto("./#/")
    await page.getByRole("link", { name: new RegExp(short.replace("/", "\\/")) }).click()
    await page.getByRole("button", { name: "Rozpocznij badanie" }).click()
    await noSideScroll(page, `${short} metryczka`)
    await page.getByRole("combobox", { name: "Wypełnij przykładem" }).click()
    await page.getByRole("option", { name: new RegExp(`^${id}`) }).click()
    await page.getByRole("button", { name: "Dalej" }).click()
    if (b36) { await page.getByRole("button", { name: "Pomiń" }).click(); await page.getByRole("button", { name: "Rozumiem, idź dalej" }).click() }
    await noSideScroll(page, `${short} odpowiedzi`)
    await page.getByRole("button", { name: "Dalej" }).click()
    await page.getByRole("button", { name: "Rozumiem, idź dalej" }).click()
    await expect(page.getByRole("heading", { name: "Opis wyników" })).toBeVisible()
    await noSideScroll(page, `${short} wynik`)
  }
  expect(errors, "console errors").toEqual([])
})
