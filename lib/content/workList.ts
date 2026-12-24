import type { Character, Figure, Mythology } from "./schema"

/** 「〇〇神話が元ネタの作品一覧」ページを作る作品数の下限（少ないと原典ページと内容が重なるため） */
export const MIN_WORKS_FOR_LIST = 6

/**
 * 「〇〇神話が元ネタの作品一覧」（/sources/[slug]/works/）を持つ神話・伝説か。
 * ページの生成とリンク切れの検証（validate）で同じ条件を使う。
 */
export const hasWorkList = (
  mythology: Mythology,
  figures: Figure[],
  characters: Character[]
): boolean => {
  if (mythology.comingSoon) return false
  if (mythology.kind !== "myth" && mythology.kind !== "legend") return false
  const figureIds = new Set([
    ...mythology.figureIds,
    ...figures
      .filter((f) => f.mythologyIds.includes(mythology.id))
      .map((f) => f.id),
  ])
  const workIds = new Set(
    characters
      .filter((c) =>
        c.motifs.some((m) => m.figureId && figureIds.has(m.figureId))
      )
      .map((c) => c.workId)
  )
  return workIds.size >= MIN_WORKS_FOR_LIST
}
