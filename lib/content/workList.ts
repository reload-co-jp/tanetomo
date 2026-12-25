import type { Character, Figure, Mythology, Work } from "./schema"
import { mediaOf, mediaOrder } from "../workGenre"

/** 「〇〇神話が元ネタの作品一覧」ページを作る作品数の下限（少ないと原典ページと内容が重なるため） */
export const MIN_WORKS_FOR_LIST = 6

/** 「神話が元ネタの〇〇一覧」（/origins/[media]/）を作る作品数の下限 */
export const MIN_WORKS_FOR_MEDIA_LIST = 12

/** 神話・伝説として扱う原典か（準備中と、歴史・名作文学は除く） */
export const isMythOrLegend = (mythology: Mythology): boolean =>
  !mythology.comingSoon &&
  (mythology.kind === "myth" || mythology.kind === "legend")

/**
 * 「〇〇神話が元ネタの作品一覧」（/sources/[slug]/works/）を持つ神話・伝説か。
 * ページの生成とリンク切れの検証（validate）で同じ条件を使う。
 */
export const hasWorkList = (
  mythology: Mythology,
  figures: Figure[],
  characters: Character[]
): boolean => {
  if (!isMythOrLegend(mythology)) return false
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

/**
 * 「神話が元ネタの〇〇一覧」（/origins/[media]/）を持つ媒体。
 * 神話・伝説の人物を元ネタにしたキャラクターや設定を持つ作品を媒体別に数え、
 * 下限以上のものだけを返す。ページの生成とリンク切れの検証（validate）で同じ条件を使う。
 */
export const mediaWithWorkList = (
  works: Work[],
  characters: Character[],
  figures: Figure[],
  mythologies: Mythology[]
): Work["type"][] => {
  const targets = mythologies.filter(isMythOrLegend)
  const mythIds = new Set(targets.map((m) => m.id))
  const figureIds = new Set([
    ...targets.flatMap((m) => m.figureIds),
    ...figures
      .filter((f) => f.mythologyIds.some((id) => mythIds.has(id)))
      .map((f) => f.id),
  ])
  const workIds = new Set(
    characters
      .filter((c) =>
        c.motifs.some((m) => m.figureId && figureIds.has(m.figureId))
      )
      .map((c) => c.workId)
  )
  const listed = works.filter((w) => workIds.has(w.id))
  return mediaOrder.filter(
    (type) =>
      listed.filter((w) => mediaOf(w).includes(type)).length >=
      MIN_WORKS_FOR_MEDIA_LIST
  )
}
