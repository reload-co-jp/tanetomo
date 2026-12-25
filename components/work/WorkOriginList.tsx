import { Link } from "@/components/common/Link"
import {
  originRelations,
  workTypes,
  type Character,
  type Figure,
  type Work,
} from "@/lib/content/schema"
import { paths } from "@/lib/site"
import { css, Style } from "@/lib/styles/css"
import { color, font } from "@/lib/styles/theme"
import { mediaOf } from "@/lib/workGenre"

const styles = css`
  .t-mw {
    list-style: none;
    border-top: 1px solid ${color.border};
  }
  .t-mw__item {
    padding: 18px 0;
    border-bottom: 1px solid ${color.border};
  }
  .t-mw__title {
    font-family: ${font.display};
    font-size: 1.15rem;
    font-weight: 600;
  }
  .t-mw__meta {
    margin-top: 2px;
    font-size: 0.8rem;
    color: ${color.muted};
  }
  .t-mw__chars {
    list-style: none;
    display: grid;
    gap: 6px;
    margin-top: 10px;
    font-size: 0.92rem;
  }
  .t-mw__chars a {
    font-weight: 600;
  }
  .t-mw__origin {
    color: ${color.muted};
    font-size: 0.85rem;
  }
`

/** 作品ごとに、キャラクターと元ネタの人物を並べた一覧（figures に含まれる元ネタだけを示す） */
export const WorkOriginList = ({
  entries,
  figures,
}: {
  entries: { work: Work; characters: Character[] }[]
  figures: Figure[]
}) => {
  const figureById = new Map(figures.map((f) => [f.id, f]))
  return (
    <>
      <Style id="work-origins">{styles}</Style>
      <ul className="t-mw">
        {entries.map(({ work, characters }) => (
          <li key={work.id} className="t-mw__item">
            <h3 className="t-mw__title">
              <Link href={paths.work(work.slug)}>『{work.title}』</Link>
            </h3>
            <p className="t-mw__meta">
              {[
                work.author,
                work.period,
                mediaOf(work)
                  .map((t) => workTypes[t])
                  .join("・"),
              ]
                .filter(Boolean)
                .join(" ／ ")}
            </p>
            <ul className="t-mw__chars">
              {characters.map((c) => {
                const origins = [
                  ...new Set(
                    c.motifs.flatMap(
                      (m) => figureById.get(m.figureId ?? "")?.name ?? []
                    )
                  ),
                ]
                // 別の原典の人物も元ネタにしている場合、関係の区分がどの人物を指すか
                // わからなくなるため表示しない
                const allListed = c.motifs.every(
                  (m) => !m.figureId || figureById.has(m.figureId)
                )
                return (
                  <li key={c.id}>
                    <Link href={paths.character(c.slug)}>{c.name}</Link>{" "}
                    <span className="t-mw__origin">
                      元ネタ：{origins.join("・")}
                      {allListed &&
                        c.relation &&
                        `（${originRelations[c.relation.type]}）`}
                    </span>
                  </li>
                )
              })}
            </ul>
          </li>
        ))}
      </ul>
    </>
  )
}
