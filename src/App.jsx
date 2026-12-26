import HomePage from "./components/AtlasHome";
import EntryCard from "./components/AtlasEntryCard";
import { t,tl,tr } from "./components/entryText";
import { AccessibleArt } from "./media/accessibleArt";
import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Search, Heart, Menu, X, ChevronRight, ChevronDown, ArrowLeft, BookOpen, Info } from "lucide-react";
import { categories, categoryNames, categoryNamesEn, entries, getEntry } from "./data/gameData";
import { TYPE_EN, RARITY_EN, FLOOR_EN } from "./data/enFields";
import { BOSS_LORE } from "./data/bossLore";
import { NPC_LORE } from "./data/npcLore";
import AtlasDialog from "./components/AtlasDialog";
import { SectionGlyph } from "./design/ArchiveArt";
const CursesPage = lazy(()=>import("./components/CursesPage"));
const PastsPage = lazy(()=>import("./components/PastsPage"));
const BulletPage = lazy(()=>import("./components/BulletPage"));
import { PAST_ITEM, PAST_INFO } from "./data/pasts";

const CategoryGlyph = SectionGlyph;
const searchableText = e => [e.name, e.en, e.summary, e.summaryEn, categoryNames[e.category], categoryNamesEn[e.category]].filter(Boolean).join(" ").toLowerCase();

const writeStore = (key, value) => {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Storage is optional. */ }
};
const readStore = (key, fallback) => {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
};

// --- Item mentions inside tactics text (clickable chips with mini image) ---
const MENTION_VARIANTS = (() => {
  const list = [];
  for (const e of entries) {
    if (e.category === "bosses") continue;
    if (e.id === "bullet") continue; // «Пуля» — слишком общее слово; не чипить упоминания Пули, убивающей прошлое
    const names = new Set();
    if (e.name && e.name.length >= 4) names.add(e.name);
    if (e.en && e.en.length >= 4) names.add(e.en);
    if (Array.isArray(e.aliases)) for (const a of e.aliases) if (a.length >= 4) names.add(a);
    for (const n of names) list.push({ entry: e, text: n });
  }
  list.sort((a, b) => b.text.length - a.text.length);
  return list;
})();
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const MENTION_RE = MENTION_VARIANTS.length
  ? new RegExp("(?<![A-Za-zА-Яа-яЁё])(" + MENTION_VARIANTS.map(v => escapeRe(v.text)).join("|") + ")(?![A-Za-zА-Яа-яЁё])", "gi")
  : null;

