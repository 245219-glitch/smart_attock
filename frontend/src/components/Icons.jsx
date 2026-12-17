const base = { viewBox: "0 0 24 24", width: 20, height: 20, fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true };
const icon = (body) => (props) => <svg {...base} {...props}>{body}</svg>;

export const Icons = {
  history: icon(<path d="M3 21h18M5 21V10M19 21V10M9 21v-6a3 3 0 0 1 6 0v6M3 10l9-6 9 6" />),
  nature: icon(<path d="M12 21v-8M12 13c-4 0-7-3-7-8 5 0 7 3 7 8zM12 15c3 0 6-2 6-6-4 0-6 2-6 6z" />),
  photography: icon(<><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></>),
  religious: icon(<path d="M4 21V12c0-4 4-5 8-9 4 4 8 5 8 9v9zM9 21v-4a3 3 0 0 1 6 0v4" />),
  family: icon(<><circle cx="8" cy="7" r="3" /><circle cx="17" cy="10" r="2.3" /><path d="M3 20v-3a5 5 0 0 1 10 0v3M14.5 20v-2.500a3 3 0 0 1 6 0V20" /></>),
  adventure: icon(<path d="M3 20l6-11 4 6 2-3 6 8zM9 9V4l4 1.500L9 7" />),
  food: icon(<path d="M4 11h16a8 8 0 0 1-16 0zM8 7c0-2 1.500-2 1.500-4M13 7c0-2 1.500-2 1.500-4M8 21h8" />),
  save: icon(<path d="M5 3h11l3 3v15H5zM8 3v5h7V3M8 21v-7h8v7" />),
  star: icon(<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.500l6.100-.9z" />),
  sun: icon(<><circle cx="12" cy="12" r="4.500" /><path d="M12 2v2.500M12 19.500V22M2 12h2.500M19.500 12H22M5 5l1.700 1.700M17.300 17.300L19 19M19 5l-1.700 1.700M6.700 17.300L5 19" /></>),
  moon: icon(<path d="M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500z" />),
  gear: icon(<><path d="M4 7h9M19 7h1M4 17h1M11 17h9" /><circle cx="16" cy="7" r="2.500" /><circle cx="8" cy="17" r="2.500" /></>),
  home: icon(<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z" />),
  planner: icon(<><circle cx="6" cy="19" r="2" /><circle cx="18" cy="5" r="2" /><path d="M8 19h7a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h7" /></>),
  lab: icon(<><circle cx="5" cy="6" r="2" /><circle cx="19" cy="6" r="2" /><circle cx="12" cy="18" r="2" /><path d="M7 6h10M6 8l5 8M18 8l-5 8" /></>),
  trips: icon(<path d="M6 3h12v18l-6-4-6 4z" />),
  places: icon(<><path d="M12 21s7-6.200 7-11a7 7 0 0 0-14 0c0 4.800 7 11 7 11z" /><circle cx="12" cy="10" r="2.500" /></>),
};
