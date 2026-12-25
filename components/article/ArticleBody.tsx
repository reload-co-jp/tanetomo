import { Fragment } from "react"
import { AdSlot } from "@/components/common/AdSlot"
import { ImageFigure } from "@/components/common/ImageFigure"
import {
  ClassificationLabel,
  classificationInfo,
} from "@/components/common/ClassificationLabel"
import type { Block, Claim, Image, Source } from "@/lib/content/schema"
import { headingAnchors } from "@/lib/content/text"
import { site } from "@/lib/site"
import { css, Style } from "@/lib/styles/css"
import {
  bp,
  classificationColor,
  color,
  font,
  layout,
} from "@/lib/styles/theme"
import { ClaimMarks } from "./ClaimMarks"
import { WeaponTable } from "@/components/article/WeaponTable"
import { Inline } from "./Inline"

const styles = css`
  .t-body {
    max-width: ${layout.measure};
    font-size: 1rem;
    line-height: 2;
  }
  @media ${bp.md} {
    .t-body {
      font-size: 1.04rem;
    }
  }
  .t-body > * + * {
    margin-top: 1.4em;
  }
  .t-body h2 {
    font-size: 1.4rem;
    margin-top: 2.6em;
    padding: 0.2em 0 0.5em;
    border-bottom: 1px solid ${color.border};
    position: relative;
  }
  .t-body h2::after {
    content: "";
    position: absolute;
    left: 0;
    bottom: -1px;
    width: 3em;
    height: 2px;
    background: ${color.accent};
  }
  .t-body h3 {
    font-size: 1.15rem;
    margin-top: 2em;
    padding-left: 0.8em;
    border-left: 3px solid ${color.accent};
  }
  .t-body h4 {
    font-size: 1.02rem;
    margin-top: 1.6em;
  }
  .t-body h2 + *,
  .t-body h3 + *,
  .t-body h4 + * {
    margin-top: 1em;
  }
  .t-body ul,
  .t-body ol {
    padding-left: 1.6em;
  }
  .t-body li + li {
    margin-top: 0.4em;
  }
  .t-body li::marker {
    color: ${color.accent};
  }
  .t-body strong {
    font-weight: 700;
    background: linear-gradient(transparent 65%, ${color.accentPale} 65%);
  }
  .t-claim-marks {
    display: inline-flex;
    flex-wrap: wrap;
    gap: 4px;
    margin-left: 6px;
    vertical-align: baseline;
  }
  .t-claim-mark {
    display: inline-flex;
    align-items: flex-start;
  }
  .t-claim-num {
    font-size: 0.65rem;
    line-height: 1;
    margin-left: 1px;
  }
  .t-claim-num a {
    text-decoration: none;
    color: ${color.muted};
  }
  .t-quote {
    margin-left: 0;
    margin-right: 0;
    padding: 1.2em 1.4em;
    background: ${color.paper};
    border-left: 3px solid ${color.line};
    font-family: ${font.display};
  }
  .t-quote p {
    font-size: 1.02em;
  }
  .t-quote footer {
    margin-top: 0.6em;
    font-family: ${font.sans};
    font-size: 0.8rem;
    color: ${color.muted};
  }
  .t-note {
    border: 2.5px solid ${color.line};
    background: ${color.paper};
    padding: 1.1em 1.3em;
    border-radius: 14px;
    box-shadow: 4px 4px 0 ${color.glow};
  }
  .t-note__head {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 6px;
    margin-bottom: 0.5em;
    font-family: ${font.display};
    font-weight: 600;
    color: ${color.ink};
  }
  .t-table {
    margin-left: 0;
    margin-right: 0;
  }
  .t-table__scroll {
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
    border: 1px solid ${color.border};
    border-radius: 8px;
  }
  .t-table table {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.9rem;
    line-height: 1.7;
  }
  .t-table__caption {
    font-family: ${font.display};
    font-weight: 600;
    padding: 0 0 0.5em;
    color: ${color.ink};
  }
  .t-table th,
  .t-table td {
    padding: 0.6em 0.8em;
    border-bottom: 1px solid ${color.border};
    text-align: left;
    vertical-align: top;
  }
  .t-table thead th {
    background: ${color.paper};
    font-size: 0.8rem;
    color: ${color.muted};
    white-space: nowrap;
  }
  .t-table tbody tr:last-child th,
  .t-table tbody tr:last-child td {
    border-bottom: none;
  }
  .t-table tbody th {
    font-weight: 600;
    min-width: 6em;
  }
  /* 列の多い表は、スマートフォンでセルが縦長につぶれないよう横スクロールさせる */
  .t-table--wide tbody td {
    min-width: 8.5em;
  }
  @media ${bp.md} {
    .t-table--wide tbody td {
      min-width: 0;
    }
  }
  ${Object.entries(classificationColor)
    .map(([k, c]) => `.t-note--${k}{border-left:8px solid ${c.fg};}`)
    .join("")}
`

