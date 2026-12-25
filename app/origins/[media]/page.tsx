import { notFound } from "next/navigation"
import { Breadcrumbs } from "@/components/common/Breadcrumbs"
import { ChipList, PageHeader, Section } from "@/components/common/PageParts"
import { JsonLd } from "@/components/seo/JsonLd"
import { WorkOriginList } from "@/components/work/WorkOriginList"
import {
  getArticlesByCategory,
  getFiguresForMythology,
  getListedWorksByMythologyForMedia,
  getMediaWithWorkList,
  getMythologiesWithWorkList,
} from "@/lib/content/repository"
import { workTypes, type Figure, type Work } from "@/lib/content/schema"
import {
  buildMetadata,
  itemListJsonLd,
  joinNames,
  mediaWorksDescription,
  mediaWorksHeading,
  mediaWorksTitle,
} from "@/lib/seo"
import { paths } from "@/lib/site"

type Props = { params: Promise<{ media: string }> }

export const dynamicParams = false
export const generateStaticParams = () =>
  getMediaWithWorkList().map((media) => ({ media }))

const findMedia = (media: string) =>
  getMediaWithWorkList().find((m) => m === media)

const pageData = (media: Work["type"]) => {
  const groups = getListedWorksByMythologyForMedia(media).map((g) => ({
    ...g,
    figures: getFiguresForMythology(g.mythology),
  }))
  const works = [
    ...new Set(groups.flatMap((g) => g.entries.map((e) => e.work))),
  ]
  // 元ネタとして使われている人物と作品（作品数の多い順）
  const worksByFigure = new Map<Figure, Set<Work>>()
  for (const { entries, figures } of groups)
    for (const { work, characters } of entries)
      for (const figure of figures)
        if (
          characters.some((c) => c.motifs.some((m) => m.figureId === figure.id))
        )
          worksByFigure.set(
            figure,
            (worksByFigure.get(figure) ?? new Set()).add(work)
          )
  const ranking = [...worksByFigure]
    .map(([figure, set]) => ({ figure, works: [...set] }))
    .sort((a, b) => b.works.length - a.works.length)
  return { label: workTypes[media], groups, works, ranking }
}

export const generateMetadata = async ({ params }: Props) => {
  const media = findMedia((await params).media)
  if (!media) return {}
  const { label, groups, works } = pageData(media)
  const myths = groups.map((g) => g.mythology.name)
  return buildMetadata({
    title: mediaWorksTitle(label, myths, works.length),
    description: mediaWorksDescription(
      label,
      works.map((w) => w.title),
      myths
    ),
    path: paths.originsByMedia(media),
  })
}

const Page = async ({ params }: Props) => {
  const media = findMedia((await params).media)
  if (!media) notFound()
  const { label, groups, works, ranking } = pageData(media)
  const heading = mediaWorksHeading(label)
  const withWorkList = new Set(getMythologiesWithWorkList().map((m) => m.id))
  return (
    <>
      <JsonLd
        data={itemListJsonLd(
          works.map((w) => ({ name: w.title, href: paths.work(w.slug) }))
        )}
      />
      <Breadcrumbs
        items={[
          { name: "神話から逆引き", href: paths.origins() },
          { name: heading, href: paths.originsByMedia(media) },
        ]}
      />
      <PageHeader
        eyebrow="Origins"
        title={heading}
        description={`神話や伝説をモチーフにした${label}を、元ネタの神話ごとに${works.length}作品紹介します。最も多いのは${groups[0].mythology.name}の${groups[0].entries.length}作品です。人物では${ranking[0].figure.name}が最も多く、${joinNames(
          ranking[0].works.map((w) => `『${w.title}』`),
          3
        )}に元ネタとして登場します。タネトモで元ネタを解説している作品を掲載しており、すべての関連作品を網羅した一覧ではありません。展開先に${label}がある作品も含みます。`}
      >
        <ChipList
          label="元ネタの神話・伝説"
          items={groups.map((g) => ({
            href: `#myth-${g.mythology.slug}-title`,
            label: g.mythology.name,
            sub: `${g.entries.length}`,
          }))}
        />
      </PageHeader>
      {groups.map(({ mythology, entries, figures }) => (
        <Section
          key={mythology.id}
          title={`${mythology.name}が元ネタの${label}`}
          id={`myth-${mythology.slug}`}
          more={
            withWorkList.has(mythology.id)
              ? {
                  href: paths.mythologyWorks(mythology.slug),
                  label: `${mythology.name}が元ネタの全作品`,
                }
              : {
                  href: paths.mythology(mythology.slug),
                  label: `${mythology.name}とは`,
                }
          }
        >
          <WorkOriginList entries={entries} figures={figures} />
        </Section>
      ))}
      <Section
        title={`${label}の元ネタによく使われる神々・英雄・怪物`}
        en="Figures"
        id="figures"
      >
        <ChipList
          label="元ネタの人物"
          items={ranking
            .filter(({ works: used }) => used.length > 1)
            .map(({ figure, works: used }) => ({
              href: paths.figure(figure.slug),
              label: figure.name,
              sub: `${used.length}作品`,
            }))}
        />
      </Section>
      <Section title="ほかの媒体から探す" en="Media" id="media">
        <ChipList
          items={getMediaWithWorkList()
            .filter((m) => m !== media)
            .map((m) => ({
              href: paths.originsByMedia(m),
              label: mediaWorksHeading(workTypes[m]),
            }))}
        />
      </Section>
      <Section title="神話の一覧・比較記事" en="Articles" id="articles">
        <ChipList
          items={getArticlesByCategory("comparison").map((a) => ({
            href: paths.article(a.slug),
            label: a.shortTitle ?? a.title,
          }))}
        />
      </Section>
    </>
  )
}

export default Page
