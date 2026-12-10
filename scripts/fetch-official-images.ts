/**
 * 公式画像の取得スクリプト
 *   pnpm images:official            未取得の画像だけ取得する
 *   pnpm images:official --force    取得済みの画像も取り直す
 *   pnpm images:official <slug>...  指定した作品・キャラクターだけ取得する
 *
 * 作品・キャラクターの `officialImage`（公式ページの URL）から画像を取得し、
 * webp に変換して public/images/official/ に保存する。あわせて
 * content/images/ に引用画像（quotation: true）のメタデータを書き、
 * 作品は imageIds の先頭、キャラクターは imageId に登録する。
 *
 * imageUrl を省略した場合は公式ページの og:image（なければ twitter:image）を使う。
 * 取得には curl、変換には ImageMagick（convert / identify）を使う。
 */
import { execFileSync } from "node:child_process"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { CONTENT_DIR, readContent } from "../lib/content/load"
import type { Character, OfficialImage, Work } from "../lib/content/schema"

const PUBLIC_DIR = path.join(process.cwd(), "public")
const USER_AGENT =
  "Mozilla/5.0 (compatible; TanetomoImageFetcher/1.0; +https://tanetomo.reload.co.jp/)"
const MAX_SIZE = 1000
const LICENSE = "引用（著作権法第32条）"

const args = process.argv.slice(2)
const force = args.includes("--force")
const only = args.filter((a) => !a.startsWith("--"))

type Target = {
  kind: "work" | "character"
  slug: string
  file: string
  official: OfficialImage
  imageId: string
  src: string
  alt: string
  source: string
  copyright: string
  /** 取得済みか（メタデータに登録済み） */
  registered: boolean
}

const curl = (url: string, out?: string): Buffer =>
  execFileSync(
    "curl",
    [
      "--silent",
      "--show-error",
      "--fail",
      "--location",
      "--max-time",
      "30",
      "--user-agent",
      USER_AGENT,
      ...(out ? ["--output", out] : []),
      url,
    ],
    { maxBuffer: 20 * 1024 * 1024 }
  )

const decodeEntities = (s: string) =>
  s
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")

/** HTML の <meta property="og:image" content="..."> などを取り出す */
const findMetaImage = (html: string): string | undefined => {
  for (const name of ["og:image", "og:image:url", "twitter:image"]) {
    for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
      const key = tag.match(/\b(?:property|name)\s*=\s*["']([^"']+)["']/i)
      if (key?.[1].toLowerCase() !== name) continue
      const content = tag.match(/\bcontent\s*=\s*["']([^"']+)["']/i)
      if (content?.[1].trim()) return decodeEntities(content[1].trim())
    }
  }
  return undefined
}

const resolveImageUrl = (official: OfficialImage): string => {
  if (official.imageUrl) return official.imageUrl
  const html = curl(official.pageUrl).toString("utf8")
  const found = findMetaImage(html)
  if (!found) throw new Error(`og:image が見つかりません: ${official.pageUrl}`)
  return new URL(found, official.pageUrl).toString()
}

const download = (target: Target) => {
  const imageUrl = resolveImageUrl(target.official)
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "tanetomo-official-"))
  try {
    const raw = path.join(tmp, "raw")
    curl(imageUrl, raw)
    const out = path.join(PUBLIC_DIR, target.src)
    fs.mkdirSync(path.dirname(out), { recursive: true })
    // 先頭フレームだけを、長辺 MAX_SIZE 以内に縮小して webp にする
    execFileSync("convert", [
      `${raw}[0]`,
      "-auto-orient",
      "-strip",
      // キャラクター画像は立ち絵の周りの余白（透過・単色）を切り詰める
      ...(target.kind === "character"
        ? ["-fuzz", "2%", "-trim", "+repage"]
        : []),
      "-resize",
      `${MAX_SIZE}x${MAX_SIZE}>`,
      "-quality",
      "82",
      out,
    ])
    const [width, height] = execFileSync("identify", ["-format", "%w %h", out])
      .toString()
      .trim()
      .split(" ")
      .map(Number)
    return { imageUrl, width, height }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true })
  }
}

