/** Loading and error states used by every page. */
export function Loading({ text = "Loading…" }) {
  return <div className="status loading" role="status"><span className="spinner" aria-hidden="true" />{text}</div>;
}

export function ErrorBox({ children }) {
  return children ? <p className="status error" role="alert">{children}</p> : null;
}
