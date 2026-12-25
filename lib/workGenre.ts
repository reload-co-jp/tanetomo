import { workTypes, type Work } from "./content/schema"

export type WorkType = keyof typeof workTypes

/** ジャンル見出しに添える英語表記 */
export const workTypesEn: Record<WorkType, string> = {
  manga: "Manga",
  anime: "Anime",
  game: "Game",
  novel: "Novel",
  film: "Film",
  drama: "Drama",
}

/** ジャンル（作品の主な媒体 type）ごとに分ける。並びは workTypes の定義順で、空のジャンルは除く */
export const groupByWorkType = <T>(items: T[], workOf: (item: T) => Work) =>
  (Object.keys(workTypes) as WorkType[])
    .map((type) => ({
      type,
      label: workTypes[type],
      en: workTypesEn[type],
      items: items.filter((item) => workOf(item).type === type),
    }))
    .filter((g) => g.items.length > 0)

/** ジャンル見出しのアンカー（Section の id から作られる見出し id） */
export const genreAnchor = (type: WorkType) => `#genre-${type}-title`

/** 作品一覧の見出しに並べる媒体の順（検索でよく使われる語を先にする） */
export const mediaOrder: WorkType[] = [
  "anime",
  "manga",
  "game",
  "film",
  "drama",
  "novel",
]

/** 作品の媒体（主な媒体と、アニメ化などの展開先） */
export const mediaOf = (work: Work): WorkType[] =>
  mediaOrder.filter((t) => t === work.type || work.mediaTypes.includes(t))

/** 作品群に含まれる媒体の名前（重複なし） */
export const mediaLabels = (works: Work[]): string[] =>
  mediaOrder
    .filter((t) => works.some((w) => mediaOf(w).includes(t)))
    .map((t) => workTypes[t])
