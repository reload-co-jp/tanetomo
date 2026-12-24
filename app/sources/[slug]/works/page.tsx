import { notFound } from "next/navigation"
import { Breadcrumbs } from "@/components/common/Breadcrumbs"
import { Link } from "@/components/common/Link"
import { ChipList, PageHeader, Section } from "@/components/common/PageParts"
import { JsonLd } from "@/components/seo/JsonLd"
import {
  getFiguresForMythology,
  getListedWorksForMythology,
  getMythologiesWithWorkList,
} from "@/lib/content/repository"
import { originRelations, workTypes } from "@/lib/content/schema"
import type { Character, Figure, Mythology, Work } from "@/lib/content/schema"
import {
  buildMetadata,
  itemListJsonLd,
  joinNames,
  mythologyWorksDescription,
  mythologyWorksHeading,
  mythologyWorksTitle,
} from "@/lib/seo"
import { paths } from "@/lib/site"
import { css, Style } from "@/lib/styles/css"
import { color, font } from "@/lib/styles/theme"
import { groupByWorkType, mediaLabels, mediaOf } from "@/lib/workGenre"

type Props = { params: Promise<{ slug: string }> }

export const dynamicParams = false
export const generateStaticParams = () =>
  getMythologiesWithWorkList().map((m) => ({ slug: m.slug }))

const findMythology = (slug: string) =>
  getMythologiesWithWorkList().find((m) => m.slug === slug)

/** 元ネタとして使われている人物と、その人物を元ネタにした作品（作品数の多い順） */
const rankFigures = (
  figures: Figure[],
  entries: { work: Work; characters: Character[] }[]
) =>
  figures
    .map((figure) => ({
      figure,
      works: entries
        .filter(({ characters }) =>
          characters.some((c) => c.motifs.some((m) => m.figureId === figure.id))
        )
        .map(({ work }) => work),
    }))
    .filter((x) => x.works.length > 0)
    .sort((a, b) => b.works.length - a.works.length)

const pageData = (myth: Mythology) => {
  const entries = getListedWorksForMythology(myth)
  const figures = getFiguresForMythology(myth)
  return {
    entries,
    figures,
    ranking: rankFigures(figures, entries),
    media: mediaLabels(entries.map((e) => e.work)),
  }
}

export const generateMetadata = async ({ params }: Props) => {
  const myth = findMythology((await params).slug)
  if (!myth) return {}
  const { entries, ranking, media } = pageData(myth)
  return buildMetadata({
    title: mythologyWorksTitle(myth.name, media, entries.length),
    description: mythologyWorksDescription(
      myth.name,
      entries.map((e) => e.work.title),
      ranking.map((r) => r.figure.name)
    ),
    path: paths.mythologyWorks(myth.slug),
  })
}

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

const Page = async ({ params }: Props) => {
  const myth = findMythology((await params).slug)
  if (!myth) notFound()
  const { entries, figures, ranking, media } = pageData(myth)
  const figureById = new Map(figures.map((f) => [f.id, f]))
  const heading = mythologyWorksHeading(myth.name, media)
  const groups = groupByWorkType(entries, (e) => e.work)
  return (
    <>
      <Style id="mythology-works">{styles}</Style>
      <JsonLd
        data={itemListJsonLd(
          groups.flatMap((g) =>
            g.items.map(({ work }) => ({
              name: work.title,
              href: paths.work(work.slug),
            }))
          )
        )}
      />
      <Breadcrumbs
        items={[
          { name: "原典", href: paths.mythologies() },
          { name: myth.name, href: paths.mythology(myth.slug) },
          {
            name: "元ネタにした作品",
            href: paths.mythologyWorks(myth.slug),
          },
        ]}
      />
      <PageHeader
        eyebrow="Works"
        title={heading}
        description={`${myth.name}をモチーフにした${entries.length}作品と、元ネタになった人物・神々・怪物を紹介します。最も多くの作品で使われているのは${ranking[0].figure.name}で、${joinNames(
          ranking[0].works.map((w) => `『${w.title}』`),
          3
        )}に元ネタとして登場します。タネトモで元ネタを解説している作品を掲載しており、すべての関連作品を網羅した一覧ではありません。`}
      >
        <ChipList
          label="媒体"
          items={groups.map((g) => ({
            href: `#media-${g.type}-title`,
            label: g.label,
            sub: `${g.items.length}`,
          }))}
        />
      </PageHeader>
      {groups.map((g) => (
        <Section
          key={g.type}
          title={`${myth.name}が元ネタの${g.label}`}
          en={g.en}
          id={`media-${g.type}`}
        >
          <ul className="t-mw">
            {g.items.map(({ work, characters }) => (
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
                    return (
                      <li key={c.id}>
                        <Link href={paths.character(c.slug)}>{c.name}</Link>{" "}
                        <span className="t-mw__origin">
                          元ネタ：{origins.join("・")}
                          {c.relation &&
                            `（${originRelations[c.relation.type]}）`}
                        </span>
                      </li>
                    )
                  })}
                </ul>
              </li>
            ))}
          </ul>
        </Section>
      ))}
      <Section
        title={`元ネタになった${myth.name}の人物・神々・怪物`}
        en="Figures"
        id="figures"
        more={{
          href: paths.mythology(myth.slug),
          label: `${myth.name}とは`,
        }}
      >
        <ChipList
          label="元ネタの人物"
          items={ranking.map(({ figure, works }) => ({
            href: paths.figure(figure.slug),
            label: figure.name,
            sub: `${works.length}作品`,
          }))}
        />
      </Section>
      <Section title="ほかの神話・伝説が元ネタの作品" en="More" id="more">
        <ChipList
          items={getMythologiesWithWorkList()
            .filter((m) => m.id !== myth.id)
            .map((m) => ({
              href: paths.mythologyWorks(m.slug),
              label: `${m.name}が元ネタの作品`,
            }))}
        />
      </Section>
    </>
  )
}

export default Page