const writeJson = (file: string, value: unknown) => {
  fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`)
  try {
    execFileSync("pnpm", ["exec", "prettier", "--write", file], {
      stdio: "ignore",
    })
  } catch {
    // 整形できなくても内容は正しいので続ける
  }
}

/** 作品・キャラクターの JSON に画像 ID を登録する（1ファイル1件・配列の両方に対応） */
const register = (target: Target) => {
  const file = path.join(CONTENT_DIR, target.file)
  const json = JSON.parse(fs.readFileSync(file, "utf8"))
  const entries: Record<string, unknown>[] = Array.isArray(json) ? json : [json]
  const entry = entries.find((e) => e.slug === target.slug)
  if (!entry) throw new Error(`${target.file} に ${target.slug} がありません`)
  if (target.kind === "work") {
    const ids = ((entry.imageIds as string[] | undefined) ?? []).filter(
      (id) => id !== target.imageId
    )
    entry.imageIds = [target.imageId, ...ids]
  } else {
    entry.imageId = target.imageId
  }
  writeJson(file, json)
}

const { data, issues } = readContent()
const schemaErrors = issues.filter((i) => i.level === "error")
if (schemaErrors.length > 0) {
  for (const e of schemaErrors) console.error(`  ${e.file}: ${e.message}`)
  console.error(
    "コンテンツにエラーがあります。pnpm validate で確認してください"
  )
  process.exit(1)
}
const imageIds = new Set(data.images.map((i) => i.id))
const worksById = new Map(data.works.map((w) => [w.id, w]))

const workTarget = (work: Work & { __file?: string }): Target => {
  const imageId = `official-work-${work.slug}`
  return {
    kind: "work",
    slug: work.slug,
    file: work.__file ?? "",
    official: work.officialImage!,
    imageId,
    src: `/images/official/works/${work.slug}.webp`,
    alt: `『${work.title}』公式サイトのキービジュアル`,
    source: work.officialImage!.label ?? `『${work.title}』公式サイト`,
    copyright: work.officialImage!.copyright ?? `©${work.author}`,
    registered: imageIds.has(imageId) && work.imageIds.includes(imageId),
  }
}

const characterTarget = (
  character: Character & { __file?: string }
): Target => {
  const work = worksById.get(character.workId)
  const imageId = `official-character-${character.slug}`
  const title = work ? `『${work.title}』` : ""
  return {
    kind: "character",
    slug: character.slug,
    file: character.__file ?? "",
    official: character.officialImage!,
    imageId,
    src: `/images/official/characters/${character.slug}.webp`,
    alt: `${title}の${character.name}（公式サイトの画像）`,
    source: character.officialImage!.label ?? `${title}公式サイト`,
    copyright:
      character.officialImage!.copyright ??
      (work ? `©${work.author}` : "著作権者"),
    registered: imageIds.has(imageId) && character.imageId === imageId,
  }
}

const targets = [
  ...data.works.filter((w) => w.officialImage).map(workTarget),
  ...data.characters.filter((c) => c.officialImage).map(characterTarget),
].filter((t) => only.length === 0 || only.includes(t.slug))

const pending = targets.filter((t) => force || !t.registered)
console.log(
  `公式画像の取得: 対象 ${targets.length}件（取得 ${pending.length}件・取得済み ${targets.length - pending.length}件）`
)

let failed = 0
for (const target of pending) {
  try {
    const { imageUrl, width, height } = download(target)
    writeJson(path.join(CONTENT_DIR, "images", `${target.imageId}.json`), {
      id: target.imageId,
      src: target.src,
      width,
      height,
      alt: target.alt,
      source: target.source,
      sourceUrl: target.official.pageUrl,
      author: target.copyright.replace(/^[©Ⓒ]\s*/, ""),
      license: LICENSE,
      credit: target.copyright,
      quotation: true,
    })
    register(target)
    console.log(`  ✔ ${target.kind} ${target.slug} ← ${imageUrl}`)
  } catch (e) {
    failed++
    console.error(`  ✖ ${target.kind} ${target.slug}: ${(e as Error).message}`)
  }
}

if (failed > 0) {
  console.error(`\n${failed}件の取得に失敗しました`)
  process.exit(1)
}
