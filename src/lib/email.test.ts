import { describe, expect, it } from "vitest"
import { isEmail } from "./email"

describe("isEmail", () => {
  it.each(["diagnosta@poradnia.pl", "jan.kowalski+raport@poradnia-gdansk.edu.pl", "o'brien@example.com", "a_b-c!#$%&*=?^`{|}~@x.co", " diagnosta@poradnia.pl "])("accepts %s", (s) => {
    expect(isEmail(s)).toBe(true)
  })
  it.each(["", "diagnosta", "diagnosta@", "@poradnia.pl", "diagnosta@poradnia", "diag nosta@poradnia.pl", ".diagnosta@poradnia.pl", "diagnosta.@poradnia.pl", "dia..gnosta@poradnia.pl", "diagnosta@-poradnia.pl", "diagnosta@poradnia..pl", "diagnosta@poradnia.p1", "diagnosta@@poradnia.pl"])("refuses %j", (s) => {
    expect(isEmail(s)).toBe(false)
  })
})
