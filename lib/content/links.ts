import type { Block } from "./schema"
import { headingAnchors, parseInline } from "./text"

/**
 * 本文テキスト中の内部リンク（[テキスト](/path/)）の抽出と、
 * リンク先がサイト内に実在するかの判定。
 */

export type InternalLink = { text: string; href: string; at: string }

/** インライン記法を含むテキストから内部リンク（/ で始まるもの）を取り出す */
export const linksInText = (text: string, at: string): InternalLink[] =>
  parseInline(text).flatMap((node) =>
    node.type === "link" && node.href.startsWith("/")
      ? [{ text: node.value, href: node.href, at }]
      : []
  )

/** 本文ブロックの全テキストから内部リンクを取り出す */
export const linksInBlocks = (
  blocks: Block[],
  prefix = "body"
): InternalLink[] =>
  blocks.flatMap((block, i) => {
    const at = `${prefix}[${i}]`
    switch (block.type) {
      case "heading":
      case "paragraph":
      case "quote":
        return linksInText(block.text, at)
      case "note":
        return [
          ...linksInText(block.title ?? "", at),
          ...linksInText(block.text, at),
        ]
      case "list":
        return block.items.flatMap((item) => linksInText(item, at))
      case "image":
        return linksInText(block.caption ?? "", at)
      case "weaponCharacters":
        return []
      case "table":
        return [
          block.caption ?? "",
          ...block.head,
          ...block.rows.flat(),
        ].flatMap((cell) => linksInText(cell, at))
    }
  })

/** 見出しのアンカー一覧（ページ内リンク #anchor の確認用） */
export const anchorsOf = (blocks: Block[]): Set<string> =>
  new Set(headingAnchors(blocks).values())

export type RouteTable = {
  /** 実在するパス（末尾スラッシュ付き） */
  paths: Set<string>
  /** 実在するが下書きなどで公開されないパス（リンクするとリンク切れになる） */
  unpublished: Set<string>
  /** パスごとのページ内アンカー（記事のみ） */
  anchors: Map<string, Set<string>>
}

/** 固定ページ（app/ 以下の静的ルート） */
export const STATIC_PATHS = [
  "/",
  "/articles/",
  "/figures/",
  "/characters/",
  "/works/",
  "/topics/",
  "/mythologies/",
  "/sources/",
  "/origins/",
  "/search/",
  "/about/",
  "/about/editorial-policy/",
  "/about/references/",
]

export type LinkProblem =
  | { kind: "not-found" }
  | { kind: "unpublished" }
  | { kind: "no-trailing-slash" }
  | { kind: "anchor-not-found"; anchor: string }

/** 内部リンクのリンク先を確認する。問題がなければ null */
export const checkInternalLink = (
  href: string,
  routes: RouteTable
): LinkProblem | null => {
  const [pathPart, anchor] = href.split("#", 2)
  const path = pathPart.split("?")[0]
  if (path === "") return null // 同一ページ内のアンカーのみ
  const normalized = path.endsWith("/") ? path : `${path}/`
  let decoded = normalized
  try {
    decoded = decodeURI(normalized)
  } catch {
    // 不正なエンコードはそのまま扱う
  }
  const exists = (p: string) => routes.paths.has(p)
  const isDynamicListing =
    /^\/articles\/page\/\d+\/$/.test(decoded) ||
    /^\/articles\/tag\/[^/]+\/$/.test(decoded)
  if (routes.unpublished.has(decoded)) return { kind: "unpublished" }
  if (!exists(decoded) && !isDynamicListing) return { kind: "not-found" }
  if (!path.endsWith("/")) return { kind: "no-trailing-slash" }
  if (anchor) {
    const anchors = routes.anchors.get(decoded)
    if (anchors && !anchors.has(anchor))
      return { kind: "anchor-not-found", anchor }
  }
  return null
}
