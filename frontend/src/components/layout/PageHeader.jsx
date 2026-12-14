/** Title band at the top of every inner page, with a jaali (lattice) pattern and river lines. */
export default function PageHeader({ eyebrow, title, children, aside }) {
  return (
    <header className="page-head">
      <svg className="jaali" aria-hidden="true">
        <defs>
          <pattern id="jaali" width="56" height="56" patternUnits="userSpaceOnUse">
            <path d="M28 4l24 24-24 24L4 28z M28 16l12 12-12 12-12-12z" fill="none" stroke="currentColor" strokeWidth="1.2" />
            <circle cx="28" cy="28" r="2.4" fill="currentColor" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#jaali)" />
      </svg>
      <svg className="head-rivers" viewBox="0 0 1440 120" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 80 C 240 40, 480 120, 720 80 S 1200 40, 1440 80" fill="none" stroke="#5E6C37" strokeWidth="3" />
        <path d="M0 96 C 240 56, 480 136, 720 96 S 1200 56, 1440 96" fill="none" stroke="#1E6AA0" strokeWidth="3" />
      </svg>
      <div className="page-head-inner">
        <div>
          {eyebrow && <p className="eyebrow">{eyebrow}</p>}
          <h1>{title}</h1>
          {children && <p className="page-lead">{children}</p>}
        </div>
        {aside}
      </div>
    </header>
  );
}
