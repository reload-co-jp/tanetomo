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
