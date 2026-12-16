import { ReactNode } from "react"
import type { Image } from "@/lib/content/schema"
import { css, Style } from "@/lib/styles/css"
import { bp, color, font, radius, shadow } from "@/lib/styles/theme"
import { Eyecatch } from "./Eyecatch"
import { Link } from "./Link"
import { Mascot, MascotName } from "./Mascot"

export const PageHeader = ({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow?: string
  title: string
  description?: ReactNode
  children?: ReactNode
}) => (
  <header
    className="t-page-header"
    data-title={`${(eyebrow?.match(/^[A-Za-z][A-Za-z ]*/)?.[0] ?? "Tanetomo").trim().replace(/\s+/g, "_")}.txt`}
  >
    {eyebrow && <p className="t-page-header__eyebrow">{eyebrow}</p>}
    <h1 className="t-page-header__title">{title}</h1>
    {description && <div className="t-page-header__desc">{description}</div>}
    {children}
  </header>
)

export const Section = ({
  title,
  en,
  more,
  children,
  id,
  as: Heading = "h2",
  mascot,
}: {
  title: string
  en?: string
  more?: { href: string; label: string }
  children: ReactNode
  id?: string
  as?: "h2" | "h3"
  /** 見出しの横に添えるマスコットのイラスト */
  mascot?: MascotName
}) => (
  <section
    className="t-section"
    aria-labelledby={id ? `${id}-title` : undefined}
  >
    <div className="t-section__head">
      <div className={mascot ? "t-section__heading" : undefined}>
        {mascot && (
          <Mascot name={mascot} height={76} className="t-section__mascot" />
        )}
        <div>
          {en && (
            <p className="t-section__en" aria-hidden="true">
              {en}
            </p>
          )}
          <Heading
            className={`t-section__title${en ? "" : " t-section__title--solo"}`}
            id={id ? `${id}-title` : undefined}
          >
            {title}
          </Heading>
        </div>
      </div>
      {more && (
        <Link href={more.href} className="t-section__more">
          {more.label}
        </Link>
      )}
    </div>
    {children}
  </section>
)

const chipStyles = css`
  .t-chips {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    list-style: none;
  }
  .t-chip {
    display: inline-flex;
    align-items: baseline;
    gap: 6px;
    padding: 4px 14px;
    border: 2px solid ${color.line};
    background: ${color.paper};
    border-radius: 999px;
    font-size: 0.85rem;
    font-weight: 700;
    color: ${color.ink};
    text-decoration: none;
    line-height: 1.5;
    box-shadow: 2px 2px 0 ${color.glow};
    transition:
      transform 0.15s,
      box-shadow 0.15s,
      background 0.15s;
  }
  a.t-chip:hover {
    color: ${color.ink};
    background: ${color.yellowPale};
    transform: translate(-1px, -1px);
    box-shadow: 3px 3px 0 ${color.glow};
  }
  .t-chip[aria-current] {
    background: ${color.accent};
    color: #fff;
    border-color: ${color.ink};
  }
  .t-chip small {
    color: ${color.muted};
    font-size: 0.72rem;
  }
  .t-chip[aria-current] small {
    color: #fff;
  }
  /* 「ほか N件」など一覧ページへ誘導するチップ */
  .t-chip--more {
    border-style: dashed;
    background: transparent;
    box-shadow: none;
    color: ${color.link};
  }
  /* 件数の少ない項目は折りたたみ、必要なときだけ開く */
  .t-chips-more {
    margin-top: 10px;
  }
  .t-chips-more > summary {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    cursor: pointer;
    font-size: 0.8rem;
    font-weight: 700;
    color: ${color.link};
    list-style: none;
    padding: 2px 0;
  }
  .t-chips-more > summary::-webkit-details-marker {
    display: none;
  }
  .t-chips-more > summary::before {
    content: "▸";
    transition: transform 0.15s;
  }
  .t-chips-more[open] > summary::before {
    transform: rotate(90deg);
  }
  .t-chips-more > summary:hover {
    text-decoration: underline;
  }
  .t-chips-more[open] > summary {
    margin-bottom: 10px;
  }
`

