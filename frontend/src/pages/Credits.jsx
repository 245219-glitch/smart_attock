import { PageHead } from "../components/Layout";
import { useI18n } from "../i18n";
import { licenceUrl, pageUrl, PHOTOS } from "../photos";

export default function Credits() {
  const { t, name } = useI18n();
  return (
    <div className="page narrow">
      <PageHead title={t("credits.title")} sub={t("credits.sub")} />
      <div className="table-wrap" tabIndex={0} role="region" aria-label={t("credits.title")}>
        <table>
          <thead><tr><th>{t("credits.photo")}</th><th>{t("credits.by")}</th><th>{t("credits.licence")}</th></tr></thead>
          <tbody>{Object.entries(PHOTOS).map(([place, p]) => (
            <tr key={place}>
              <th scope="row"><a href={pageUrl(p)} target="_blank" rel="noreferrer">{name(place)}</a></th>
              <td><bdi>{p.by}</bdi></td>
              <td><a href={licenceUrl(p.licence)} target="_blank" rel="noreferrer"><bdi>{p.licence}</bdi></a></td>
            </tr>))}</tbody>
        </table>
      </div>
    </div>
  );
}
