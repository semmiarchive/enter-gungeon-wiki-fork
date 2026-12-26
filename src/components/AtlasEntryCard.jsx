import React from "react";
import { Heart } from "lucide-react";
import { categoryNames,categoryNamesEn } from "../data/gameData";
import { RARITY_EN,TYPE_EN } from "../data/enFields";
import { t,tr } from "./entryText";
import { AccessibleArt } from "../media/accessibleArt";
export default function EntryCard({ entry, onFavorite, isFavorite, compact, lang = "ru" }) {
  const href = "#/" + entry.category + "/" + entry.id;
  const name = t(entry,"name",lang);
  const classification = tr(entry.rarity || entry.type, entry.rarity ? RARITY_EN : TYPE_EN, lang);
  return <article className={"entry-card" + (compact ? " compact" : "")}>
    <span className="entry-art" aria-hidden="true">{entry.image && <AccessibleArt src={entry.image} alt="" width="68" height="68" loading="lazy" decoding="async" onError={e=>{e.currentTarget.hidden=true;e.currentTarget.nextElementSibling.hidden=false}}/>}<span hidden={Boolean(entry.image)}>{entry.symbol || "•"}</span></span>
    <div className="entry-copy"><div className="entry-kind">{classification || (lang === "en" ? categoryNamesEn : categoryNames)[entry.category]}</div>
      <h3><a className="entry-title-link" href={href}>{name}</a></h3><p>{t(entry,"summary",lang)}</p></div>
    {onFavorite && <button className={"card-fav" + (isFavorite ? " on" : "")} onClick={onFavorite} aria-pressed={isFavorite} aria-label={(lang === "en" ? "Favorite: " : "Избранное: ") + name}><Heart size={17} fill={isFavorite ? "currentColor" : "none"}/></button>}
  </article>;
}
