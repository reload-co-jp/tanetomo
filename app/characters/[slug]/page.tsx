import { notFound } from "next/navigation"
import { ArticleList } from "@/components/article/ArticleCard"
import { ArticleBody } from "@/components/article/ArticleBody"
import { ClaimList, SourceList } from "@/components/article/SourceList"
import { ComparisonTable } from "@/components/character/ComparisonTable"
import { EvidenceText } from "@/components/character/EvidenceText"
import { OriginSummary } from "@/components/character/OriginSummary"
import { WeaponUsers } from "@/components/article/WeaponTable"
import { AdSlot } from "@/components/common/AdSlot"
import { Breadcrumbs } from "@/components/common/Breadcrumbs"
import { ImageFigure } from "@/components/common/ImageFigure"
import { Link } from "@/components/common/Link"
import { PageHeader, Section, TileList } from "@/components/common/PageParts"
import { StoryList } from "@/components/common/StoryList"
import {
  entryKinds,
  motifAspects,
  weaponRelations,
  figureTypes,
  type Character,
  type Figure,
  type Work,
} from "@/lib/content/schema"
import {
  getArticlesForCharacter,
  getCharacter,
  getCharacterImage,
  getImage,
  getCharacters,
  getCharactersForWork,
  getCharactersWithSameMotif,
  getFiguresByIds,
  getLinesBySpeaker,
  getMotifFigures,
  getMythologies,
  getMythologiesByIds,
  getOriginArticlesForCharacter,
  getSourcesByIds,
  getSpeaker,
  getStoriesForFigure,
  getCharactersForWeapon,
  getWeapon,
  getWorksByIds,
  weaponHref,
} from "@/lib/content/repository"
import { stripInline } from "@/lib/content/text"
import { characterTile } from "@/lib/characterTile"
import {
  entrySubject,
  kindsLabel,
  relationLabel,
  usedAspects,
} from "@/lib/entryKind"
import { JsonLd } from "@/components/seo/JsonLd"
import {
  buildMetadata,
  characterDescriptionHead,
  characterJsonLd,
  characterPageTitle,
  metaDescription,
  type OriginRef,
} from "@/lib/seo"
import { paths, site } from "@/lib/site"
import { css, Style } from "@/lib/styles/css"
import { winCss } from "@/lib/styles/global"
import { bp, color, font } from "@/lib/styles/theme"

type Props = { params: Promise<{ slug: string }> }

export const dynamicParams = false
export const generateStaticParams = () => {
  const characters = getCharacters()
  return characters.length > 0
    ? characters.map((c) => ({ slug: c.slug }))
    : [{ slug: "_" }]
}

export const generateMetadata = async ({ params }: Props) => {
  const character = getCharacter((await params).slug)
  if (!character) return {}
  const work = getWorksByIds([character.workId])[0]
  return buildMetadata({
    title: characterTitle(character, work),
    description: characterDescription(character, work),
    path: paths.character(character.slug),
    image: getCharacterImage(character, { shareable: true }),
  })
}

/** 元ネタの人物が属する体系に応じた呼び方（神話・伝説・逸話・原作） */
const originNoun = (figure?: Figure) => {
  const kind =
    getMythologies().find((m) => figure?.mythologyIds.includes(m.id))?.kind ??
    "myth"
  return { myth: "神話", legend: "伝説", history: "逸話", literature: "原作" }[
    kind
  ]
}

/**
 * モチーフの元ネタの呼び方。元ネタの人物がいればその体系から決め、
 * いなければキャラクターの originNoun（例: 仏典）、それもなければ「神話」。
 */
const motifOriginNoun = (character: Character, figure?: Figure) =>
  figure ? originNoun(figure) : (character.originNoun ?? originNoun())

const mainOriginNoun = (character: Character) => {
  const figureId = character.motifs[0].figureId
  return motifOriginNoun(
    character,
    figureId ? getFiguresByIds([figureId])[0] : undefined
  )
}

/** 主な元ネタの人物と、その人物が属する神話・原典（タイトル・説明文用） */
const originRefs = (character: Character, max: number): OriginRef[] =>
  getMotifFigures(character)
    .slice(0, max)
    .map((f) => {
      const myth = getMythologiesByIds(f.mythologyIds)[0]
      return {
        figureName: f.name,
        mythologyName: myth?.name,
        mythologyKind: myth?.kind,
      }
    })

