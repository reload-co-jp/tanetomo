/**
 * ビルド出力（out/）の index.html を読み、ページごとの SEO 情報を集める。
 * audit-site.ts と seo-demand.ts が共通で使う。
 */
import fs from "node:fs"
import path from "node:path"

export const OUT = path.join(process.cwd(), "out")
export const SITE = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://tanetomo.reload.co.jp"
).replace(/\/$/, "")

/** ページ種別（URL の先頭から判定） */
export const pageType = (url: string): string => {
  if (url === "/") return "home"
  if (/^\/articles\/(page\/\d+\/)?$/.test(url)) return "article-list"
  if (url.startsWith("/articles/category/")) return "category"
  if (url.startsWith("/articles/tag/")) return "tag"
  if (url.startsWith("/articles/")) return "article"
  if (url === "/characters/") return "character-list"
  if (url.startsWith("/characters/")) return "character"
  if (url === "/works/") return "work-list"
  if (url.startsWith("/works/")) return "work"
  if (url === "/figures/") return "figure-list"
  if (url.startsWith("/figures/")) return "figure"
  if (url === "/sources/") return "mythology-list"
  if (/^\/sources\/[^/]+\/works\/$/.test(url)) return "mythology-works"
  if (url.startsWith("/sources/")) return "mythology"
  if (url.startsWith("/mythologies/")) return "legacy-redirect"
  if (/^\/origins\/[^/]+\/$/.test(url)) return "media-works"
  if (url === "/topics/") return "topic-list"
  if (url.startsWith("/topics/")) return "topic"
  return "other"
}

const decode = (s: string) =>
  s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&nbsp;/g, " ")

export const stripTags = (html: string) =>
  decode(
    html
      .replace(/<script[\s\S]*?<\/script>/g, " ")
      .replace(/<style[\s\S]*?<\/style>/g, " ")
      .replace(/<[^>]+>/g, " ")
  )
    .replace(/\s+/g, " ")
    .trim()

/** HTML 中の本文領域（<main>）。広告・パンくず以外のヘッダー・フッターを除く */
const mainOf = (html: string) => {
  const m = html.match(/<main[\s\S]*?<\/main>/)
  return m ? m[0] : html
}

export const normalizePath = (href: string): string | null => {
  let p = href
  if (p.startsWith(SITE)) p = p.slice(SITE.length)
  if (!p.startsWith("/") || p.startsWith("//")) return null
  p = p.split("#")[0].split("?")[0]
  if (p.startsWith("/_next/") || p.startsWith("/images/")) return null
  if (/\.(xml|json|txt|png|jpg|webp|ico)$/.test(p)) return null
  // 静的出力のディレクトリ名に合わせ、区切り以外の % エンコードを戻す
  // （タグ名の「/」は %2F のままディレクトリ名になる）
  p = p
    .split("/")
    .map((seg) => {
      try {
        return decodeURIComponent(seg).replace(/\//g, "%2F")
      } catch {
        return seg
      }
    })
    .join("/")
  return p.endsWith("/") ? p : `${p}/`
}

export type Page = {
  url: string
  type: string
  title: string
  description: string
  h1: string[]
  canonical: string
  noindex: boolean
  jsonLdTypes: string[]
  textLength: number
  outLinks: string[]
  inLinks: number
  inSitemap: boolean
  /** 本文（<main>、パンくずを除く）のテキスト */
  text: string
}

const walk = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) return e.name.startsWith("_") ? [] : walk(p)
    return e.name === "index.html" ? [p] : []
  })

/** out/ がなければ null */
export const readBuiltPages = (): Page[] | null => {
  if (!fs.existsSync(OUT)) return null
  const sitemapXml = fs.readFileSync(path.join(OUT, "sitemap.xml"), "utf8")
  const sitemapUrls = new Set(
    [...sitemapXml.matchAll(/<loc>([^<]+)<\/loc>/g)]
      .map((m) => normalizePath(m[1]))
      .filter((p): p is string => p !== null)
  )

  const pages: Page[] = walk(OUT).map((file) => {
    const rel = path.relative(OUT, path.dirname(file)).split(path.sep).join("/")
    const url = rel === "" ? "/" : `/${rel}/`
    const html = fs.readFileSync(file, "utf8")
    const main = mainOf(html)
    const title = decode(html.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? "")
    const description = decode(
      html.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? ""
    )
    const canonical =
      html.match(/<link rel="canonical" href="([^"]*)"/)?.[1] ?? ""
    const noindex = /<meta name="robots" content="[^"]*noindex/.test(html)
    const h1 = [...html.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/g)].map((m) =>
      stripTags(m[1])
    )
    const jsonLdTypes = [
      ...html.matchAll(
        /<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g
      ),
    ].flatMap((m) => {
      try {
        const data = JSON.parse(m[1])
        return (Array.isArray(data) ? data : [data]).map((d) =>
          String(d["@type"])
        )
      } catch {
        return ["(invalid)"]
      }
    })
    // パンくず（nav）は本文リンクに数えない
    const body = main.replace(/<nav[\s\S]*?<\/nav>/g, " ")
    const outLinks = [
      ...new Set(
        [...body.matchAll(/<a [^>]*href="([^"]+)"/g)]
          .map((m) => normalizePath(decode(m[1])))
          .filter((p): p is string => p !== null && p !== url)
      ),
    ]
    return {
      url,
      type: pageType(url),
      title,
      description,
      h1,
      canonical,
      noindex,
      jsonLdTypes,
      text: stripTags(body),
      textLength: stripTags(body).length,
      outLinks,
      inLinks: 0,
      inSitemap: sitemapUrls.has(url),
    }
  })

  const byUrl = new Map(pages.map((p) => [p.url, p]))
  // 一覧ページ（記事一覧のページ送り・タグ・カテゴリー・各一覧）からのリンクは
  // 「本文中の文脈リンク」ではないため、被リンクには数えない
  const LISTING = new Set([
    "home",
    "article-list",
    "category",
    "tag",
    "character-list",
    "work-list",
    "figure-list",
    "mythology-list",
    "topic-list",
    "other",
  ])
  for (const p of pages) {
    if (LISTING.has(p.type)) continue
    for (const href of p.outLinks) {
      const target = byUrl.get(href)
      if (target) target.inLinks++
    }
  }
  return pages
}