/** 記事内広告を挟む h2 の間隔。冒頭を避け、2番目・4番目・6番目…と偶数番目の大見出しの直前に入れる */
const IN_ARTICLE_AD_EVERY_H2 = 2

/** 記事内広告を直前に挟むブロックの index 集合 */
const inArticleAdPositions = (blocks: Block[]) => {
  const positions = new Set<number>()
  let h2Count = 0
  blocks.forEach((block, i) => {
    if (block.type === "heading" && block.level === 2) {
      h2Count += 1
      if (h2Count % IN_ARTICLE_AD_EVERY_H2 === 0) positions.add(i)
    }
  })
  return positions
}

export const ArticleBody = ({
  blocks,
  claims,
  sources,
  images,
}: {
  blocks: Block[]
  claims: Claim[]
  sources: Source[]
  images: Image[]
}) => {
  const anchors = headingAnchors(blocks)
  const adPositions = inArticleAdPositions(blocks)
  const renderBlock = (block: Block, i: number) => {
    switch (block.type) {
      case "heading": {
        const H = (["h2", "h3", "h4"] as const)[block.level - 2]
        return (
          <H key={i} id={anchors.get(i)}>
            <Inline text={block.text} />
          </H>
        )
      }
      case "paragraph":
        return (
          <p key={i}>
            <Inline text={block.text} />
            <ClaimMarks claimIds={block.claimIds} claims={claims} />
          </p>
        )
      case "list": {
        const L = block.ordered ? "ol" : "ul"
        return (
          <div key={i}>
            <L>
              {block.items.map((item, j) => (
                <li key={j}>
                  <Inline text={item} />
                </li>
              ))}
            </L>
            {block.claimIds.length > 0 && (
              <p className="t-meta">
                根拠：
                <ClaimMarks claimIds={block.claimIds} claims={claims} />
              </p>
            )}
          </div>
        )
      }
      case "quote": {
        const source = sources.find((s) => s.id === block.sourceId)
        return (
          <blockquote key={i} className="t-quote">
            <p>
              <Inline text={block.text} />
            </p>
            <footer>
              ——
              {source ? `${source.author}『${source.title}』` : block.sourceId}
              {block.location && ` ${block.location}`}
              {block.translationNote && `（${block.translationNote}）`}
              <ClaimMarks claimIds={block.claimIds} claims={claims} />
            </footer>
          </blockquote>
        )
      }
      case "note":
        return (
          <aside
            key={i}
            className={`t-note t-note--${block.classification}`}
            aria-label={
              block.title ?? classificationInfo[block.classification].ja
            }
          >
            <p className="t-note__head">
              <ClassificationLabel classification={block.classification} />
              {block.title ?? classificationInfo[block.classification].ja}
            </p>
            <p>
              <Inline text={block.text} />
              <ClaimMarks claimIds={block.claimIds} claims={claims} />
            </p>
          </aside>
        )
      case "image": {
        const image = images.find((img) => img.id === block.imageId)
        if (!image) return null
        return <ImageFigure key={i} image={image} caption={block.caption} />
      }
      case "weaponCharacters":
        return <WeaponTable key={i} />
      case "table":
        return (
          <figure
            key={i}
            className={`t-table${block.head.length >= 4 ? " t-table--wide" : ""}`}
          >
            {block.caption && (
              <figcaption className="t-table__caption">
                <Inline text={block.caption} />
              </figcaption>
            )}
            <div
              className="t-table__scroll"
              role="region"
              aria-label={block.caption ?? "表"}
            >
              <table>
                <thead>
                  <tr>
                    {block.head.map((cell, j) => (
                      <th key={j} scope="col">
                        <Inline text={cell} />
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {block.rows.map((row, r) => (
                    <tr key={r}>
                      {row.map((cell, j) =>
                        j === 0 ? (
                          <th key={j} scope="row">
                            <Inline text={cell} />
                          </th>
                        ) : (
                          <td key={j}>
                            <Inline text={cell} />
                          </td>
                        )
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {block.claimIds.length > 0 && (
              <p className="t-meta">
                根拠：
                <ClaimMarks claimIds={block.claimIds} claims={claims} />
              </p>
            )}
          </figure>
        )
    }
  }
  return (
    <div className="t-body">
      <Style id="body">{styles}</Style>
      {blocks.map((block, i) => (
        <Fragment key={i}>
          {adPositions.has(i) && (
            <AdSlot slot={site.adSlots.inArticle} variant="in-article" />
          )}
          {renderBlock(block, i)}
        </Fragment>
      ))}
    </div>
  )
}
