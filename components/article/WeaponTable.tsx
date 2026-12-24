import { Link } from "@/components/common/Link"
import {
  getCharactersForWeapon,
  getFiguresByIds,
  getWeapons,
  getWorksByIds,
  weaponRowId,
  type WeaponUser,
} from "@/lib/content/repository"
import { weaponRelations } from "@/lib/content/schema"
import { paths } from "@/lib/site"

/** 武器に紐づくキャラクターの列挙（作品名つき。「使う武器」以外は関係も示す） */
export const WeaponUsers = ({ users }: { users: WeaponUser[] }) => (
  <>
    {users.map(({ character, relation }, i) => (
      <span key={character.id}>
        {i > 0 && "、"}
        <Link href={paths.character(character.slug)}>{character.name}</Link>
        （『{getWorksByIds([character.workId])[0]?.title}』
        {relation !== "wields" && ` ${weaponRelations[relation]}`}）
      </span>
    ))}
  </>
)

/** 武器 → 原典でゆかりの人物 → キャラクターの対応表（紐づくキャラクターがいる武器のみ） */
export const WeaponTable = () => {
  const rows = getWeapons()
    .map((weapon) => ({ weapon, users: getCharactersForWeapon(weapon) }))
    .filter((r) => r.users.length > 0)
  const caption = "神話の武器とキャラクターの対応"
  return (
    <figure className="t-table">
      <figcaption className="t-table__caption">{caption}</figcaption>
      <div className="t-table__scroll" role="region" aria-label={caption}>
        <table>
          <thead>
            <tr>
              <th scope="col">武器</th>
              <th scope="col">原典でゆかりの人物</th>
              <th scope="col">キャラクター</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ weapon, users }) => (
              <tr key={weapon.id} id={weaponRowId(weapon)}>
                <th scope="row">{weapon.name}</th>
                <td>
                  {getFiguresByIds(weapon.figureIds).map((f, i) => (
                    <span key={f.id}>
                      {i > 0 && "、"}
                      <Link href={paths.figure(f.slug)}>{f.name}</Link>
                    </span>
                  ))}
                </td>
                <td>
                  <WeaponUsers users={users} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  )
}
