// Where each point sits on the painted map: [x, y, label side]. Hand-placed like a metro map,
// so crowded areas (Attock Khurd, Taxila, Islamabad) are readable. Not to scale.
export const VIEW = { w: 1240, h: 660 };
const SPOTS = {
  "Kund Park": [92, 92, "b"], "Attock Khurd": [262, 84, "r"], "Attock Bridge Jct": [214, 172, "l"], "Attock Fort": [318, 148, "r"],
  "Begum Ki Sarai": [312, 226, "b"], "Attock City": [222, 372, "l"], "GT Road Jct": [452, 262, "t"],
  "Motorway Jct": [440, 332, "t"], "Village Road Jct": [446, 402, "b"], "Attock Interchange": [352, 476, "b"],
  "Burhan Interchange": [540, 482, "b"], "Hazro Jct": [424, 178, "l"], "Hazro Bazaar": [520, 190, "r"],
  "Ghazi Jct": [610, 128, "t"], "Tarbela Dam": [706, 62, "r"], "Haripur": [806, 128, "t"], "Hasan Abdal": [592, 326, "t"],
  "Panja Sahib": [640, 402, "b"], "Wah Garden": [694, 318, "t"], "Wah Cantt": [738, 252, "t"], "Taxila Jct": [776, 376, "b"],
  "Sirkap Ruins": [818, 284, "t"], "Taxila Museum": [868, 336, "r"], "Dharmarajika Stupa": [888, 388, "r"],
  "Jaulian Monastery": [944, 270, "r"], "Khanpur Dam": [918, 186, "r"], "Golra Mor": [902, 506, "b"],
  "Shah Allah Ditta Caves": [884, 452, "r"], "Golra Railway Museum": [826, 548, "b"], "Islamabad": [1010, 520, "b"],
  "Faisal Mosque": [1030, 440, "t"], "Margalla Jct": [1104, 462, "b"], "Daman-e-Koh": [1082, 372, "t"],
  "Saidpur Village": [1160, 396, "t"], "Margalla Trail 3": [1178, 446, "b"], "Pakistan Monument": [1106, 538, "t"],
  "Lok Virsa Museum": [1172, 566, "b"], "Faizabad": [1060, 584, "r"], "Rawalpindi": [1000, 612, "l"],
  "Raja Bazaar": [1074, 632, "r"], "Ayub National Park": [880, 626, "l"],
  "Fateh Jang": [664, 566, "b"], "Pindigheb": [404, 586, "b"], "Makhad Sharif": [190, 610, "r"],
};

/** Positions for every node. A node added later falls back to its real coordinates. */
export function place(nodes) {
  const out = {};
  for (const [name, n] of Object.entries(nodes)) {
    out[name] = SPOTS[name] || [
      Math.min(1200, Math.max(40, 60 + ((n.lng - 72.2) / 0.9) * 1120)),
      Math.min(620, Math.max(40, 60 + ((34.1 - n.lat) / 0.55) * 540)), "r"];
  }
  return out;
}