function MentionText({ text, lang, onMention }) {
  if (!MENTION_RE || !text) return <>{text}</>;
  const nodes = [];
  let last = 0, m, k = 0;
  MENTION_RE.lastIndex = 0;
  while ((m = MENTION_RE.exec(text)) !== null) {
    if (m.index > last) nodes.push(text.slice(last, m.index));
    const found = MENTION_VARIANTS.find(v => v.text.toLowerCase() === m[0].toLowerCase());
    if (found) {
      nodes.push(
        <button key={k++} type="button" className="mention-chip"
          title={found.entry.en || found.entry.name}
          onClick={() => onMention(found.entry)}>
          {found.entry.image
            ? <AccessibleArt src={found.entry.image} alt="" onError={e => { e.target.style.display = "none"; }} />
            : <span className="mention-sym">{found.entry.symbol || "•"}</span>}
          <span>{t(found.entry, "name", lang)}</span>
        </button>
      );
    } else {
      nodes.push(m[0]);
    }
    last = m.index + m[0].length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return <>{nodes}</>;
}

function App() {
  const [route, setRoute] = useState(window.location.hash.replace("#", "") || "/");
  const [lang, setLang] = useState(() => { const v = readStore("gungeon-lang", "ru"); return v === "en" ? "en" : "ru"; });
  const [favorites, setFavorites] = useState(() => {
    const saved = readStore("gungeon-favorites", []);
    return Array.isArray(saved) ? [...new Set(saved.filter(id => typeof id === "string" && getEntry(id)))] : [];
  });
  const [query, setQuery] = useState("");
  const [resultsOpen,setResultsOpen] = useState(false);
  const searchBox = useRef(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [filter, setFilter] = useState("Все");
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [favOpen, setFavOpen] = useState(false);
  const [dropCat, setDropCat] = useState(null);
  const [dropTab, setDropTab] = useState("chest");
  const [mention, setMention] = useState(null);
  const searchRef = useRef(null);
  const overlayTrigger = useRef(null);
  const mainRef = useRef(null);
  const routeFocusPending = useRef(false);
  useEffect(()=>{
    if(routeFocusPending.current){ routeFocusPending.current=false; mainRef.current?.focus({preventScroll:true}); }
  },[route]);
  useEffect(()=>{
    if(favOpen || dropCat){
      const panel=document.getElementById(favOpen?"favorites-panel":"nav-drop-panel");
      (panel?.querySelector(favOpen ? ".fav-item, .fav-panel-head button" : "button,a") || panel)?.focus({preventScroll:true});
    }
  },[favOpen,dropCat]);
  const activatePanel = (event, update) => { overlayTrigger.current = event.currentTarget; setResultsOpen(false); update(); };
  const dismiss = () => {
    setMention(null); setFavOpen(false); setDropCat(null); setMobileOpen(false);
    overlayTrigger.current?.focus();
  };
  useEffect(() => {
    function shortcuts(event) {
      if (event.defaultPrevented) return;
      if (event.key === "Escape") {
        if (resultsOpen && query) { searchRef.current?.focus(); setResultsOpen(false); }
        else if (dropCat) { setDropCat(null); overlayTrigger.current?.focus(); }
        else if (favOpen || mobileOpen || mention) dismiss();
        else if (query) { setQuery(""); searchRef.current?.focus(); }
      }
      const editing = event.target instanceof Element && event.target.closest("input,textarea,select,[contenteditable=true]");
      if (!document.querySelector("dialog[open]") && event.key === "/" && !editing && !event.metaKey && !event.ctrlKey && !event.altKey && !mention) {
        event.preventDefault(); setDropCat(null); setFavOpen(false); setMobileOpen(false); setResultsOpen(true); searchRef.current?.focus();
      }
    }
    window.addEventListener("keydown", shortcuts);
    return () => window.removeEventListener("keydown", shortcuts);
  }, [dropCat, favOpen, mobileOpen, mention, query, resultsOpen]);

  useEffect(() => {
    const onHash = () => { setResultsOpen(false); routeFocusPending.current=true; setRoute(window.location.hash.replace("#", "") || "/"); setMobileOpen(false); setFavOpen(false); setDropCat(null); setMention(null); window.scrollTo(0,0); };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  useEffect(() => { document.documentElement.lang = lang; writeStore("gungeon-lang", lang); }, [lang]);
  useEffect(() => { writeStore("gungeon-favorites", favorites); }, [favorites]);

  const go = (path) => { setResultsOpen(false); window.location.hash = path; setMobileOpen(false); setFavOpen(false); setDropCat(null); };
  const toggleFavorite = (id) => setFavorites(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  const visibleEntries = entries;
  const allMatches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return visibleEntries.filter(e =>
      searchableText(e).includes(q)
    );
  }, [query, visibleEntries]);

  const searchResults=allMatches.slice(0,10);
  const parts = route.split("/").filter(Boolean);
  const isDetail = parts.length === 2;
  const candidate = isDetail && parts[0] !== "pasts" ? getEntry(parts[1]) : null;
  const entry = candidate?.category === parts[0] ? candidate : null;
  const section = parts[0] || "";
  const category = categories.find(c => c.id === section);
  const currentList = category ? visibleEntries.filter(e => e.category === category.id) : [];
  const filteredList = currentList.filter(e => {
    const matchFilter = filter === "Все" || e.rarity === filter || e.type === filter;
    const matchFavorite = !onlyFavorites || favorites.includes(e.id);
    const q = query.trim().toLowerCase();
    const matchQuery = !q || searchableText(e).includes(q);
    return matchFilter && matchFavorite && matchQuery;
  });

  useEffect(() => { setFilter("Все"); setOnlyFavorites(false); }, [route]);

  const catLabel = (c) => lang === "en" ? (c.labelEn || c.label) : c.label;

  useEffect(()=>{
    const en=lang==="en";
    const title=entry ? t(entry,"name",lang) : section==="pasts" && parts.length<=2 ? (isDetail ? ((en?PAST_INFO[parts[1]]?.bossEn:PAST_INFO[parts[1]]?.boss)||(en?"Past not found":"Прошлое не найдено")) : (en?"Pasts":"Прошлое")) : section==="bullet" && parts.length===1 ? (en?PAST_ITEM.nameEn:PAST_ITEM.name) : category && parts.length===1 ? catLabel(category) : section ? (en?"Entry not found":"Запись не найдена") : (en?"Field atlas":"Полевой атлас");
    document.title=title+" · Enter the Gungeon";
  },[route,lang]);
  useEffect(()=>{
    if(!(favOpen||dropCat||mobileOpen||resultsOpen))return;
    const check=e=>{
      if(!searchBox.current?.contains(e.target))setResultsOpen(false);
      if(!e.target.closest?.(".fav-panel,.header-fav"))setFavOpen(false);
      if(!e.target.closest?.(".nav-drop-panel,.nav-drop-btn"))setDropCat(null);
      if(!e.target.closest?.(".mobile-nav,.mobile-menu,.nav-drop-panel"))setMobileOpen(false);
    };
    document.addEventListener("pointerdown",check);
    return ()=>document.removeEventListener("pointerdown",check);
  },[favOpen,dropCat,mobileOpen,resultsOpen]);
  const nav = (
    <>
      <a className={`nav-link ${route === "/" ? "active" : ""}`} href="#/" aria-current={route==="/"?"page":undefined}>{lang === "en" ? "Home" : "Главная"}</a>
      {categories.map(c => c.dropLabel ? (
        <span key={c.id} className="nav-pair"><a className={"nav-link"+(section===c.id?" active":"")} href={"#/"+c.id} aria-current={section===c.id?(isDetail?"location":"page"):undefined}>{catLabel(c)}</a><button type="button" aria-label={(lang==="en"?"Preview: ":"Обзор: ")+catLabel(c)}
          className={`nav-link nav-drop-btn ${section === c.id ? "active" : ""}${dropCat === c.id ? " open" : ""}`}
          aria-expanded={dropCat === c.id}
          aria-controls={dropCat === c.id ? "nav-drop-panel" : undefined}
          onClick={event => activatePanel(event, () => { setFavOpen(false); setDropCat(v => v === c.id ? null : c.id); })}
        >
          <ChevronDown size={13} className="nav-drop-caret" />
        </button></span>
      ) : (
        <a key={c.id} className={`nav-link ${section === c.id ? "active" : ""}`} href={`#/${c.id}`} aria-current={section===c.id?(isDetail?"location":"page"):undefined}>{catLabel(c)}</a>
      ))}
    </>
  );

  const searchSlot = (<div className="global-search-wrap" ref={searchBox} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setResultsOpen(false)}} onKeyDown={e=>{
      if(e.key!=="ArrowDown"&&e.key!=="ArrowUp")return;
      const rows=Array.from(searchBox.current.querySelectorAll(".search-result")); if(!rows.length)return;
      e.preventDefault(); const pos=rows.indexOf(document.activeElement); const next=pos<0?(e.key==="ArrowDown"?0:rows.length-1):(pos+(e.key==="ArrowDown"?1:-1)+rows.length)%rows.length;rows[next]?.focus();
    }}>
          <div className="global-search" onClick={e=>{if(!e.target.closest("button"))searchRef.current?.focus();}}>
            <Search size={18} />
            <input
              ref={searchRef}
              type="text"
              role="searchbox"
              aria-label={lang === "en" ? "Search the wiki" : "Поиск по справочнику"}
              value={query}
              onChange={e => {setQuery(e.target.value); setResultsOpen(true)}} onFocus={()=>setResultsOpen(true)}
              placeholder={lang === "en" ? "Find an entry…" : "Найти запись…"}
            />
            <kbd aria-hidden="true">/</kbd>
            {query && <button type="button" className="clear-search" aria-label={lang === "en" ? "Clear search" : "Очистить поиск"} onClick={() => { setQuery(""); searchRef.current?.focus(); }}><X size={15} /></button>}
          </div>
          {query.trim() && resultsOpen && (
            <div className="search-popover">
              <div className="search-heading">
                {lang === "en" ? "Search results" : "Результаты поиска"} <span aria-live="polite">{searchResults.length < allMatches.length ? (lang==="en"?"Showing ":"Показано ")+searchResults.length+(lang==="en"?" of ":" из ")+allMatches.length : allMatches.length}</span>
              </div>
              {searchResults.length ? searchResults.map(e => (
                <button className="search-result" key={e.id} onClick={() => { go(`/${e.category}/${e.id}`); setQuery(""); }}>
                  {e.image ? <AccessibleArt className="mini-img" src={e.image} alt="" loading="lazy" /> : <span className={`mini-symbol ${e.accent}`}>{e.symbol}</span>}
                  <span>
                    <b>{t(e, "name", lang)}</b>
                    <small>{(lang === "en" ? categoryNamesEn : categoryNames)[e.category]} · {t(e, "summary", lang)}</small>
                  </span>
                  <ChevronRight size={16} />
                </button>
              )) : (
                <div className="no-search">{lang === "en" ? "No matches. Try a Russian or English name." : "Ничего не найдено. Проверьте название на русском или английском."}</div>
              )}
            </div>
          )}
        </div>);
  const favEntries = favorites.map(id => getEntry(id)).filter(Boolean);

  return (
    <div className="app-shell">
      <a className="skip-link" href="#wiki-content" onClick={event => { event.preventDefault(); mainRef.current?.focus(); }}>{lang === "en" ? "Skip to content" : "Перейти к содержанию"}</a>
      <header className="header">
        <a href="#/" className="brand">
          <span className="brand-mark"><BookOpen size={25} aria-hidden="true"/></span>
          <span className="brand-name">Gungeon<span>{lang === "en" ? "Field atlas" : "Полевой атлас"}</span></span>
        </a>
        <nav className="desktop-nav" aria-label={lang === "en" ? "Sections" : "Разделы"}>{nav}</nav>
        <div className="header-actions">
          <div className="mode-switch" role="group" aria-label={lang === "en" ? "Language" : "Язык"}>
            <button type="button" lang="ru" aria-label="Русский" aria-pressed={lang === "ru"} className={lang === "ru" ? "selected" : ""} onClick={() => setLang("ru")}>RU</button>
            <button type="button" lang="en" aria-label="English" aria-pressed={lang === "en"} className={lang === "en" ? "selected" : ""} onClick={() => setLang("en")}>EN</button>
          </div>
          <button
            className={`icon-btn header-fav${favOpen ? " open" : ""}${favorites.length ? " has" : ""}`}
            aria-expanded={favOpen} aria-controls={favOpen ? "favorites-panel" : undefined}
            onClick={event => activatePanel(event, () => { setFavOpen(v => !v); setDropCat(null); setMobileOpen(false); })}
            title={lang === "en" ? "Favorites" : "Избранное"}
            aria-label={lang === "en" ? "Favorites" : "Избранное"}
          >
            <Heart size={18} fill={favorites.length ? "currentColor" : "none"} />
            {favorites.length > 0 && <span className="fav-count">{favorites.length}</span>}
          </button>
          <button className="icon-btn mobile-menu" onClick={event => activatePanel(event, () => { setMobileOpen(!mobileOpen); setDropCat(null); setFavOpen(false); })} aria-expanded={mobileOpen} aria-controls={mobileOpen ? "mobile-nav" : undefined} aria-label={lang === "en" ? (mobileOpen ? "Close menu" : "Open menu") : (mobileOpen ? "Закрыть меню" : "Открыть меню")}>
            {mobileOpen ? <X /> : <Menu />}
          </button>
        </div>
      </header>

      {mobileOpen && <nav className="mobile-nav" id="mobile-nav" aria-label={lang === "en" ? "Sections" : "Разделы"}>{nav}</nav>}

      {dropCat && (() => {
        const c = categories.find(x => x.id === dropCat);
        if (!c) return null;
        const isMisc = dropCat === "misc";
        const L = lang === "en";
        const shown = isMisc ? [] : entries.filter(e => e.category === dropCat).slice(0, 6);
        const miscShown = isMisc && MISC_GROUPS.some(g => g.id === dropTab)
          ? entries.filter(e => e.category === "misc" && (e.group || "chest") === dropTab)
          : [];
        return (
          <>
            
            <div id="nav-drop-panel" role="region" aria-label={(lang==="en"?"Preview: ":"Обзор: ")+catLabel(c)} tabIndex={-1} className={`nav-drop-panel${isMisc ? " nav-drop-panel-wide" : ""}`}>
              <div className="nav-drop-head"><CategoryGlyph id={c.id} /> {L ? (c.dropLabelEn || c.labelEn) : (c.dropLabel || c.label)}</div>
              {isMisc && (
                <div className="nav-drop-tabs">
                  {MISC_GROUPS.map(g => (
                    <button key={g.id} aria-pressed={dropTab===g.id} className={`nav-drop-tab${dropTab === g.id ? " active" : ""}`} onClick={() => setDropTab(g.id)}>{L ? g.en : g.ru}</button>
                  ))}
                  <button aria-pressed={dropTab==="bullet"} className={`nav-drop-tab${dropTab === "bullet" ? " active" : ""}`} onClick={() => setDropTab("bullet")}>{L ? "Bullet" : "Пуля"}</button>
                  <button aria-pressed={dropTab==="pasts"} className={`nav-drop-tab${dropTab === "pasts" ? " active" : ""}`} onClick={() => setDropTab("pasts")}>{L ? "Pasts" : "Прошлое"}</button>
                </div>
              )}
              {(isMisc ? miscShown : shown).map(e => (
                <button key={e.id} className="nav-drop-item" onClick={() => go(`/${dropCat}/${e.id}`)}>
                  {e.image ? <AccessibleArt className="mini-img" src={e.image} alt="" loading="lazy" /> : <span className={`mini-symbol ${e.accent}`}>{e.symbol}</span>}
                  <span className="nav-drop-text">
                    <b>{t(e, "name", lang)}</b>
                    <small>{t(e, "summary", lang)}</small>
                  </span>
                  <ChevronRight size={15} />
                </button>
              ))}
              {isMisc && dropTab === "bullet" && (
                <div className="nav-drop-info">
                  <AccessibleArt className="nav-drop-info-img" src={PAST_ITEM.image} alt="" />
                  <b>{L ? PAST_ITEM.nameEn : PAST_ITEM.name}</b>
                  <p>{L ? PAST_ITEM.textEn : PAST_ITEM.text}</p>
                  <p>{L ? PAST_ITEM.notesEn : PAST_ITEM.notes}</p>
                  <button className="nav-drop-all" onClick={() => go("/bullet")}>{L ? "Open the bullet page" : "Открыть страницу Пули"}<ChevronRight size={15} /></button>
                </div>
              )}
              {isMisc && dropTab === "pasts" && (
                <>
                  {PAST_ORDER.filter(id => PAST_INFO[id]).map(id => {
                    const p = PAST_INFO[id];
                    const ch = getEntry(id);
                    return (
                      <button key={id} className="nav-drop-item" onClick={() => go(`/pasts/${id}`)}>
                        {p.image ? <AccessibleArt className="mini-img" src={p.image} alt="" loading="lazy" /> : <span className="mini-symbol">☠</span>}
                        <span className="nav-drop-text">
                          <b>{ch ? t(ch, "name", lang) : (L ? p.bossEn : p.boss)}</b>
                          <small>{p.noPast ? (L ? "No past" : "Нет прошлого") : (L ? p.bossEn : p.boss)}</small>
                        </span>
                        <ChevronRight size={15} />
                      </button>
                    );
                  })}
                  <button className="nav-drop-all" onClick={() => go("/pasts")}>{L ? "All pasts" : "Все прошлые"}<ChevronRight size={15} /></button>
                </>
              )}
              <button className="nav-drop-all" onClick={() => go(`/${dropCat}`)}>
                {L ? (c.allLabelEn || "All entries") : (c.allLabel || "Все записи")}<ChevronRight size={15} />
              </button>
            </div>
          </>
        );
      })()}

      <main ref={mainRef} id="wiki-content" tabIndex={-1}>
        {section && searchSlot}
        <Suspense fallback={<p role="status" className="page-pad">{lang==="en"?"Loading entry…":"Загрузка записи…"}</p>}><div key={route} data-route-enter>

        {entry ? (
          <DetailPage entry={entry} favorites={favorites} onFavorite={toggleFavorite} go={go} lang={lang} onMention={item => { overlayTrigger.current = document.activeElement; setMention(item); }} />
        ) : parts.length === 1 && category?.id === "curses" ? (
          <CursesPage go={go} lang={lang} />
        ) : section === "pasts" && parts.length <= 2 ? (
          <PastsPage go={go} lang={lang} id={isDetail ? parts[1] : null} />
        ) : section === "bullet" && parts.length === 1 ? (
          <BulletPage go={go} lang={lang} />
        ) : category && parts.length === 1 ? (
          <CatalogPage
            category={category}
            items={filteredList}
            allItems={currentList}
            filter={filter}
            setFilter={setFilter}
            onlyFavorites={onlyFavorites}
            setOnlyFavorites={setOnlyFavorites}
            favorites={favorites}
            onFavorite={toggleFavorite}
            query={query}
            clearQuery={() => setQuery("")}
            go={go}
            lang={lang}
          />
        ) : parts.length > 0 ? (
          <NotFound go={go} lang={lang} />
        ) : (
          <HomePage lang={lang} searchSlot={searchSlot} />
        )}
        </div></Suspense>
      </main>

      {favOpen && (
        <div className="fav-panel" id="favorites-panel" role="region" tabIndex={-1} aria-label={lang==="en"?"Favorites":"Избранное"}>
          <div className="fav-panel-head">
            <b>{lang === "en" ? "Favorites" : "Избранное"}</b>
            <button type="button" aria-label={lang === "en" ? "Close favorites" : "Закрыть избранное"} onClick={dismiss}><X size={16} /></button>
          </div>
          {favEntries.length === 0 ? (
            <p className="fav-empty">{lang === "en" ? "No favorites yet. Select the heart on an entry to save it." : "Пока нет избранного. Нажмите на сердце рядом с записью, чтобы сохранить её."}</p>
          ) : (
            <div className="fav-list">
              {favEntries.map(e => (
                <button key={e.id} className="fav-item" onClick={() => go(`/${e.category}/${e.id}`)}>
                  {e.image ? <AccessibleArt className="mini-img" src={e.image} alt="" loading="lazy" /> : <span className={`mini-symbol ${e.accent}`}>{e.symbol}</span>}
                  <span>{t(e, "name", lang)}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {mention && (
        <>
          <AtlasDialog onClose={dismiss} className="mention-pop" aria-label={t(mention, "name", lang)}>
            <div className="mention-pop-head">
              <span className={`detail-symbol small ${mention.accent}`}>
                {mention.image
                  ? <AccessibleArt src={mention.image} alt="" onError={e => { e.target.style.display = "none"; e.target.nextSibling.style.display = "flex"; }} />
                  : null}
                <span style={{ display: mention.image ? "none" : "flex" }}>{mention.symbol || "•"}</span>
              </span>
              <span className="mention-pop-title">
                <b>{t(mention, "name", lang)}</b>
                <small>{(lang === "en" ? categoryNamesEn : categoryNames)[mention.category]}</small>
              </span>
            </div>
            <p className="mention-pop-text">{t(mention, "summary", lang)}</p>
            <div className="curse-pop-actions">
              <a className="outline-btn" onClick={()=>setMention(null)} href={'#/' + mention.category + '/' + mention.id}>{lang === "en" ? "Open entry" : "Открыть запись"}</a>
              <button type="button" autoFocus className="outline-btn" onClick={dismiss}>{lang === "en" ? "Close" : "Закрыть"}</button>
            </div>
          </AtlasDialog>
        </>
      )}

      <footer className="footer">
        <div className="footer-brand"><BookOpen size={22} aria-hidden="true"/><b>Your Guide in Hell</b><span>{lang==="en"?"Field atlas":"Полевой атлас"}</span></div>
        <p>{lang === "en" ? "Unofficial fan wiki. Not affiliated with Dodge Roll or Devolver Digital." : "Неофициальная фанатская вики. Не связана с Dodge Roll или Devolver Digital."}</p>
        <a href="#/">{lang==="en"?"Home":"Главная"}</a>
      </footer>
    </div>
  );
}

const PAST_ORDER = ["marine", "pilot", "hunter", "convict", "robot", "gunslinger", "bullet", "cultist", "paradox"];

const MISC_GROUPS = [
  { id: "chest", ru: "Сундуки", en: "Chests" },
  { id: "statue", ru: "Статуи", en: "Shrines" },
  { id: "consumable", ru: "Расходники", en: "Consumables" }
];

function CatalogPage({ category, items, allItems, filter, setFilter, onlyFavorites, setOnlyFavorites, favorites, onFavorite, go, lang, clearQuery }) {
  const [miscGroup, setMiscGroup] = useState("chest");
  const isMisc = category.id === "misc";
  const chestTab = isMisc && miscGroup === "chest";
  const statueTab = isMisc && miscGroup === "statue";
  const isBullet = isMisc && miscGroup === "bullet";
  const isPasts = isMisc && miscGroup === "pasts";
  const consumableTab = isMisc && miscGroup === "consumable";
  const shown = isMisc
    ? (isBullet || isPasts ? [] : items.filter(e => (e.group || "chest") === miscGroup))
    : items;
  const options = isMisc ? allItems.filter(e => (e.group || "chest") === miscGroup) : allItems;
  const rarities = ["Все", ...new Set(options.map(e => e.rarity).filter(Boolean))];
  const subject = isBullet ? PAST_ITEM.image : isPasts ? PAST_INFO.marine?.image : options[0]?.image;
  return (
    <div className={`catalog-page page-pad cat-page cat-${category.id}${chestTab ? " chest-tab" : ""}${statueTab ? " statue-tab" : ""}`}>
      <div className="catalog-head">
        {subject && <span className="catalog-plate"><AccessibleArt src={subject} alt="" width="68" height="68" decoding="async" /></span>}
        <div>
          <a className="back-link" href="#/"><ArrowLeft size={15}/>{lang === "en" ? "The index" : "Указатель"}</a>
          <h1>{lang === "en" ? (category.labelEn || category.label) : category.label}</h1>
          <p>{lang === "en" ? (category.subtitleEn || category.subtitle) : category.subtitle}{!isBullet && !isPasts && <span className="result-count" role="status">{lang === "en" ? "Entries: " : "Записей: "}{shown.length}</span>}</p>
        </div>
        {!isBullet && !isPasts && (
        <div className="catalog-tools">
          <button className={`chip ${onlyFavorites ? "active" : ""}`} aria-pressed={onlyFavorites} onClick={() => setOnlyFavorites(v => !v)}>
            <Heart size={14} /> {lang === "en" ? "Favorites only" : "Только избранные"}
          </button>
          <div className="filter-row">
            {rarities.map(r => (
              <button key={r} aria-pressed={filter===r} className={`chip ${filter === r ? "active" : ""}`} onClick={() => setFilter(r)}>{r === "Все" ? (lang === "en" ? "All" : "Все") : tr(r, RARITY_EN, lang)}</button>
            ))}
          </div>
        </div>
        )}
      </div>
      {isMisc && (
        <div className="filter-row" style={{ margin: "4px 0 18px" }}>
          {MISC_GROUPS.map(g => (
            <button
              key={g.id} aria-pressed={miscGroup===g.id}
              className={`chip ${miscGroup === g.id ? "active" : ""}`}
              onClick={() => { setMiscGroup(g.id); setFilter("Все"); }}
            >
              {lang === "en" ? g.en : g.ru}
            </button>
          ))}
          <button
            aria-pressed={isBullet} className={`chip ${isBullet ? "active" : ""}`}
            onClick={() => { setMiscGroup("bullet"); setFilter("Все"); }}
          >
            {lang === "en" ? "Bullet" : "Пуля"}
          </button>
          <button
            aria-pressed={isPasts} className={`chip ${isPasts ? "active" : ""}`}
            onClick={() => { setMiscGroup("pasts"); setFilter("Все"); }}
          >
            {lang === "en" ? "Pasts" : "Прошлое"}
          </button>
        </div>
      )}
      {isBullet && (
        <div className="misc-info-panel">
          <AccessibleArt src={PAST_ITEM.image} alt="" />
          <div>
            <b>{lang === "en" ? PAST_ITEM.nameEn : PAST_ITEM.name}</b>
            <p>{lang === "en" ? PAST_ITEM.textEn : PAST_ITEM.text}</p>
            <p>{lang === "en" ? PAST_ITEM.notesEn : PAST_ITEM.notes}</p>
            <button className="outline-btn" onClick={() => go("/bullet")}>
              {lang === "en" ? "Open the bullet page" : "Открыть страницу Пули"}<ChevronRight size={15} />
            </button>
          </div>
        </div>
      )}
      {isPasts && (
        <>
          <div className="featured-grid">
            {PAST_ORDER.filter(id => PAST_INFO[id]).map(id => {
              const p = PAST_INFO[id];
              const ch = getEntry(id);
              return (
                <article key={id} className="entry-card chest-card past-entry-card">
                  <div className="card-top">
                    <span className={`card-symbol ${ch?.accent || "gold"}`}>
                      {p.image ? (
                        <>
                          <AccessibleArt
                            src={p.image}
                            alt=""
                            loading="lazy"
                            onError={e => { e.target.style.display = "none"; if (e.target.nextSibling) e.target.nextSibling.style.display = "block"; }}
                          />
                          <span className="card-symbol-fallback" style={{ display: "none" }}>☠</span>
                        </>
                      ) : "☠"}
                    </span>
                  </div>
                  <h3><a className="entry-title-link" href={"#/pasts/" + id}>{ch ? t(ch, "name", lang) : (lang === "en" ? p.bossEn : p.boss)}</a></h3>
                  <p>{p.noPast ? (lang === "en" ? "No past" : "Нет прошлого") : (lang === "en" ? p.bossEn : p.boss)}</p>
                  <div className="card-foot">
                    <span>{lang === "en" ? "Past" : "Прошлое"}</span>
                    <ChevronRight size={16} />
                  </div>
                </article>
              );
            })}
          </div>
          <button className="outline-btn pasts-all-btn" onClick={() => go("/pasts")}>
            {lang === "en" ? "All pasts" : "Все прошлые"}<ChevronRight size={15} />
          </button>
        </>
      )}
      {!isBullet && !isPasts && (shown.length === 0 ? (
        <div className="empty-state">
          <div>—</div>
          <h3>{lang === "en" ? "No entries" : "Нет записей"}</h3>
          <p>{lang === "en" ? "Try changing filters." : "Попробуйте изменить фильтры."}</p><button className="outline-btn" onClick={()=>{setFilter("Все");setOnlyFavorites(false);clearQuery();}}>{lang==="en"?"Reset filters":"Сбросить фильтры"}</button>
        </div>
      ) : (
        <div className="featured-grid">
          {shown.map(e => (
            <EntryCard
              key={e.id}
              entry={e}

              onFavorite={() => onFavorite(e.id)}
              isFavorite={favorites.includes(e.id)}
              lang={lang}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

function DetailPage({ entry, favorites, onFavorite, go, lang, onMention }) {
  const isFav = favorites.includes(entry.id);
  const related = entries.filter(e => e.category === entry.category && e.id !== entry.id).slice(0, 4);
  const isPortrait = ["bosses", "characters", "merchants"].includes(entry.category);
  const loreData = (entry.category === "bosses" ? BOSS_LORE[entry.id] : null) || NPC_LORE[entry.id];
  
  const rows = [
    [lang === "en" ? "Type" : "Тип", tr(entry.type, TYPE_EN, lang)],
    [lang === "en" ? "Quality" : "Качество", tr(entry.rarity, RARITY_EN, lang)],
    [lang === "en" ? "Floor" : "Этаж", tr(entry.floor, FLOOR_EN, lang)],
  ].filter(([, v], i) => v && !(i === 1 && v === tr(entry.type, TYPE_EN, lang)));

  return (
    <div className="detail-page page-pad">
      <button className="back-link" onClick={() => go(`/${entry.category}`)}>
        <ArrowLeft size={16} /> {(lang === "en" ? categoryNamesEn : categoryNames)[entry.category]}
      </button>

      <div className="detail-layout">
        <div className="detail-main">
          <div className="detail-hero">
            <div className={`detail-symbol ${entry.accent}${isPortrait ? " detail-symbol-lg" : ""}`}>
              {entry.image ? (
                <AccessibleArt src={entry.image} alt="" onError={e => { e.target.style.display = "none"; e.target.nextSibling.style.display = "flex"; }} />
              ) : null}
              <span style={{ display: entry.image ? "none" : "flex" }}>{entry.symbol || "•"}</span>
            </div>
            <div>
              <div className="detail-badges">
                {entry.rarity && entry.rarity !== entry.type && <span className="badge">{tr(entry.rarity, RARITY_EN, lang)}</span>}
                {entry.type && <span className="badge">{tr(entry.type, TYPE_EN, lang)}</span>}
              </div>
              <h1>{t(entry, "name", lang)}</h1>
              {lang === "ru" && entry.en && entry.en.trim().toLowerCase() !== t(entry,"name",lang).trim().toLowerCase() && <div className="detail-en">{entry.en}</div>}
              <p className="detail-summary">{t(entry, "summary", lang)}</p>
              <button className={`fav-btn ${isFav ? "on" : ""}`} aria-pressed={isFav} onClick={() => onFavorite(entry.id)}>
                <Heart size={16} fill={isFav ? "currentColor" : "none"} />
                {isFav ? (lang === "en" ? "In favorites" : "В избранном") : (lang === "en" ? "Add to favorites" : "В избранное")}
              </button>
            </div>
          </div>

          {(entry.description || entry.descriptionEn) && (
            <section className="detail-section">
              <div className="detail-section-title"><span aria-hidden="true">01</span><h2>{lang === "en" ? "Description" : "Описание"}</h2></div>
              <p><MentionText text={t(entry, "description", lang)} lang={lang} onMention={onMention} /></p>
            </section>
          )}

          {loreData && (
            <section className="detail-section">
              <div className="detail-section-title"><span aria-hidden="true">01+</span><h2>{entry.category === "bosses" ? (lang === "en" ? "Boss lore" : "Лор босса") : (lang === "en" ? "Lore" : "Лор")}</h2></div>
              {(lang === "en" ? loreData.loreEn || loreData.lore : loreData.lore)
                .split("\n\n")
                .map((p, i) => <p key={i}><MentionText text={p} lang={lang} onMention={onMention} /></p>)}
            </section>
          )}

          {entry.category === "characters" && (
            <section className="detail-section">
              <div className="detail-section-title"><span aria-hidden="true">01++</span><h2>{lang === "en" ? "Past" : "Прошлое"}</h2></div>
              <p>{lang === "en"
                ? "Every Gungeoneer has a past — bosses from their history, defeated with the Bullet That Can Kill The Past. Open the full story, battle mechanics and rewards."
                : "У каждого оружельца есть прошлое — боссы из его истории, которых побеждают с Пулей, убивающей прошлое. Откройте полную историю, механики боя и награды."}</p>
              <button className="outline-btn" onClick={() => go(`/pasts/${entry.id}`)}>
                {lang === "en" ? "Open the past" : "Открыть прошлое"}
              </button>
            </section>
          )}

          {tl(entry, "tactics", lang).length > 0 && (
            <section className="detail-section">
              <div className="detail-section-title"><span aria-hidden="true">02</span><h2>{lang === "en" ? "Tactics" : "Тактика"}</h2></div>
              <ul className="detail-list">{tl(entry, "tactics", lang).map((x, i) => <li key={i}><MentionText text={x} lang={lang} onMention={onMention} /></li>)}</ul>
            </section>
          )}

          {t(entry, "stats", lang) && (
            <section className="detail-section">
              <div className="detail-section-title"><span aria-hidden="true">03</span><h2>{lang === "en" ? "Stats" : "Характеристики"}</h2></div>
              <p className="stats-block">{t(entry, "stats", lang)}</p>
            </section>
          )}

          {tl(entry, "effects", lang).length > 0 && (
            <section className="detail-section">
              <div className="detail-section-title"><span aria-hidden="true">03</span><h2>{lang === "en" ? "Effects" : "Эффекты"}</h2></div>
              <ul className="detail-list">{tl(entry, "effects", lang).map((x, i) => <li key={i}><MentionText text={x} lang={lang} onMention={onMention} /></li>)}</ul>
            </section>
          )}

          {tl(entry, "synergies", lang).length > 0 && (
            <section className="detail-section">
              <div className="detail-section-title"><span aria-hidden="true">04</span><h2>{lang === "en" ? "Synergies" : "Синергии"}</h2></div>
              <ul className="detail-list">{tl(entry, "synergies", lang).map((x, i) => <li key={i}><MentionText text={x} lang={lang} onMention={onMention} /></li>)}</ul>
            </section>
          )}

          {t(entry, "obtain", lang) && (
            <section className="detail-section">
              <div className="detail-section-title"><span aria-hidden="true">05</span><h2>{lang === "en" ? "Obtain" : "Получение"}</h2></div>
              <p><MentionText text={t(entry, "obtain", lang)} lang={lang} onMention={onMention} /></p>
            </section>
          )}

          {t(entry, "location", lang) && (
            <section className="detail-section">
              <div className="detail-section-title"><span aria-hidden="true">05</span><h2>{lang === "en" ? "Location" : "Локация"}</h2></div>
              <p><MentionText text={t(entry, "location", lang)} lang={lang} onMention={onMention} /></p>
            </section>
          )}

          {tl(entry, "rewards", lang).length > 0 && (
            <section className="detail-section">
              <div className="detail-section-title"><span aria-hidden="true">06</span><h2>{lang === "en" ? "Rewards" : "Награды"}</h2></div>
              <ul className="detail-list">{tl(entry, "rewards", lang).map((x, i) => <li key={i}><MentionText text={x} lang={lang} onMention={onMention} /></li>)}</ul>
            </section>
          )}

          {entry.stock && (
            <section className="detail-section">
              <div className="detail-section-title"><span aria-hidden="true">03</span><h2>{lang === "en" ? "Stock" : "Ассортимент"}</h2></div>
              <p><MentionText text={entry.stock} lang={lang} onMention={onMention} /></p>
            </section>
          )}

          {t(entry, "unlock", lang) && (
            <section className="detail-section">
              <div className="detail-section-title"><span aria-hidden="true">07</span><h2>{lang === "en" ? "Unlock" : "Разблокировка"}</h2></div>
              <p><MentionText text={t(entry, "unlock", lang)} lang={lang} onMention={onMention} /></p>
            </section>
          )}

          {t(entry, "notes", lang) && (
            <div className="note-box"><Info size={17} /><p>{t(entry, "notes", lang)}</p></div>
          )}
        </div>

        <aside className="detail-aside">
          <div className="aside-panel">
            <div className="aside-heading">
              {lang === "en" ? "Details" : "Сведения"}
            </div>
            {rows.map(([k, v]) => (
              <div className="spec-row" key={k}><span>{k}</span><b>{v}</b></div>
            ))}

          </div>
          <div className="aside-quote">
            <BookOpen size={18} aria-hidden="true" />
            <p>{lang === "en" ? "Knowledge is your best weapon. But don't forget to dodge." : "«Знание — твоё лучшее оружие. Но не забывай уклоняться.»"}</p>
            <small>{lang === "en" ? "Field note" : "Полевая заметка"}</small>
          </div>
          {isPortrait && entry.image && (
            <div className="aside-art">
              <div className="aside-heading">{lang === "en" ? "Object art" : "Арт объекта"}</div>
              <div className="aside-art-frame" data-symbol={entry.symbol || "✦"}>
                <AccessibleArt src={entry.art || entry.image} alt={t(entry, "name", lang)} onError={(e) => { e.target.style.display = "none"; e.target.parentElement.classList.add("art-fallback"); }} />
              </div>
              <div className="aside-art-cap">{t(entry, "name", lang)}{lang === "ru" && entry.en && entry.en !== t(entry, "name", "ru") ? ` • ${entry.en}` : ""}</div>
            </div>
          )}
        </aside>
      </div>

      {related.length > 0 && (
        <section className="related-section">
          <div className="section-heading">
            <div>
              <div className="eyebrow">{lang === "en" ? "Continue" : "Продолжить изучение"}</div>
              <h2>{lang === "en" ? "Related entries" : "Связанные записи"}</h2>
            </div>
          </div>
          <div className="featured-grid">
            {related.map(e => (
              <EntryCard key={e.id} entry={e} compact lang={lang} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function NotFound({ go, lang }) {
  return (
    <div className="empty-state page-pad">
      <div>?</div>
      <h1>{lang === "en" ? "Entry not found" : "Запись не найдена"}</h1>
      <p>{lang === "en" ? "The address is wrong or the entry does not exist." : "Адрес указан неверно или такой записи нет."}</p>
      <button className="outline-btn" onClick={() => go("/")}>{lang === "en" ? "Home" : "На главную"}</button>
    </div>
  );
}

export default App;
