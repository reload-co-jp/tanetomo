import { notFound } from "next/navigation"
import { ArticleList } from "@/components/article/ArticleCard"
import { ArticleBody } from "@/components/article/ArticleBody"
import { Breadcrumbs } from "@/components/common/Breadcrumbs"
import { InfoTable } from "@/components/common/InfoTable"
import { PageHeader, Section, TileList } from "@/components/common/PageParts"
import { SourceRefs } from "@/components/common/SourceRefs"
import { StoryList } from "@/components/common/StoryList"
import {
  getArticlesForMythology,
  getFiguresForMythology,
  getMythologies,
  getMythologiesWithWorkList,
  getMythology,
  getStoriesForMythology,
  getWorksForMythology,
} from "@/lib/content/repository"
import { workTypes } from "@/lib/content/schema"
import { figureTile } from "@/lib/figureTile"
import { JsonLd } from "@/components/seo/JsonLd"
import {
  buildMetadata,
  joinNames,
  metaDescription,
  mythologyJsonLd,
  mythologyPageTitle,
} from "@/lib/seo"
import { paths } from "@/lib/site"

const kindEyebrow = {
  myth: "Mythology",
  legend: "Legend",
  history: "History",
  literature: "Literature",
} as const

type Props = { params: Promise<{ slug: string }> }

export const dynamicParams = false
export const generateStaticParams = () =>
  getMythologies()
    .filter((m) => !m.comingSoon)
    .map((m) => ({ slug: m.slug }))

export const generateMetadata = async ({ params }: Props) => {
  const myth = getMythology((await params).slug)
  if (!myth) return {}
  return buildMetadata({
    title: mythologyPageTitle(
      myth.name,
      myth.kind,
      getWorksForMythology(myth).length > 0
    ),
    description: metaDescription(myth.description),
    path: paths.mythology(myth.slug),
  })
}

const Page = async ({ params }: Props) => {
  const myth = getMythology((await params).slug)
  if (!myth || myth.comingSoon) notFound()
  const figures = getFiguresForMythology(myth)
  const articles = getArticlesForMythology(myth)
  const stories = getStoriesForMythology(myth)
  const works = getWorksForMythology(myth)
  return (
    <>
      <JsonLd data={mythologyJsonLd(myth, figures)} />
      <Breadcrumbs
        items={[
          { name: "原典", href: paths.mythologies() },
          { name: myth.name, href: paths.mythology(myth.slug) },
        ]}
      />
      <PageHeader
        eyebrow={kindEyebrow[myth.kind]}
        title={myth.name}
        description={myth.description}
      />
      <Section title="概要" en="Overview" id="overview">
        <InfoTable
          rows={[
            ["地域", myth.region],
            ["時期", myth.period],
            ["記事数", `${articles.length}件`],
          ]}
        />
        {myth.body.length > 0 && (
          <div style={{ marginTop: 24 }}>
            <ArticleBody
              blocks={myth.body}
              claims={[]}
              sources={[]}
              images={[]}
            />
          </div>
        )}
      </Section>
      <Section
        title={myth.kind === "myth" ? "主な神々・英雄・怪物" : "主な人物"}
        en="Figures"
        id="figures"
        more={{ href: paths.figures(), label: "すべて見る" }}
      >
        <TileList items={figures.map(figureTile)} />
      </Section>
      {stories.length > 0 && (
        <Section title="主な物語" en="Stories" id="stories">
          <StoryList stories={stories} />
        </Section>
      )}
      {works.length > 0 && (
        <Section
          title={`${myth.name}を元ネタにした作品`}
          en="Works"
          id="works"
          more={
            getMythologiesWithWorkList().includes(myth)
              ? {
                  href: paths.mythologyWorks(myth.slug),
                  label: "媒体別の一覧を見る",
                }
              : undefined
          }
        >
          <TileList
            items={works.map(({ work, characters }) => ({
              href: paths.work(work.slug),
              title: `『${work.title}』`,
              eyebrow: workTypes[work.type],
              description:
                characters.length > 0
                  ? `元ネタが登場する${characters.some((c) => c.kind !== "character") ? "キャラクター・設定" : "キャラクター"}：${joinNames(
                      characters.map((c) => c.name),
                      4
                    )}`
                  : undefined,
            }))}
          />
        </Section>
      )}
      <Section title={`${myth.name}の記事`} en="Articles" id="articles">
        <ArticleList articles={articles} />
      </Section>
      <SourceRefs sourceIds={myth.sourceIds} />
    </>
  )
}

export default Page
