// photos.js - freely licensed photos from Wikimedia Commons, with the credit each licence requires.
// The page shows public/photos/<slug>.jpg. `npm run photos` downloads any that are missing.
const p = (slug, file, by, licence, alt) => ({ slug, file, by, licence, alt });

export const PHOTOS = {
  "Attock Fort": p("attock-fort", "Attock Fort During Sunset.jpg", "Mahnoorraja", "CC BY-SA 3.0"),
  "Attock Khurd": p("attock-khurd", "Attock Khurd Railway Station 1.jpg", "Fahads1982", "CC BY-SA 4.0"),
  "Kund Park": p("kund-park", "PkKabulIndus2.jpg", "Ziegler175", "CC BY-SA 3.0"),
  "Hasan Abdal": p("hasan-abdal", "Lalarukh Tomb 01.JPG", "Ab basit007", "CC BY-SA 4.0"),
  "Wah Garden": p("wah-garden", "Mughal Garden Wah.JPG", "Hasan Ahmad", "CC BY-SA 3.0"),
  "Taxila Museum": p("taxila-museum", "Taxila Musemum.JPG", "Maztek", "CC BY-SA 3.0"),
  "Sirkap Ruins": p("sirkap-ruins", "Double-Headed Eagle Stupa at Sirkap 08.jpg", "Author not stated", "CC BY-SA 1.0"),
  "Dharmarajika Stupa": p("dharmarajika-stupa", "Dharmarajika stupa & Monastery Taxila.jpg", "Mhtoori", "CC BY-SA 4.0"),
  "Khanpur Dam": p("khanpur-dam", "Khanpur Lake and Dam WP 001543.jpg", "M.bilalkhan7007", "CC BY-SA 4.0"),
  "Tarbela Dam": p("tarbela-dam", "Tarbela Dam 4.jpg", "Tanveer1995", "CC BY-SA 3.0"),
  "Begum Ki Sarai": p("begum-ki-sarai", "Begum ki Sarai 01.jpg", "Vet Hassnain Khan", "CC BY-SA 4.0"),
  "Panja Sahib": p("panja-sahib", "PanjaSahibHasanAbdal.jpg", "Muhammad Imran Saeed", "CC BY 2.0"),
  "Jaulian Monastery": p("jaulian-monastery", "Jaulian Monastery (9874789).jpg", "Guilhem Vellut", "CC BY 2.0"),
  "Golra Railway Museum": p("golra-railway-museum", "Train exhibit at Golra Sharif Railway Museum 4.jpg", "Ali Mujtaba", "CC BY-SA 4.0"),
  "Faisal Mosque": p("faisal-mosque", "Faisal Mosque and Margalla Hills.jpg", "Ahmed Iftikhar Sarmad", "CC BY-SA 4.0"),
  "Daman-e-Koh": p("daman-e-koh", "Daman e Koh - panoramio.jpg", "Najamuddin Shahwani", "CC BY 3.0"),
  "Saidpur Village": p("saidpur-village", "Saidpur Village View.jpg", "a8junea", "CC BY-SA 3.0"),
  "Margalla Trail 3": p("margalla-trail", "Trail 5, Margalla Hills,Islamabad.jpg", "Fahmad432", "CC BY-SA 4.0"),
  "Pakistan Monument": p("pakistan-monument", "Pakistan Monument, Islamabad - evening view.jpg", "Adeel Yousuf", "CC BY-SA 4.0"),
  "Lok Virsa Museum": p("lok-virsa-museum", "Islamabad Lok Virsa Museum exterior 03.jpg", "Ymblanter", "CC BY-SA 4.0"),
  "Raja Bazaar": p("raja-bazaar", "BALKONI.JPG", "Bushra nusrat", "CC BY-SA 4.0"),
  "Ayub National Park": p("ayub-national-park", "Zulqarnain - Ayub National Park Rawalpindi.jpg", "Zulqarnain.ml", "CC BY-SA 4.0"),
};

// No suitable free photo was found for these. Save your own in public/photos under these names.
// If someone else took the photo, get permission and add it to PHOTOS above with their name and licence.
export const OWN_PHOTOS = {
  "Hazro Bazaar": { slug: "hazro-bazaar" },
  "Makhad Sharif": { slug: "makhad-sharif" },
  "Shah Allah Ditta Caves": { slug: "shah-allah-ditta-caves" },
};

export const HERO = { ...PHOTOS["Wah Garden"], slug: "hero" };

const name = (file) => encodeURIComponent(file.replaceAll(" ", "_"));
export const remoteUrl = (photo, width) => `https://commons.wikimedia.org/wiki/Special:FilePath/${name(photo.file)}?width=${width}`;
export const pageUrl = (photo) => `https://commons.wikimedia.org/wiki/File:${name(photo.file)}`;
export const licenceUrl = (licence) => {
  const [, kind, version] = /^CC (BY(?:-SA)?) (\d\.\d)$/.exec(licence);
  return `https://creativecommons.org/licenses/${kind.toLowerCase()}/${version}/`;
};