export type Chip = {
  href: string
  label: string
  sub?: string
  current?: boolean
  /** 「ほか N件」など、一覧ページへ誘導するチップ */
  more?: boolean
}

export const ChipList = ({
  items,
  label,
}: {
  items: Chip[]
  label?: string
}) => {
  if (items.length === 0) return null
  return (
    <>
      <Style id="chips">{chipStyles}</Style>
      <ul className="t-chips" aria-label={label}>
        {items.map((item) => (
          <li key={item.href}>
            <Link
              href={item.href}
              className={`t-chip${item.more ? " t-chip--more" : ""}`}
              aria-current={item.current ? "page" : undefined}
            >
              {item.label}
              {item.sub && <small>{item.sub}</small>}
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}

/**
 * 項目の多いチップ一覧。先頭の visible 件だけを表示し、残りは「すべて表示」で開く。
 * 選択中（current）の項目は常に表示側に出す。
 */
export const CollapsibleChipList = ({
  items,
  visible,
  label,
  moreLabel = "すべて表示",
  sortHidden,
}: {
  items: Chip[]
  visible: number
  label?: string
  moreLabel?: string
  /** 折りたたむ側の並び替え（五十音順にするなど） */
  sortHidden?: (a: Chip, b: Chip) => number
}) => {
  const shown = items.filter((item, i) => i < visible || item.current)
  const hidden = items.filter((item) => !shown.includes(item))
  if (sortHidden) hidden.sort(sortHidden)
  return (
    <>
      <ChipList items={shown} label={label} />
      {hidden.length > 0 && (
        <details className="t-chips-more">
          <summary>
            {moreLabel}（ほか{hidden.length}件）
          </summary>
          <ChipList items={hidden} label={label && `${label}（続き）`} />
        </details>
      )}
    </>
  )
}

const tileStyles = css`
  .t-tiles {
    display: grid;
    gap: 16px;
    list-style: none;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 240px), 1fr));
  }
  .t-tile {
    position: relative;
    background: ${color.paper};
    border: 2.5px solid ${color.line};
    border-radius: ${radius.md};
    box-shadow: ${shadow.sm};
    padding: 18px 18px 16px;
    height: 100%;
    display: flex;
    flex-direction: column;
    gap: 6px;
    overflow: hidden;
    transition:
      transform 0.15s,
      box-shadow 0.15s;
  }
  .t-tile::before {
    content: "";
    position: absolute;
    left: 0;
    right: 0;
    top: 0;
    height: 6px;
    background: var(--t-tile-accent, ${color.accent});
  }
  .t-tiles > li:nth-child(4n + 2) {
    --t-tile-accent: ${color.yellow};
    --t-tile-pale: ${color.yellowPale};
  }
  .t-tiles > li:nth-child(4n + 3) {
    --t-tile-accent: ${color.mint};
    --t-tile-pale: ${color.mintPale};
  }
  .t-tiles > li:nth-child(4n + 4) {
    --t-tile-accent: ${color.violet};
    --t-tile-pale: ${color.violetPale};
  }
  .t-tile:hover {
    transform: translate(-2px, -2px);
    box-shadow: ${shadow.md};
    background: var(--t-tile-pale, ${color.accentPale});
  }
  .t-tile__eyebrow {
    font-family: ${font.display};
    font-weight: 800;
    font-size: 0.72rem;
    letter-spacing: 0.08em;
    color: ${color.accentDeep};
    margin-top: 2px;
  }
  .t-tile__title {
    font-family: ${font.display};
    font-size: 1.1rem;
    color: ${color.ink};
    font-weight: 700;
  }
  .t-tile__title a {
    color: inherit;
    text-decoration: none;
  }
  .t-tile__title a::after {
    content: "";
    position: absolute;
    inset: 0;
  }

  .t-tile__desc {
    font-size: 0.85rem;
    color: ${color.muted};
    line-height: 1.7;
  }
  .t-tile__meta {
    font-size: 0.72rem;
    font-weight: 700;
    color: ${color.ink};
    margin-top: auto;
    padding-top: 8px;
    align-self: flex-start;
  }
  /* 画像つきタイル：上部に画像を全幅で敷き、説明文は短く切る */
  .t-tile__visual {
    margin: -18px -18px 8px;
  }
  .t-tile__visual .t-eyecatch {
    border: 0;
    border-bottom: 2.5px solid ${color.line};
    border-radius: 0;
  }
  .t-tile__visual img {
    object-position: center 25%;
    transition: transform 0.3s;
  }
  .t-tile:hover .t-tile__visual img {
    transform: scale(1.05);
  }
  .t-tile--visual .t-tile__desc {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 3;
    overflow: hidden;
  }
  /* 項目の多い一覧向けの詰めたタイル（スマートフォンでは2列） */
  .t-tiles--compact {
    gap: 12px;
    grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  }
  @media ${bp.md} {
    .t-tiles--compact {
      grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
    }
  }
  .t-tiles--compact .t-tile {
    padding: 12px 12px 10px;
    gap: 4px;
  }
  .t-tiles--compact .t-tile__visual {
    margin: -12px -12px 6px;
  }
  .t-tiles--compact .t-tile__title {
    font-size: 0.95rem;
    line-height: 1.45;
  }
  .t-tiles--compact .t-tile__eyebrow {
    font-size: 0.68rem;
    letter-spacing: 0.04em;
  }
  .t-tiles--compact .t-tile__desc {
    font-size: 0.78rem;
    line-height: 1.6;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
  }
  .t-tiles--compact .t-tile__meta {
    font-size: 0.68rem;
    padding-top: 4px;
  }
  @media (max-width: 599px) {
    .t-tiles--compact .t-tile__desc--long {
      display: none;
    }
  }
  .t-tile--soon {
    opacity: 0.7;
    border-style: dashed;
    box-shadow: none;
  }
  .t-tile--soon:hover {
    transform: none;
    box-shadow: none;
  }
`

export type Tile = {
  href?: string
  title: string
  eyebrow?: string
  description?: string
  meta?: string
  /** タイル上部に出す画像。image がなければ word をタイポグラフィで表示する */
  visual?: { image?: Image; word: string; eyebrow?: string }
}

/** 人物・神話・テーマ・作品などのタイル一覧 */
export const TileList = ({
  items,
  compact = false,
}: {
  items: Tile[]
  /** 項目の多い一覧向けに詰めて表示する（説明文は2行まで。長い説明文はスマートフォンで省略） */
  compact?: boolean
}) => (
  <>
    <Style id="tiles">{tileStyles}</Style>
    <ul className={`t-tiles${compact ? " t-tiles--compact" : ""}`}>
      {items.map((item) => (
        <li key={item.href ?? item.title}>
          <div
            className={`t-tile${item.href ? "" : " t-tile--soon"}${item.visual ? " t-tile--visual" : ""}`}
          >
            {item.visual && (
              <div className="t-tile__visual">
                <Eyecatch {...item.visual} />
              </div>
            )}
            {item.eyebrow && (
              <span className="t-tile__eyebrow">{item.eyebrow}</span>
            )}
            <h3 className="t-tile__title">
              {item.href ? (
                <Link href={item.href}>{item.title}</Link>
              ) : (
                item.title
              )}
            </h3>
            {item.description && (
              <p
                className={`t-tile__desc${compact && item.description.length > 40 ? " t-tile__desc--long" : ""}`}
              >
                {item.description}
              </p>
            )}
            {item.meta && <p className="t-tile__meta">{item.meta}</p>}
          </div>
        </li>
      ))}
    </ul>
  </>
)
