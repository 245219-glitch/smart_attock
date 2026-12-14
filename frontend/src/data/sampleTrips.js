// data/sampleTrips.js - ready-made trips shown on the home page.
// Each `request` is exactly what the planner form sends to /api/plan.

export const SAMPLE_TRIPS = [
  {
    id: "taxila",
    title: "Taxila heritage day",
    blurb: "Gandhara museum, an Indo-Greek city and a hilltop monastery, ending in a Mughal garden.",
    tags: ["history", "photography"],
    request: { start: "Wah Cantt", depart: "09:00", hours: 8, interests: ["history", "photography"],
      places: ["Taxila Museum", "Sirkap", "Dharmarajika Stupa", "Jaulian Monastery", "Wah Garden"] },
  },
  {
    id: "attock",
    title: "Attock rivers and forts",
    blurb: "Where the Kabul meets the Indus: Akbar's fort, the old railway town and a riverside park.",
    tags: ["history", "nature"],
    request: { start: "Attock City", depart: "09:00", hours: 7, interests: ["history", "nature"],
      places: ["Attock Fort", "Attock Khurd", "Kund Park", "Begum Ki Sarai"] },
  },
  {
    id: "family",
    title: "Islamabad family day",
    blurb: "Monuments, a folk museum and a hilltop view. One hill road is closed, so watch the detour.",
    tags: ["family", "nature"],
    request: { start: "Islamabad", depart: "10:00", hours: 8, interests: ["family", "nature"],
      places: ["Pakistan Monument", "Lok Virsa Museum", "Daman-e-Koh", "Ayub National Park"] },
  },
  {
    id: "food",
    title: "Bazaars and food",
    blurb: "Rawalpindi's old bazaar, dinner in Saidpur Village and the national mosque at dusk.",
    tags: ["food", "photography"],
    request: { start: "Rawalpindi", depart: "11:00", hours: 9, interests: ["food", "photography"],
      places: ["Raja Bazaar", "Saidpur Village", "Faisal Mosque", "Hazro Bazaar"] },
  },
  {
    id: "adventure",
    title: "Hills, caves and water",
    blurb: "An early Margalla hike, Buddhist caves and an afternoon at Khanpur Dam.",
    tags: ["adventure", "nature"],
    request: { start: "Islamabad", depart: "07:00", hours: 11, interests: ["adventure", "nature"],
      places: ["Margalla Trail 3", "Shah Allah Ditta Caves", "Khanpur Dam", "Jaulian Monastery"] },
  },
  {
    id: "closed",
    title: "The closed-road challenge",
    blurb: "A pilgrimage day where one shrine has no open road. See how the planner explains it.",
    tags: ["religious", "history"],
    request: { start: "Attock City", depart: "08:00", hours: 10, interests: ["religious", "history"],
      places: ["Makhad Sharif", "Panja Sahib", "Faisal Mosque"] },
  },
];