/**
 * 「〇〇 元ネタ」「〇〇 モデル」で検索されることを想定し、
 * キャラクター名・作品名・元ネタの人物名と神話名をタイトルに含める。
 * 元ネタの人物が未登録のときは最初のモチーフの見出しで代用する。
 */
const characterTitle = (character: Character, work?: Work) =>
  character.seoTitle ??
  characterPageTitle({
    name: character.name,
    workTitle: work?.title ?? "作品",
    origins: originRefs(character, 2),
    fallbackLabel: character.motifs[0].label,
    fallbackNoun: mainOriginNoun(character),
  })

/**
 * ページごとに固有の説明文にする（全ページ共通の定型文だと検索結果で
 * 差別化できず、重複扱いもされやすい）。元ネタの人物名と神話名を先頭に置き、
 * キャラクターの紹介文で補う。
 */
const characterDescription = (character: Character, work?: Work) => {
  if (character.seoDescription) return character.seoDescription
  const head = characterDescriptionHead({
    subject: entrySubject(character),
    workTitle: work?.title ?? "",
    origins: originRefs(character, 3),
    labels: character.motifs.map((m) => m.label),
  })
  return metaDescription(`${head}${stripInline(character.description.text)}`)
}

const styles = css`
  .t-char__hook {
    margin-top: 16px;
    max-width: 40em;
    font-size: 1.05rem;
    line-height: 2;
    color: ${color.ink};
  }
  .t-char__lead {
    font-family: ${font.display};
    font-size: 1.05rem;
    line-height: 1.9;
    color: ${color.charcoal};
  }
  .t-char__lead strong {
    color: ${color.ink};
  }
  .t-char__block {
    max-width: 40em;
    line-height: 2;
  }
  .t-char__block + .t-char__block {
    margin-top: 12px;
  }
  ${winCss(".t-motif")}
  .t-motif {
    padding: 20px;
    padding-top: 48px;
  }
  .t-motif + .t-motif {
    margin-top: 20px;
  }
  .t-motif__aspect {
    font-size: 0.75rem;
    color: ${color.accentDeep};
    letter-spacing: 0.08em;
  }
  .t-motif__label {
    font-size: 1.15rem;
    margin: 2px 0 14px;
  }
  .t-motif__grid {
    display: grid;
    gap: 14px;
  }
  @media ${bp.md} {
    .t-motif__grid {
      grid-template-columns: 1fr 1fr;
      gap: 24px;
    }
  }
  .t-motif__col h4 {
    font-family: ${font.sans};
    font-size: 0.8rem;
    color: ${color.muted};
    font-weight: 600;
    margin-bottom: 4px;
    display: flex;
    gap: 8px;
    align-items: center;
  }
  .t-motif__col p {
    font-size: 0.95rem;
    line-height: 1.9;
  }
  .t-motif__figure {
    margin-top: 14px;
    font-size: 0.85rem;
  }
  .t-char__visual {
    margin-bottom: 16px;
  }
  .t-char__visual .t-figure img {
    max-height: min(60vh, 480px);
    margin-inline: 0;
  }
  .t-relation {
    display: grid;
    grid-template-columns: 8em 1fr;
    max-width: 40em;
    font-size: 0.95rem;
    border-top: 1px solid ${color.border};
    margin-bottom: 12px;
  }
  .t-relation dt,
  .t-relation dd {
    padding: 8px 0;
    border-bottom: 1px solid ${color.border};
    line-height: 1.7;
  }
  .t-relation dt {
    color: ${color.accentDeep};
    font-weight: 600;
    font-size: 0.85rem;
  }
  .t-compare__title {
    font-size: 1.05rem;
    margin: 24px 0 8px;
  }
`

