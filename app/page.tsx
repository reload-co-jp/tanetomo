import { ArticleList } from "@/components/article/ArticleCard"
import {
  ClassificationLabel,
  classificationInfo,
} from "@/components/common/ClassificationLabel"
import { Link } from "@/components/common/Link"
import { Mascot } from "@/components/common/Mascot"
import { ChipList, Section, TileList } from "@/components/common/PageParts"
import { Hero } from "@/components/home/Hero"
import { PopularList } from "@/components/home/PopularList"
import { JsonLd } from "@/components/seo/JsonLd"
import { classifications, mythologyKinds } from "@/lib/content/schema"
import {
  getArticles,
  getCharacters,
  getArticlesForFigure,
  getArticlesForMythology,
  getArticlesForTopic,
  getCharactersForWork,
  getFeaturedArticles,
  getFigures,
  getMythologies,
  getPopularArticles,
  getTopics,
  getWorks,
} from "@/lib/content/repository"
import { buildMetadata, organizationJsonLd, websiteJsonLd } from "@/lib/seo"
import { characterTile } from "@/lib/characterTile"
import { paths } from "@/lib/site"
import { genreAnchor, groupByWorkType } from "@/lib/workGenre"
import { css, Style } from "@/lib/styles/css"
import { winCss } from "@/lib/styles/global"
import { bp, color, font } from "@/lib/styles/theme"

export const metadata = buildMetadata({ path: "/" })

/** トップページに掲載する作品（ジャンルごと）・原典（区分ごと）・人物の数。残りは一覧ページへ誘導する */
const HOME_WORKS_PER_GENRE = 6
const HOME_SOURCES_PER_KIND = 10
const HOME_FIGURES = 24

const styles = css`
  /* スマートフォンではタイル・記事の表示数を減らし、ページが縦に長くなりすぎないようにする */
  @media (max-width: 799px) {
    .t-home-compact .t-tiles > li:nth-child(n + 5),
    .t-home-compact .t-rows > li:nth-child(n + 5) {
      display: none;
    }
  }
  .t-home-grid {
    margin-top: 48px;
    display: grid;
    gap: 40px;
  }
  @media ${bp.lg} {
    .t-home-grid {
      grid-template-columns: minmax(0, 1fr) 320px;
      gap: 56px;
    }
  }
  .t-sources {
    display: grid;
    gap: 18px;
  }
  .t-sources__note {
    margin-top: 16px;
  }
  @media ${bp.md} {
    .t-sources__group {
      display: grid;
      grid-template-columns: 6em 1fr;
      align-items: start;
      gap: 16px;
    }
  }
  .t-sources__kind {
    font-family: ${font.display};
    font-weight: 800;
    font-size: 0.85rem;
    color: ${color.accentDeep};
    margin-bottom: 8px;
    padding-top: 6px;
  }
  @media ${bp.md} {
    .t-sources__kind {
      margin-bottom: 0;
    }
  }
  ${winCss(".t-policy")}
  .t-policy {
    margin-top: 56px;
    padding: 28px 24px;
    display: grid;
    gap: 20px;
    padding-top: 56px;
  }
  @media ${bp.md} {
    .t-policy {
      grid-template-columns: 1fr 1fr;
      padding: 60px 40px 36px;
      gap: 40px;
    }
  }
  .t-policy__mascot {
    float: right;
    width: auto;
    height: 80px;
    margin: -8px 0 8px 12px;
  }
  .t-policy__title {
    font-size: 1.3rem;
  }
  .t-policy__text {
    margin-top: 10px;
    font-size: 0.92rem;
    line-height: 1.9;
  }
  .t-policy__list {
    list-style: none;
    display: grid;
    gap: 8px;
    font-size: 0.85rem;
  }
  .t-policy__list li {
    display: grid;
    grid-template-columns: 7.5em 1fr;
    align-items: center;
    gap: 8px;
    color: ${color.muted};
  }
  .t-policy__list .t-label {
    justify-self: start;
  }
  .t-policy__en {
    font-family: ${font.pop};
    font-size: 1.6rem;
    line-height: 1.1;
    letter-spacing: 0.02em;
    color: ${color.accent};
    text-shadow:
      2px 2px 0 #fff,
      -2px 2px 0 #fff,
      2px -2px 0 #fff,
      -2px -2px 0 #fff;
  }
`

