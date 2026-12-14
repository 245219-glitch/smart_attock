// PlaceArt - a small illustrated scene for a place, drawn from its main interest tag.
// No photos needed: each tag has its own palette and silhouette, and the place name
// nudges the sun and hills so two cards with the same tag still look different.

export const TAG_THEME = {
  history:     { sky: ["#F6C27A", "#C9773C"], far: "#B4652F", near: "#7A3E1D", sun: "#FFE3A8" },
  nature:      { sky: ["#BFE3C0", "#5E8C3A"], far: "#4F7A37", near: "#2F5D3A", sun: "#FFF4C7" },
  religious:   { sky: ["#9DB7F0", "#26449B"], far: "#2A3F86", near: "#14245A", sun: "#FFFFFF" },
  food:        { sky: ["#FFC98B", "#E0662B"], far: "#C4512A", near: "#8E2F17", sun: "#FFF0C2" },
  adventure:   { sky: ["#A8D8E0", "#2E6C7E"], far: "#2A5E6D", near: "#153A47", sun: "#FFFFFF" },
  family:      { sky: ["#BDE3FB", "#3F9BD6"], far: "#2C7DB6", near: "#1B5E8C", sun: "#FFE27A" },
  photography: { sky: ["#E7C3F0", "#7B4A8E"], far: "#5F3A73", near: "#3D2550", sun: "#FFE9F5" },
  // region scenes
  rivers:      { sky: ["#FFD9A0", "#D98B3A"], far: "#8C4E22", near: "#5A2E14", sun: "#FFF1CF" },
  stupa:       { sky: ["#F3D7B0", "#B5834E"], far: "#8E6236", near: "#5B3B1E", sun: "#FFF6E0" },
  capital:     { sky: ["#B6D3F2", "#3C6FB0"], far: "#2E5A8F", near: "#183A63", sun: "#FFFFFF" },
};

function hash(s = "") {
  let h = 7;
  for (let i = 0; i < s.length; i += 1) h = (h * 31 + s.charCodeAt(i)) % 9973;
  return h;
}

const SCENES = {
  history: (c) => (
    <g fill={c.near}>
      <path d="M0 180V128h18v-10h10v10h14v-10h10v10h14v-10h10v10h14v-10h10v10h18v52z" />
      <path d="M150 180v-70h-8v-12h8v-8h12v-8h20v8h12v8h8v12h-8v70z" />
      <path d="M210 180v-46h110v46z" />
      <path d="M226 180v-22a12 12 0 0 1 24 0v22zM262 180v-22a12 12 0 0 1 24 0v22z" fill={c.far} />
    </g>
  ),
  nature: (c) => (
    <g>
      <path d="M0 132C60 96 110 120 160 104s110-30 160 0v76H0z" fill={c.far} />
      <path d="M0 150c80-24 150 6 220-10s80-12 100-6v46H0z" fill={c.near} />
      <path d="M0 168c70-10 140 8 210-2s90-4 110 0v14H0z" fill="#7FB8D6" opacity=".85" />
      <g fill={c.near}><path d="M52 150l12-34 12 34z" /><path d="M70 152l10-26 10 26z" /><path d="M250 140l12-36 12 36z" /></g>
    </g>
  ),
  religious: (c) => (
    <g>
      <path d="M0 150c90-14 220-14 320 0v30H0z" fill={c.far} />
      <g fill={c.near}>
        <path d="M110 180v-44h100v44z" />
        <path d="M120 138c0-28 18-46 40-52 22 6 40 24 40 52z" />
        <path d="M157 86v-12h6v12z" />
        <path d="M84 180V92l4-14 4 14v88zM228 180V92l4-14 4 14v88z" />
      </g>
      <path d="M152 70a9 9 0 1 0 11-9 7 7 0 1 1-11 9z" fill={c.sun} />
    </g>
  ),
  food: (c) => (
    <g>
      <path d="M0 120h320v60H0z" fill={c.near} />
      {[0, 1, 2, 3, 4].map((i) => (
        <g key={i} transform={`translate(${i * 66 - 4} 0)`}>
          <path d="M6 120l6-26h52l6 26z" fill={i % 2 ? "#F0A21A" : "#FFF3DC"} />
          <path d="M6 120l6-26h9l-3 26zM30 120l2-26h10l2 26zM58 120l-3-26h9l6 26z" fill={c.far} opacity=".55" />
          <rect x="16" y="130" width="40" height="30" rx="4" fill={c.far} />
        </g>
      ))}
    </g>
  ),
  adventure: (c) => (
    <g>
      <path d="M0 180l70-96 40 44 60-82 70 96 40-30 40 68z" fill={c.far} />
      <path d="M170 46l18 25-10-6-8 10-8-10-10 6z" fill="#fff" opacity=".9" />
      <path d="M0 180l90-60 60 40 70-50 100 70z" fill={c.near} />
      <path d="M40 180c40-20 60-10 90-30s60-10 90-28" fill="none" stroke="#F0A21A" strokeWidth="3" strokeDasharray="6 6" />
    </g>
  ),
  family: (c) => (
    <g>
      <path d="M0 146c80-20 160-20 320 0v34H0z" fill={c.far} />
      <path d="M0 162c100-12 200-12 320 0v18H0z" fill={c.near} />
      <g fill={c.near}>
        <circle cx="62" cy="124" r="20" /><rect x="59" y="128" width="6" height="26" />
        <circle cx="262" cy="118" r="24" /><rect x="259" y="124" width="6" height="30" />
      </g>
      <g transform="translate(160 54)">
        <path d="M0 0c-14 0-22 12-22 24 0 14 16 24 22 30 6-6 22-16 22-30C22 12 14 0 0 0z" fill="#F0A21A" />
        <path d="M-4 56h8v8h-8z" fill="#7A3E1D" />
      </g>
    </g>
  ),
  photography: (c) => (
    <g>
      <path d="M0 140c60-30 120-10 180-24s100-6 140 4v60H0z" fill={c.far} />
      <path d="M0 160c90-14 200-6 320-4v24H0z" fill={c.near} />
      <g transform="translate(128 78)" fill="none" stroke="#fff" strokeWidth="5" strokeLinejoin="round" opacity=".9">
        <path d="M0 14h14l8-12h20l8 12h14v44H0z" /><circle cx="32" cy="36" r="13" />
      </g>
    </g>
  ),
};