const Page = async ({ params }: Props) => {
  const character = getCharacter((await params).slug)
  if (!character) notFound()
  const work = getWorksByIds([character.workId])[0]
  const motifFigures = getMotifFigures(character)
  const stories = [...new Set(motifFigures.flatMap(getStoriesForFigure))]
  const directArticles = getArticlesForCharacter(character)
  const originArticles = getOriginArticlesForCharacter(character)
  const sameMotif = getCharactersWithSameMotif(character, 8)
  const speaker = getSpeaker(character)
  const lines = getLinesBySpeaker(character)
  const sameWork = getCharactersForWork(work).filter(
    (c) => c.id !== character.id && !lines.includes(c)
  )
  const sources = getSourcesByIds(character.sourceIds)
  const claims = character.claims
  const main = character.motifs[0]
  const image = getImage(character.imageId)
  const weapons = character.weapons.flatMap(({ weaponId, relation }) => {
    const weapon = getWeapon(weaponId)
    if (!weapon) return []
    const others = getCharactersForWeapon(weapon).filter(
      (u) => u.character.id !== character.id
    )
    return [{ weapon, relation, others }]
  })

  return (
    <>
      <Style id="character">{styles}</Style>
      <JsonLd
        data={characterJsonLd(
          character,
          work,
          motifFigures,
          characterDescription(character, work),
          getCharacterImage(character, { shareable: true })
        )}
      />
      <Breadcrumbs
        items={[
          { name: "キャラクター・設定", href: paths.characters() },
          ...(work
            ? [{ name: `『${work.title}』`, href: paths.work(work.slug) }]
            : []),
          { name: character.name, href: paths.character(character.slug) },
        ]}
      />
      <PageHeader
        eyebrow={`${entryKinds[character.kind].en}${work ? ` · ${work.title}` : ""}`}
        title={`${character.name}の元ネタ`}
      >
        {character.hook && (
          <p className="t-char__hook">
            <EvidenceText value={character.hook} claims={claims} />
          </p>
        )}
        <p className="t-char__lead" style={{ marginTop: 12 }}>
          『{work?.title}』の
          <strong>{entrySubject(character)}</strong>
          {character.reading && `（${character.reading}）`}
          の主な元ネタは、<strong>{main.label}</strong>です。
        </p>
        {character.spoiler && (
          <p className="t-disclaimer" role="note">
            ※ このページは『{work?.title}』の{character.spoiler}
            に触れています（ネタバレ注意）。
          </p>
        )}
      </PageHeader>

      <div className="t-two-col">
        <div>
          <OriginSummary
            character={character}
            linkToCharacter={false}
            headingLevel={2}
          />

          <Section title="作品での位置づけ" en="In the Work" id="profile">
            {image && (
              <div className="t-char__visual">
                <ImageFigure image={image} caption={character.name} eager />
              </div>
            )}
            <p className="t-char__block">
              <EvidenceText value={character.description} claims={claims} />
            </p>
            {(speaker || character.workLocation) && (
              <dl className="t-relation" style={{ marginTop: 16 }}>
                {speaker && (
                  <>
                    <dt>話し手</dt>
                    <dd>
                      <Link href={paths.character(speaker.slug)}>
                        {speaker.name}
                      </Link>
                    </dd>
                  </>
                )}
                {character.workLocation && (
                  <>
                    <dt>作品での該当箇所</dt>
                    <dd>{character.workLocation}</dd>
                  </>
                )}
              </dl>
            )}
            {character.kind === "line" && !character.verbatim && (
              <p className="t-disclaimer">
                ※
                セリフは要旨で示しています。原作での一字一句の照合は行っていません。
              </p>
            )}
          </Section>

          {character.nameOrigin && (
            <Section title="名前の由来" en="Name" id="name-origin">
              <p className="t-char__block">
                <EvidenceText value={character.nameOrigin} claims={claims} />
              </p>
            </Section>
          )}

          <Section
            title="元ネタとの関係・使われている設定"
            en="Relation"
            id="relation"
          >
            <dl className="t-relation">
              {character.relation && (
                <>
                  <dt>元ネタとの関係</dt>
                  <dd>{relationLabel(character)}</dd>
                </>
              )}
              {motifFigures.length > 0 && (
                <>
                  <dt>元ネタの人物</dt>
                  <dd>
                    {motifFigures.map((f, i) => (
                      <span key={f.id}>
                        {i > 0 && "、"}
                        <Link href={paths.figure(f.slug)}>{f.name}</Link>
                      </span>
                    ))}
                  </dd>
                </>
              )}
              {weapons.length > 0 && (
                <>
                  <dt>神話の武器</dt>
                  <dd>
                    {weapons.map(({ weapon, relation, others }) => (
                      <div key={weapon.id}>
                        <Link href={weaponHref(weapon)}>{weapon.name}</Link>（
                        {weaponRelations[relation]}）
                        {others.length > 0 && (
                          <span className="t-meta">
                            {" "}
                            同じ武器のキャラクター：
                            <WeaponUsers users={others} />
                          </span>
                        )}
                      </div>
                    ))}
                  </dd>
                </>
              )}
              <dt>使われている設定</dt>
              <dd>
                {usedAspects(character).join("・")}（
                <Link href="#motifs-title">モチーフの詳細</Link>）
              </dd>
            </dl>
            {character.relation?.text && (
              <p className="t-char__block">
                <EvidenceText
                  value={{
                    text: character.relation.text,
                    claimIds: character.relation.claimIds,
                  }}
                  claims={claims}
                />
              </p>
            )}
          </Section>

          <Section title="元ネタとの比較" en="Comparison" id="comparison">
            <ComparisonTable character={character} />
            {character.comparison.length > 0 && (
              <>
                <h3 className="t-compare__title">違いと共通点のまとめ</h3>
                {character.comparison.map((c, i) => (
                  <p key={i} className="t-char__block">
                    <EvidenceText value={c} claims={claims} />
                  </p>
                ))}
              </>
            )}
          </Section>

          <AdSlot slot={site.adSlots.inArticle} variant="in-article" />

          <Section title="モチーフ（元ネタ）" en="Motifs" id="motifs">
            {character.motifs.map((motif, i) => {
              const figure = motif.figureId
                ? getFiguresByIds([motif.figureId])[0]
                : undefined
              return (
                <article key={i} className="t-motif" data-title="Motif.txt">
                  <p className="t-motif__aspect">
                    {i === 0 ? "主な元ネタ" : "元ネタ"} ／{" "}
                    {motifAspects[motif.aspect]}
                  </p>
                  <h3 className="t-motif__label">{motif.label}</h3>
                  <div className="t-motif__grid">
                    <div className="t-motif__col">
                      <h4>作品では</h4>
                      <p>
                        <EvidenceText value={motif.inWork} claims={claims} />
                      </p>
                    </div>
                    {motif.inMyth && (
                      <div className="t-motif__col">
                        <h4>原典の{motifOriginNoun(character, figure)}では</h4>
                        <p>
                          <EvidenceText value={motif.inMyth} claims={claims} />
                        </p>
                      </div>
                    )}
                  </div>
                  {figure && (
                    <p className="t-motif__figure">
                      元ネタの解説：
                      <Link href={paths.figure(figure.slug)}>
                        {figure.name}（{figureTypes[figure.type]}）
                      </Link>
                    </p>
                  )}
                </article>
              )
            })}
          </Section>

          {character.body.length > 0 && (
            <Section title="詳しい解説" en="Notes" id="notes">
              <ArticleBody
                blocks={character.body}
                claims={claims}
                sources={sources}
                images={[]}
              />
            </Section>
          )}

          {stories.length > 0 && (
            <Section
              title={`元ネタの${mainOriginNoun(character)}・物語`}
              en="Myths"
              id="myths"
            >
              <StoryList stories={stories} />
            </Section>
          )}

          {(directArticles.length > 0 || originArticles.length > 0) && (
            <Section
              title="元ネタを詳しく解説した記事"
              en="Articles"
              id="articles"
            >
              <ArticleList
                articles={[...directArticles, ...originArticles]}
                columns={2}
              />
            </Section>
          )}

          {claims.length > 0 && (
            <Section title="根拠" en="Evidence" id="evidence">
              <ClaimList claims={claims} sources={sources} />
            </Section>
          )}
          <Section title="出典" en="Sources" id="sources">
            <SourceList sources={sources} />
          </Section>
        </div>

        <aside aria-label="関連するキャラクター・設定">
          {lines.length > 0 && (
            <Section title={`${character.name}のセリフと元ネタ`} id="lines">
              <TileList items={lines.map(characterTile)} />
            </Section>
          )}
          {sameMotif.length > 0 && (
            <Section
              title={`同じ元ネタの${kindsLabel(sameMotif)}`}
              id="same-motif"
            >
              <TileList items={sameMotif.map(characterTile)} />
            </Section>
          )}
          {sameWork.length > 0 && (
            <Section
              title={`『${work.title}』の${kindsLabel(sameWork)}`}
              id="same-work"
            >
              <TileList items={sameWork.map(characterTile)} />
            </Section>
          )}
          {motifFigures.length > 0 && (
            <Section title="元ネタの人物・怪物" id="motif-figures">
              <TileList
                items={motifFigures.map((f) => ({
                  href: paths.figure(f.slug),
                  title: f.name,
                  eyebrow: figureTypes[f.type],
                  description: stripInline(f.description),
                }))}
              />
            </Section>
          )}
        </aside>
      </div>
    </>
  )
}

export default Page
