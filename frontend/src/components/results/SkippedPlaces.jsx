import { skipKind } from "../../lib/labels";

export default function SkippedPlaces({ skipped }) {
  if (!skipped.length) return null;
  return (
    <section className="block skipped">
      <h3>Left out of this plan</h3>
      <ul className="skip-list">
        {skipped.map((item) => {
          const k = skipKind(item.reason);
          return (
            <li key={item.name}>
              <span className={"badge skip " + k.kind}>{k.label}</span>
              <span><strong>{item.name}. </strong>{item.reason}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
