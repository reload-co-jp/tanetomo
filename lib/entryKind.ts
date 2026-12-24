import {
  entryKinds,
  motifAspects,
  originRelations,
  type Character,
  type EntryKind,
} from "./content/schema"

/** 種類の表示名（キャラクター・設定・事件・セリフ） */
export const kindLabel = (entry: Pick<Character, "kind">) =>
  entryKinds[entry.kind].label

/**
 * 文中での呼び方。キャラクターは名前のまま、設定・事件と原文どおりのセリフは
 * 「設定「ラピュタ」」の形にする。要旨で示すセリフは、原文の引用と
 * 誤解されないよう引用符を付けない。
 */
export const entrySubject = (
  entry: Pick<Character, "kind" | "name" | "verbatim">
) =>
  entry.kind === "character" || (entry.kind === "line" && !entry.verbatim)
    ? entry.name
    : `${kindLabel(entry)}「${entry.name}」`

/**
 * 一覧に含まれる種類を「キャラクター・設定」のようにまとめた表示名。
 * 空の一覧では「キャラクター」を返すため、件数が0になりうる見出し・title では
 * 呼び出し側で0件の場合を分けること（例: lib/seo.ts の workPageHeading）。
 */
export const kindsLabel = (entries: Pick<Character, "kind">[]) => {
  const kinds = (Object.keys(entryKinds) as EntryKind[]).filter((k) =>
    entries.some((e) => e.kind === k)
  )
  return (kinds.length > 0 ? kinds : (["character"] as EntryKind[]))
    .map((k) => entryKinds[k].label)
    .join("・")
}

/** 種類ごとにまとめる（キャラクター → 設定 → 事件 → セリフ の順。空の種類は除く） */
export const groupByKind = <T extends Pick<Character, "kind">>(entries: T[]) =>
  (Object.keys(entryKinds) as EntryKind[])
    .map((kind) => ({
      kind,
      ...entryKinds[kind],
      entries: entries.filter((e) => e.kind === kind),
    }))
    .filter((g) => g.entries.length > 0)

/** 元ネタとの関係の表示名（未指定なら undefined） */
export const relationLabel = (entry: Pick<Character, "relation">) =>
  entry.relation ? originRelations[entry.relation.type] : undefined

/**
 * 使われている設定。motifs の aspect を重複なく、モチーフの順に並べた表示名
 * （例: ["名前", "能力", "エピソード"]）
 */
export const usedAspects = (entry: Pick<Character, "motifs">) => [
  ...new Set(entry.motifs.map((m) => motifAspects[m.aspect])),
]
