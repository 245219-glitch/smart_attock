const base = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" };

export const Icons = {
  history: (p) => <svg {...base} {...p}><path d="M3 21h18M5 21V10M19 21V10M9 21v-6a3 3 0 0 1 6 0v6M3 10l9-6 9 6" /></svg>,
  nature: (p) => <svg {...base} {...p}><path d="M12 21v-8M12 13c-4 0-7-3-7-8 5 0 7 3 7 8zM12 15c3 0 6-2 6-6-4 0-6 2-6 6z" /></svg>,
  photography: (p) => <svg {...base} {...p}><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>,
  clock: (p) => <svg {...base} {...p}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>,
  car: (p) => <svg {...base} {...p}><path d="M5 16V11l2-5h10l2 5v5M3 16h18v3H3zM7 13h.01M17 13h.01" /></svg>,
  pin: (p) => <svg {...base} {...p}><path d="M12 21s7-6.2 7-11a7 7 0 0 0-14 0c0 4.8 7 11 7 11z" /><circle cx="12" cy="10" r="2.5" /></svg>,
  hourglass: (p) => <svg {...base} {...p}><path d="M6 3h12M6 21h12M7 3c0 5 5 5 5 9s-5 4-5 9M17 3c0 5-5 5-5 9s5 4 5 9" /></svg>,
  flag: (p) => <svg {...base} {...p}><path d="M5 21V4M5 4h11l-2 4 2 4H5" /></svg>,
  save: (p) => <svg {...base} {...p}><path d="M5 3h11l3 3v15H5zM8 3v5h7V3M8 21v-7h8v7" /></svg>,
  trash: (p) => <svg {...base} {...p}><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></svg>,
  star: (p) => <svg {...base} {...p}><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" /></svg>,
  route: (p) => <svg {...base} {...p}><circle cx="6" cy="19" r="2" /><circle cx="18" cy="5" r="2" /><path d="M8 19h7a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h7" /></svg>,
  spark: (p) => <svg {...base} {...p}><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M18 6l-2.5 2.5M8.5 15.5L6 18" /></svg>,
  religious: (p) => <svg {...base} {...p}><path d="M4 21h16M6 21v-8h12v8M12 3c-3 3-5 5-5 8h10c0-3-2-5-5-8zM10 21v-4h4v4" /></svg>,
  family: (p) => <svg {...base} {...p}><circle cx="8" cy="6" r="2.5" /><circle cx="16.5" cy="8.5" r="2" /><path d="M4 21v-6a4 4 0 0 1 8 0v6M13 21v-4a3.5 3.5 0 0 1 7 0v4" /></svg>,
  adventure: (p) => <svg {...base} {...p}><path d="M3 20l6-11 4 6 3-4 5 9zM9 9l2-4 2 4" /></svg>,
  food: (p) => <svg {...base} {...p}><path d="M4 11h16a8 8 0 0 1-16 0zM8 7c0-2 2-2 2-4M12 7c0-2 2-2 2-4M16 7c0-2 2-2 2-4" /></svg>,
  block: (p) => <svg {...base} {...p}><circle cx="12" cy="12" r="9" /><path d="M6 6l12 12" /></svg>,
};
