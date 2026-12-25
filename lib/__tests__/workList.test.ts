import { describe, expect, it } from "vitest"
import type { Character, Figure, Mythology, Work } from "../content/schema"
import {
  hasWorkList,
  mediaWithWorkList,
  MIN_WORKS_FOR_LIST,
  MIN_WORKS_FOR_MEDIA_LIST,
} from "../content/workList"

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

describe("mediaWithWorkList", () => {
  const n = MIN_WORKS_FOR_MEDIA_LIST
  const works = (type: Work["type"], mediaTypes: Work["type"][] = []) =>
    Array.from({ length: n }, (_, i) => ({
      id: `work-${i}`,
      type,
      mediaTypes,
    })) as Work[]

  it("展開先の媒体も数え、下限以上の媒体だけを返す", () => {
    expect(
      mediaWithWorkList(works("manga", ["anime"]), characters(n), figures, [
        myth(),
      ])
    ).toEqual(["anime", "manga"])
    expect(
      mediaWithWorkList(works("manga"), characters(n - 1), figures, [myth()])
    ).toEqual([])
  })
  it("歴史・名作文学だけを元ネタにした作品は数えない", () => {
    expect(
      mediaWithWorkList(works("anime"), characters(n), figures, [
        myth({ kind: "history" }),
      ])
    ).toEqual([])
  })
})