SCENES.rivers = (c) => (
  <g>
    <path d="M0 128h320v52H0z" fill="#6E7F3C" />
    <path d="M150 128c22 0 30 10 40 22s20 30 14 30h116v-52z" fill="#2A7DB5" />
    <path d="M140 128c16 6 26 18 34 30s10 22 8 22h-22c2-10-6-24-20-52z" fill="#4F8A78" opacity=".85" />
    <g fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="2" strokeLinecap="round">
      <path d="M20 146c14-4 24 4 38 0M70 162c14-4 24 4 38 0M220 144c14-4 24 4 38 0M250 164c14-4 24 4 38 0" />
    </g>
    <g fill={c.near}>
      <path d="M0 132V88h14v-8h10v8h12v-8h10v8h12v-8h10v8h12v-8h10v8h14v44z" />
      <path d="M44 132v-22a10 10 0 0 1 20 0v22z" fill={c.far} />
      <path d="M118 132V70h-6V60h6v-6h10v-8h16v8h10v6h6v10h-6v62z" />
    </g>
    <path d="M190 122h120" stroke={c.near} strokeWidth="4" />
    {[200, 230, 260, 290].map((x) => <path key={x} d={`M${x} 122v10`} stroke={c.near} strokeWidth="3" />)}
  </g>
);
SCENES.stupa = (c) => (
  <g>
    <path d="M0 140c80-30 140-24 200-10s90 10 120 2v48H0z" fill={c.far} />
    <g fill={c.near}>
      <path d="M90 180v-18h140v18z" /><path d="M104 162v-14h112v14z" />
      <path d="M116 148c0-30 20-50 44-54 24 4 44 24 44 54z" />
      <path d="M150 94v-8h20v8z" /><path d="M158 86V58h4v28z" />
      <ellipse cx="160" cy="80" rx="15" ry="3.5" /><ellipse cx="160" cy="71" rx="11" ry="3" /><ellipse cx="160" cy="63" rx="7" ry="2.5" />
      <path d="M20 180v-30h40v30zM260 180v-24h44v24z" opacity=".7" />
    </g>
  </g>
);
SCENES.capital = (c) => (
  <g>
    <path d="M0 120c50-40 90-30 130-50s90-20 130 10 60 20 60 20v80H0z" fill={c.far} opacity=".8" />
    <path d="M0 150c80-14 220-14 320 0v30H0z" fill={c.near} />
    <g fill={c.near}>
      <path d="M128 150l32-46 32 46z" />
      <path d="M104 150V76l3-10 3 10v74zM210 150V76l3-10 3 10v74z" />
      <path d="M250 150v-30h8v-16h8v16h8v30z" opacity=".8" />
      <path d="M30 150v-22h10v-12h12v12h10v22z" opacity=".8" />
    </g>
  </g>
);

export default function PlaceArt({ tag = "nature", name = "", className = "place-art", title }) {
  const c = TAG_THEME[tag] || TAG_THEME.nature;
  const h = hash(name);
  const id = `pa-${tag}-${h}`;
  const sunX = 40 + (h % 240);
  const sunY = 34 + (h % 30);
  return (
    <svg className={className} viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" role={title ? "img" : undefined}
         aria-label={title} aria-hidden={title ? undefined : "true"}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c.sky[0]} /><stop offset="1" stopColor={c.sky[1]} />
        </linearGradient>
        <radialGradient id={id + "s"}><stop offset="0" stopColor={c.sun} stopOpacity=".9" /><stop offset="1" stopColor={c.sun} stopOpacity="0" /></radialGradient>
      </defs>
      <rect width="320" height="180" fill={`url(#${id})`} />
      <circle cx={sunX} cy={sunY} r="46" fill={`url(#${id}s)`} />
      <circle cx={sunX} cy={sunY} r="13" fill={c.sun} />
      <g transform={h % 2 ? "translate(320 0) scale(-1 1)" : undefined}>{(SCENES[tag] || SCENES.nature)(c)}</g>
    </svg>
  );
}
