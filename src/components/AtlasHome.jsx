import React from "react";
import { BookOpen } from "lucide-react";
import { entries,categories,getEntry } from "../data/gameData";
import { PAST_ITEM } from "../data/pasts";
import { FLOOR_EN } from "../data/enFields";
import { t,tr } from "./entryText";
import { ExhibitArt,SectionGlyph } from "../design/ArchiveArt";
import EntryCard from "./AtlasEntryCard";
export default function HomePage({ lang, searchSlot }) {
  const en = lang === "en";
  const king = getEntry("bullet-king");
  const featured = entries.slice(0, 6);
  return (
    <div className="home-page">
      <section className="atlas-cover" aria-labelledby="cover-title">
        <div className="cover-copy">
          <div className="edition"><BookOpen size={16} aria-hidden="true" />{en ? "Independent fan wiki" : "Неофициальная вики"}<span>PC · 2016</span></div>
          <h1 id="cover-title">Enter the<br/><span>Gungeon</span></h1>
          <p>{en ? "Find a weapon, prepare for a boss fight or trace a Gungeoneer’s past." : "Найдите нужное оружие, подготовьтесь к боссу или узнайте прошлое оружельца."}</p>
          {searchSlot}
          <div className="cover-links"><a href="#/weapons">{en ? "Browse guns" : "Открыть арсенал"}</a><a href="#/bosses">{en ? "Browse bosses" : "Все боссы"}</a></div>
        </div>
        <figure className="cover-plate">
          <a className="plate-link" href="#/bosses/bullet-king" tabIndex={-1} aria-hidden="true" aria-label={(en ? "Open entry: " : "Открыть запись: ") + t(king,"name",lang)}><ExhibitArt /></a>
          <figcaption><a href="#/bosses/bullet-king">{t(king,"name",lang)}</a><span>{tr(king.floor,FLOOR_EN,lang)}</span></figcaption>
        </figure>
      </section>
      <section className="atlas-directory" aria-labelledby="directory-title">
        <div className="directory-intro"><h2 id="directory-title">{en ? "The index" : "Указатель"}</h2><p>{en ? "Entries in the atlas:" : "Записей в атласе:"} <strong>{entries.length}</strong></p></div>
        <div className="cat-grid">
          {categories.map(c => <a key={c.id} className="cat-card" href={"#/"+c.id}>
            <span className="cat-icon"><SectionGlyph id={c.id} size={24}/></span>
            <span className="cat-name">{en ? c.labelEn : c.label}</span>
            <span className="cat-total" aria-label={en ? "Entries" : "Записей"}>{entries.filter(e=>e.category===c.id).length}</span>
          </a>)}
        </div>
      </section>
      <section className="guide-strip" aria-label={en ? "Special guides" : "Отдельные руководства"}>
        <h2>{en ? "Field notes" : "Полевые заметки"}</h2>
        <div className="guide-stories">
          <a href="#/pasts"><strong>{en ? "The Gungeoneers’ pasts" : "Прошлое оружельцев"}</strong><span>{en ? "Stories, fights and rewards" : "Истории, сражения и награды"}</span></a>
          <a href="#/bullet"><strong>{en ? PAST_ITEM.nameEn : PAST_ITEM.name}</strong><span>{en ? "Where to find the four parts" : "Где найти четыре детали"}</span></a>
          <a href="#/curses"><strong>{en ? "How curse works" : "Как работает проклятие"}</strong><span>{en ? "Enemies, chests and curse levels" : "Враги, сундуки и уровни проклятия"}</span></a>
        </div>
      </section>
      <section className="home-extracts">
        <div className="section-heading"><h2>{en ? "Boss dossiers" : "Досье боссов"}</h2><a href="#/bosses">{en ? "All bosses" : "Все боссы"}</a></div>
        <div className="featured-grid">{featured.map(e => <EntryCard key={e.id} entry={e} lang={lang}/>)}</div>
      </section>
    </div>
  );
}
