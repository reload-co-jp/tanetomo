import { describe, expect, it } from "vitest"
import type { Character, Figure, Mythology } from "../content/schema"
import { hasWorkList, MIN_WORKS_FOR_LIST } from "../content/workList"

const myth = (overrides: Partial<Mythology> = {}) =>
  ({
    id: "norse",
    kind: "myth",
    comingSoon: false,
    figureIds: [],
    ...overrides,
  }) as Mythology
const figures = [{ id: "odin", mythologyIds: ["norse"] }] as Figure[]
const characters = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    workId: `work-${i}`,
    motifs: [{ figureId: "odin" }],
  })) as Character[]

describe("hasWorkList", () => {
  it("元ネタにした作品が下限以上ある神話だけ一覧ページを持つ", () => {
    expect(hasWorkList(myth(), figures, characters(MIN_WORKS_FOR_LIST))).toBe(
      true
    )
    expect(
      hasWorkList(myth(), figures, characters(MIN_WORKS_FOR_LIST - 1))
    ).toBe(false)
  })
  it("同じ作品のキャラクターは1作品と数える", () => {
    const same = characters(MIN_WORKS_FOR_LIST).map((c) => ({
      ...c,
      workId: "work-0",
    }))
    expect(hasWorkList(myth(), figures, same)).toBe(false)
  })
  it("準備中の神話と、歴史・名作文学は対象外", () => {
    const many = characters(MIN_WORKS_FOR_LIST)
    expect(hasWorkList(myth({ comingSoon: true }), figures, many)).toBe(false)
    expect(hasWorkList(myth({ kind: "history" }), figures, many)).toBe(false)
  })
})
