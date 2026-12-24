import { Breadcrumbs } from "@/components/common/Breadcrumbs"
import {
  ClassificationLabel,
  classificationInfo,
} from "@/components/common/ClassificationLabel"
import { Link } from "@/components/common/Link"
import { PageHeader, Section } from "@/components/common/PageParts"
import { classifications } from "@/lib/content/schema"
import { buildMetadata } from "@/lib/seo"
import { paths, site } from "@/lib/site"

export const metadata = buildMetadata({
  title: "編集方針",
  description: `${site.name}の編集方針。情報の取り扱い、出典の示し方、情報区分ラベル、訂正の方針について説明します。`,
  path: paths.editorialPolicy(),
})

const examples: Record<string, string> = {
  fact: "「『神統記』では、メデューサはゴルゴン三姉妹の一人とされる」",
  scholarship: "研究者による年代推定や、神話の成立過程についての学説",
  variant: "「メデューサが罰を受けた理由は資料によって異なる」",
  creative: "アニメ・漫画の作中での設定や役割",
  editorial: "複数の資料を比べたうえでの編集部の整理・考察",
}

const Page = () => (
  <>
    <Breadcrumbs
      items={[
        { name: "運営者情報", href: paths.about() },
        { name: "編集方針", href: paths.editorialPolicy() },
      ]}
    />
    <PageHeader
      eyebrow="Editorial Policy"
      title="編集方針"
      description="タネトモが記事を作成する際の基準と、情報の示し方について説明します。"
    />
    <div className="t-prose">
      <Section title="基本方針" id="principles">
        <ol>
          <li>
            記事は、原典（古典文献）・史料・研究書などを確認したうえで作成します。
          </li>
          <li>
            本文中の主要な主張には、根拠となる出典と該当箇所（行番号・巻章など）を示します。
          </li>
          <li>
            事実・学説・異伝・作品の設定・編集部の考察を区別し、ラベルで明示します。
          </li>
          <li>架空の出典や、確認できない引用・史実を掲載しません。</li>
          <li>
            作品と神話の関係を、根拠なく断定しません。作中の名称・設定から確認できる範囲で記述します。
          </li>
        </ol>
      </Section>

      <Section title="解説の構成" id="structure">
        <p>
          タネトモでは、アニメ・漫画のキャラクターを入口に、次の順で元ネタを解説します。
        </p>
        <ol>
          <li>キャラクター名と、作品での位置づけ（作品の設定）</li>
          <li>名前の由来（確認できる場合のみ）</li>
          <li>
            モチーフ（元ネタ）：名前・外見・能力・武器・立場などの要素ごとに、作品での描かれ方と原典の神話を並べて紹介
          </li>
          <li>元ネタになった神話・物語の解説</li>
          <li>
            元ネタとの比較：観点ごとに作品と元ネタを並べ、「共通」「アレンジ」「違い」「作品独自」に分けた表と、そのまとめ
          </li>
        </ol>
        <p>
          作者がどの資料を参照したかが公式に確認できない場合は、「元ネタである」と断定せず、名称や設定の一致・共通点として紹介します。
        </p>
      </Section>

      <Section title="情報区分ラベル" id="classification">
        <p>
          本文中の段落や囲み記事には、内容の性質に応じて次のラベルを付けています。ラベルをクリックすると、記事末尾の「本文の根拠」で出典と該当箇所を確認できます。
        </p>
        <dl style={{ marginTop: 16, display: "grid", gap: 14 }}>
          {classifications.map((c) => (
            <div key={c}>
              <dt
                style={{
                  display: "flex",
                  gap: 10,
                  alignItems: "center",
                  fontWeight: 600,
                }}
              >
                <ClassificationLabel classification={c} />
                {classificationInfo[c].ja}
              </dt>
              <dd style={{ marginTop: 4, fontSize: "0.92rem" }}>
                {classificationInfo[c].description}。例：{examples[c]}
              </dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section title="出典の扱い" id="sources">
        <ul>
          <li>
            <strong>一次資料</strong>
            ：ホメロスやヘシオドスなど、神話を伝える古典文献。可能な限り原典の該当箇所を確認し、行番号・巻章節で示します。
          </li>
          <li>
            <strong>公式資料</strong>
            ：作品本編、公式サイト、作者・制作者の発言。作品の設定（CREATIVE）はこれらで確認し、Wikipedia
            などでしか確認できない設定は「一部確認」と表示します。
          </li>
          <li>
            <strong>二次資料</strong>
            ：研究書・論文・注釈書。学説を紹介する場合は、誰の説であるかを明記します。
          </li>
          <li>
            <strong>Webリソース</strong>：原典の確認には、Perseus Digital
            Library などの学術的なデジタルライブラリを利用します。
          </li>
        </ul>
        <p>
          出典は、①一次資料（神話の原典、古典文学、歴史資料、当事者の記録、公的機関の資料）、②学術資料（査読論文、大学・研究機関の出版物、学術書）、③公式資料（作品本編、公式サイト、公式設定資料、作者・制作者本人の発言）、④信頼できる二次資料（専門家の解説、事典、博物館・図書館の解説、出版社・報道機関の資料）、⑤一般的な参考資料（Wikipedia
          など）に分けて扱います。公式資料は作品の設定の根拠として使い、神話や歴史の内容の根拠にはしません。また、神話や人物を伝える資料があることは、作品がその資料を参照したことの根拠にはならないため、制作者が明言していない関係は「考察」として示します。Wikipedia
          は調べものの入口として使うことはありますが、重要な事実の根拠として単独では使いません。原資料を確認できていない場合は、本文でその旨を明記し、断定を避けます。
        </p>
        <p>
          古典文献の成立年代には諸説あるものが多いため、年代は目安として「頃」「諸説あり」と表記します。
          利用している資料の一覧は
          <Link href={paths.references()}>参考文献・情報源</Link>
          にまとめています。
        </p>
      </Section>

      <Section title="確認状況の表示" id="verification">
        <p>
          「本文の根拠」の一覧では、主張ごとの確認状況を次のように扱っています。確認済み以外のものには、ラベルを表示します。
        </p>
        <ul>
          <li>
            <strong>確認済み</strong>
            ：信頼できる出典を確認し、その出典の該当箇所が主張を直接裏付けているもの。Wikipedia
            に書かれていることや、出典が存在することだけでは確認済みにしません。
          </li>
          <li>
            <strong>一部確認</strong>
            ：主張の一部は確認できたが、全体を裏付けるには不足があるもの。原資料が未確認で、一般的な参考資料でのみ確認したものも含みます。確認できていない範囲を注記します。
          </li>
          <li>
            <strong>諸説あり</strong>
            ：資料によって説明が異なるもの、学術的に見解が分かれているもの。代表的な説と異説を区別して紹介します。
          </li>
          <li>
            <strong>未確認</strong>
            ：出典が未確認のもの。未確認の主張は公開しません。
          </li>
        </ul>
        <p>
          編集部の解釈は「EDITORIAL（筆者の考察）」のラベルで示し、史実や原典の内容としては扱いません。
        </p>
      </Section>

      <Section title="画像・著作権" id="images">
        <ul>
          <li>
            アニメ・漫画の公式画像、書籍・論文の図版を無断で転載しません。
          </li>
          <li>
            パブリックドメインの美術作品や、利用許諾を得た画像を優先して使用します。
          </li>
          <li>
            画像ごとに出典・作者・ライセンス・クレジットを管理し、表示します。
          </li>
          <li>
            AI生成画像を使用する場合は、その旨を明記し、実在の史料・作品と誤認されないようにします。
          </li>
        </ul>
      </Section>

      <Section title="セリフの引用・ネタバレ" id="quotations">
        <ul>
          <li>
            作品のセリフは、元ネタの解説に必要な短い範囲に限って引用し、話し手と作品での該当箇所を示します。セリフだけを集めて掲載することはしません。
          </li>
          <li>
            セリフを「」で原文どおりに引用するのは、作品本編で一字一句を確認できた場合だけです。確認できていないセリフは要旨で紹介し、その旨を記します。
          </li>
          <li>
            セリフや出来事の元ネタを制作者が明言していない場合は、断定せず「考察」として示します。
          </li>
          <li>
            物語の結末や重要な展開に触れるページでは、冒頭にネタバレの範囲を示します。
          </li>
        </ul>
      </Section>

      <Section title="訂正について" id="corrections">
        <p>
          記事の誤りが判明した場合は、速やかに訂正し、記事の更新日を改めます。内容に関するご指摘は
          <Link href={`${paths.about()}#contact`}>運営者情報</Link>
          のお問い合わせ先までお寄せください。
        </p>
      </Section>
    </div>
  </>
)

export default Page
