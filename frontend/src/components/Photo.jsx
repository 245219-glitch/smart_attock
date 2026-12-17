import { useState } from "react";
import { HERO, OWN_PHOTOS, PHOTOS } from "../photos";
import { Icons } from "./Icons";

/** A place's photo from public/photos, or a plain tile with an icon when there is none.
    Nothing is fetched from another website, so a blocked or slow network cannot hold up the page. */
export default function Photo({ place, tag = "places", alt = "", hero = false }) {
  const photo = hero ? HERO : PHOTOS[place] || OWN_PHOTOS[place];
  const [missing, setMissing] = useState(false);
  const Icon = Icons[tag] || Icons.places;
  if (!photo || missing) return <span className="photo blank" aria-hidden="true"><Icon width="36" height="36" /></span>;
  return <img className="photo" src={`/photos/${photo.slug}.jpg`} alt={alt} loading={hero ? "eager" : "lazy"} decoding="async" onError={() => setMissing(true)} />;
}
