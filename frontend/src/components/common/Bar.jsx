/** A number with a small horizontal bar, scaled to `max`. */
export default function Bar({ value, max, tone = "lapis", suffix = "" }) {
  const pct = max ? Math.max(3, Math.round((value / max) * 100)) : 0;
  return (
    <span className="bar-cell">
      <span className="bar-track"><span className={"bar-fill " + tone} style={{ width: pct + "%" }} /></span>
      <span className="bar-value">{value}{suffix}</span>
    </span>
  );
}