const Page = () => {
  const featured = getFeaturedArticles(3)
  const latest = getArticles()
    .filter((a) => !featured.includes(a))
    .slice(0, 6)
  const popular = getPopularArticles(5)
  // 記事の多い人物・キャラクターの多い作品から順に、一部だけを掲載する（全件は一覧ページへ）
  const allFigures = getFigures()
    .map((f) => ({ f, count: getArticlesForFigure(f).length }))
    .filter(({ count }) => count > 0)
    .sort((a, b) => b.count - a.count)
    .map(({ f }) => f)
  const figures = allFigures.slice(0, HOME_FIGURES)
  // 作品はジャンルごとに、キャラクターの多い順で一部だけを掲載する
  const allWorks = getWorks()
  const workGroups = groupByWorkType(
    allWorks
      .map((w) => ({ w, count: getCharactersForWork(w).length }))
      .filter(({ count }) => count > 0)
      .sort((a, b) => b.count - a.count),
    ({ w }) => w
  )
  const characters = getCharacters()
  const mythologies = getMythologies().filter((m) => !m.comingSoon)
  const sourceGroups = (
    Object.keys(mythologyKinds) as (keyof typeof mythologyKinds)[]
  )
    .map((kind) => ({
      kind,
      items: mythologies
        .filter((m) => m.kind === kind)
        .map((m) => ({ m, count: getArticlesForMythology(m).length }))
        .sort((a, b) => b.count - a.count),
    }))
    .filter((g) => g.items.length > 0)

  return (
    <>
      <Style id="home">{styles}</Style>
      <JsonLd data={[websiteJsonLd(), organizationJsonLd()]} />
      <Hero />

      <Section
        title="キャラクター・設定から元ネタを探す"
        mascot="ferret-front"
        en="Characters"
        id="characters"
        more={{
          href: paths.characters(),
          label: "すべてのキャラクター・設定・事件・セリフ",
        }}
      >
        {characters.length > 0 ? (
          <div className="t-home-compact">
            <TileList items={characters.slice(0, 8).map(characterTile)} />
          </div>
        ) : (
          <p className="t-empty">キャラクターの元ネタ解説は準備中です。</p>
        )}
      </Section>

      <Section
        title="作品から探す"
        mascot="ferret-curious"
        en="Works"
        id="works"
        more={{
          href: paths.works(),
          label: `すべての作品（${allWorks.length}件）`,
        }}
      >
        <div className="t-sources">
          {workGroups.map((group) => (
            <div key={group.type} className="t-sources__group">
              <p className="t-sources__kind">{group.label}</p>
              <ChipList
                label={`${group.label}の作品`}
                items={[
                  ...group.items
                    .slice(0, HOME_WORKS_PER_GENRE)
                    .map(({ w, count }) => ({
                      href: paths.work(w.slug),
                      label: `『${w.title}』`,
                      sub: `${count}`,
                    })),
                  ...(group.items.length > HOME_WORKS_PER_GENRE
                    ? [
                        {
                          href: `${paths.works()}${genreAnchor(group.type)}`,
                          label: `ほか${group.items.length - HOME_WORKS_PER_GENRE}作品`,
                          more: true,
                        },
                      ]
                    : []),
                ]}
              />
            </div>
          ))}
        </div>
        <p className="t-meta t-sources__note">
          <Link href={paths.origins()}>
            神話・伝承からキャラクターを逆引きする →
          </Link>
        </p>
      </Section>

      <div className="t-home-grid">
        <div>
          {featured.length > 0 && (
            <Section title="注目の記事" en="Featured" id="featured">
              <ArticleList
                articles={featured}
                columns={featured.length >= 3 ? 3 : 2}
              />
            </Section>
          )}
          <Section
            title="新着記事"
            en="Latest"
            id="latest"
            more={{ href: paths.articles(), label: "記事一覧へ" }}
          >
            <div className="t-home-compact">
              <ArticleList
                articles={
                  latest.length > 0 ? latest : getArticles().slice(0, 6)
                }
                layout="row"
              />
            </div>
          </Section>
        </div>
        <div>
          {popular.length > 0 && (
            <Section title="人気・おすすめ記事" en="Popular" id="popular">
              <PopularList articles={popular} />
            </Section>
          )}
        </div>
      </div>

      <Section
        title="原典から探す"
        mascot="owl"
        en="Sources"
        id="sources"
        more={{ href: paths.mythologies(), label: "すべての原典" }}
      >
        <div className="t-sources">
          {sourceGroups.map((group) => (
            <div key={group.kind} className="t-sources__group">
              <p className="t-sources__kind">{mythologyKinds[group.kind]}</p>
              <ChipList
                label={mythologyKinds[group.kind]}
                items={[
                  ...group.items
                    .slice(0, HOME_SOURCES_PER_KIND)
                    .map(({ m, count }) => ({
                      href: paths.mythology(m.slug),
                      label: m.name,
                      sub: count > 0 ? `${count}件` : undefined,
                    })),
                  ...(group.items.length > HOME_SOURCES_PER_KIND
                    ? [
                        {
                          href: `${paths.mythologies()}#kind-${group.kind}-title`,
                          label: `ほか${group.items.length - HOME_SOURCES_PER_KIND}件`,
                          more: true,
                        },
                      ]
                    : []),
                ]}
              />
            </div>
          ))}
        </div>
      </Section>

      <Section
        title="元ネタ（神々・怪物）から探す"
        mascot="mouse"
        en="Figures"
        id="figures"
        more={{
          href: paths.figures(),
          label: `すべての人物・怪物（${allFigures.length}件）`,
        }}
      >
        <ChipList
          items={figures.map((f) => ({
            href: paths.figure(f.slug),
            label: f.name,
            sub: f.romanized,
          }))}
        />
      </Section>

      <Section
        title="テーマから探す"
        mascot="cat"
        en="Topics"
        id="topics"
        more={{ href: paths.topics(), label: "すべてのテーマ" }}
      >
        <div className="t-home-compact">
          <TileList
            items={getTopics().map((t) => ({
              href: paths.topic(t.slug),
              title: t.name,
              description: t.description,
              meta: `記事 ${getArticlesForTopic(t).length}件`,
            }))}
          />
        </div>
      </Section>

      <section
        className="t-policy"
        data-title="Editorial_Policy.txt"
        aria-labelledby="policy-title"
      >
        <div>
          <Mascot
            name="ferret-determined"
            height={96}
            className="t-policy__mascot"
          />
          <p className="t-policy__en">Editorial Policy</p>
          <h2 className="t-policy__title" id="policy-title">
            事実と解釈を、区別して伝える。
          </h2>
          <p className="t-policy__text">
            タネトモでは、原典・史料・研究にもとづいて記事を作成し、本文中の主張ごとに情報区分のラベルと根拠を示しています。
            作品と神話の関係を根拠なく断定することはしません。
          </p>
          <p className="t-policy__text">
            <Link href={paths.editorialPolicy()}>編集方針を読む →</Link>
          </p>
        </div>
        <ul className="t-policy__list">
          {classifications.map((c) => (
            <li key={c}>
              <ClassificationLabel classification={c} />
              {classificationInfo[c].description}
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}

export default Page
