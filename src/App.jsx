import React, { useEffect, useMemo, useRef, useState } from "react";
import { Search, Heart, Menu, X, ChevronRight, ChevronDown, ArrowLeft, BookOpen, Info, Crosshair, Skull, Box, Users, Store, Archive, Flame } from "lucide-react";
import { categories, categoryNames, categoryNamesEn, entries, getEntry } from "./data/gameData";
import { NOTES_EN, OBTAIN_EN, LOCATION_EN, UNLOCK_EN, STATS_EN, TACTICS_EN, REWARDS_EN, EFFECTS_EN, SYNERGIES_EN, TYPE_EN, RARITY_EN, FLOOR_EN } from "./data/enFields";
import { BOSS_LORE } from "./data/bossLore";
import { NPC_LORE } from "./data/npcLore";
import CursesPage from "./components/CursesPage";
import PastsPage from "./components/PastsPage";
import BulletPage from "./components/BulletPage";
import { PAST_ITEM, PAST_INFO } from "./data/pasts";

const CATEGORY_ICONS = { bosses: Skull, items: Box, characters: Users, merchants: Store, misc: Archive, weapons: Crosshair, curses: Flame };
function CategoryGlyph({ id }) {
  const Icon = CATEGORY_ICONS[id] || BookOpen;
  return <Icon className="category-glyph" size={20} strokeWidth={1.5} aria-hidden="true" />;
}

const searchableText = e => [e.name, e.en, e.summary, e.summaryEn, categoryNames[e.category], categoryNamesEn[e.category]].filter(Boolean).join(" ").toLowerCase();

const writeStore = (key, value) => {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Storage is optional. */ }
};
const readStore = (key, fallback) => {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
};

// Dictionaries keyed by entry id (for fields that exist only in Russian)
const EN_MAPS = { notes: NOTES_EN, obtain: OBTAIN_EN, location: LOCATION_EN, unlock: UNLOCK_EN, stats: STATS_EN };
const EN_LISTS = { tactics: TACTICS_EN, rewards: REWARDS_EN, effects: EFFECTS_EN, synergies: SYNERGIES_EN };

// lang: "ru" | "en"
// English name lives in entry.en; Russian name in entry.name
// English body text lives in field+"En" (summaryEn, descriptionEn) or in EN_MAPS/EN_LISTS keyed by id
function t(entry, field, lang) {
  if (!entry) return "";
  if (field === "name") {
    if (lang === "en") return entry.en || entry.name || "";
    return entry.name || entry.en || "";
  }
  if (lang === "en") {
    if (EN_MAPS[field] && EN_MAPS[field][entry.id]) return EN_MAPS[field][entry.id];
    return entry[field + "En"] || entry[field] || "";
  }
  // ru: prefer Russian text
  return entry[field] || entry[field + "En"] || "";
}

// List fields (tactics/rewards/effects/synergies): EN arrays keyed by entry id
function tl(entry, field, lang) {
  if (!entry) return [];
  if (lang === "en" && EN_LISTS[field] && EN_LISTS[field][entry.id]) return EN_LISTS[field][entry.id];
  return entry[field] || [];
}

// Translate a standalone Russian value (type/rarity/floor) via a lookup map
const tr = (v, map, lang) => (lang === "en" && map && map[v]) ? map[v] : v;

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
            ? <img src={found.entry.image} alt="" onError={e => { e.target.style.display = "none"; }} />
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
  const activatePanel = (event, update) => { overlayTrigger.current = event.currentTarget; update(); };
  const dismiss = () => {
    setMention(null); setFavOpen(false); setDropCat(null); setMobileOpen(false);
    overlayTrigger.current?.focus();
  };
  useEffect(() => {
    function shortcuts(event) {
      if (event.defaultPrevented) return;
      if (event.key === "Escape") {
        if (dropCat) { setDropCat(null); overlayTrigger.current?.focus(); }
        else if (favOpen || mobileOpen || mention) dismiss();
        else if (query) { setQuery(""); searchRef.current?.focus(); }
      }
      const editing = event.target instanceof Element && event.target.closest("input,textarea,select,[contenteditable=true]");
      if (event.key === "/" && !editing && !event.metaKey && !event.ctrlKey && !event.altKey && !mention) {
        event.preventDefault(); searchRef.current?.focus();
      }
    }
    window.addEventListener("keydown", shortcuts);
    return () => window.removeEventListener("keydown", shortcuts);
  }, [dropCat, favOpen, mobileOpen, mention, query]);

  useEffect(() => {
    const onHash = () => { setRoute(window.location.hash.replace("#", "") || "/"); setMobileOpen(false); setFavOpen(false); setDropCat(null); setMention(null); window.scrollTo(0,0); };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  useEffect(() => { document.documentElement.lang = lang; writeStore("gungeon-lang", lang); }, [lang]);
  useEffect(() => { writeStore("gungeon-favorites", favorites); }, [favorites]);

  const go = (path) => { window.location.hash = path; setMobileOpen(false); setFavOpen(false); setDropCat(null); };
  const toggleFavorite = (id) => setFavorites(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  const visibleEntries = entries;
  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return visibleEntries.filter(e =>
      searchableText(e).includes(q)
    ).slice(0, 10);
  }, [query, visibleEntries]);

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

  const nav = (
    <>
      <a className={`nav-link ${route === "/" ? "active" : ""}`} href="#/">{lang === "en" ? "Home" : "Главная"}</a>
      {categories.map(c => c.dropLabel ? (
        <button
          key={c.id}
          className={`nav-link nav-drop-btn ${section === c.id ? "active" : ""}${dropCat === c.id ? " open" : ""}`}
          aria-expanded={dropCat === c.id}
          aria-controls={dropCat === c.id ? "nav-drop-panel" : undefined}
          onClick={event => activatePanel(event, () => { setFavOpen(false); setDropCat(v => v === c.id ? null : c.id); })}
        >
          {catLabel(c)}<ChevronDown size={12} className="nav-drop-caret" />
        </button>
      ) : (
        <a key={c.id} className={`nav-link ${section === c.id ? "active" : ""}`} href={`#/${c.id}`}>{catLabel(c)}</a>
      ))}
    </>
  );

  const favEntries = favorites.map(id => getEntry(id)).filter(Boolean);

  return (
    <div className="app-shell">
      <a className="skip-link" href="#wiki-content" onClick={event => { event.preventDefault(); mainRef.current?.focus(); }}>{lang === "en" ? "Skip to content" : "Перейти к содержанию"}</a>
      <div className="topline">
        <span>{lang === "en" ? "PC edition" : "Издание для ПК"}</span>
        <span className="topline-right">{lang === "en" ? "Independent fan wiki" : "Неофициальная вики"}</span>
      </div>

      <header className="header">
        <a href="#/" className="brand">
          <div className="brand-mark" aria-hidden="true"><span>G</span></div>
          <div>
            <div className="brand-title">YOUR GUIDE<span>IN HELL</span></div>
            <div className="brand-sub">ENTER THE GUNGEON // FAN WIKI</div>
          </div>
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
            <div className="nav-drop-backdrop" onClick={() => setDropCat(null)} />
            <div id="nav-drop-panel" className={`nav-drop-panel${isMisc ? " nav-drop-panel-wide" : ""}`}>
              <div className="nav-drop-head"><CategoryGlyph id={c.id} /> {L ? (c.dropLabelEn || c.labelEn) : (c.dropLabel || c.label)}</div>
              {isMisc && (
                <div className="nav-drop-tabs">
                  {MISC_GROUPS.map(g => (
                    <button key={g.id} className={`nav-drop-tab${dropTab === g.id ? " active" : ""}`} onClick={() => setDropTab(g.id)}>{L ? g.en : g.ru}</button>
                  ))}
                  <button className={`nav-drop-tab${dropTab === "bullet" ? " active" : ""}`} onClick={() => setDropTab("bullet")}>{L ? "Bullet" : "Пуля"}</button>
                  <button className={`nav-drop-tab${dropTab === "pasts" ? " active" : ""}`} onClick={() => setDropTab("pasts")}>{L ? "Pasts" : "Прошлое"}</button>
                </div>
              )}
              {(isMisc ? miscShown : shown).map(e => (
                <button key={e.id} className="nav-drop-item" onClick={() => go(`/${dropCat}/${e.id}`)}>
                  {e.image ? <img className="mini-img" src={e.image} alt="" loading="lazy" /> : <span className={`mini-symbol ${e.accent}`}>{e.symbol}</span>}
                  <span className="nav-drop-text">
                    <b>{t(e, "name", lang)}</b>
                    <small>{t(e, "summary", lang)}</small>
                  </span>
                  <ChevronRight size={15} />
                </button>
              ))}
              {isMisc && dropTab === "bullet" && (
                <div className="nav-drop-info">
                  <img className="nav-drop-info-img" src={PAST_ITEM.image} alt="" />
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
                        {p.image ? <img className="mini-img" src={p.image} alt="" loading="lazy" /> : <span className="mini-symbol">☠</span>}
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
        <div className="global-search-wrap">
          <div className="global-search">
            <Search size={18} />
            <input
              ref={searchRef}
              type="text"
              role="searchbox"
              aria-label={lang === "en" ? "Search the wiki" : "Поиск по справочнику"}
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder={lang === "en" ? "Find boss, gun, item..." : "Найти босса, оружие, предмет..."}
            />
            <kbd aria-hidden="true">/</kbd>
            {query && <button type="button" className="clear-search" aria-label={lang === "en" ? "Clear search" : "Очистить поиск"} onClick={() => { setQuery(""); searchRef.current?.focus(); }}><X size={15} /></button>}
          </div>
          {query.trim() && (
            <div className="search-popover">
              <div className="search-heading">
                {lang === "en" ? "Search results" : "Результаты поиска"} <span>{searchResults.length}</span>
              </div>
              {searchResults.length ? searchResults.map(e => (
                <button className="search-result" key={e.id} onClick={() => { go(`/${e.category}/${e.id}`); setQuery(""); }}>
                  {e.image ? <img className="mini-img" src={e.image} alt="" loading="lazy" /> : <span className={`mini-symbol ${e.accent}`}>{e.symbol}</span>}
                  <span>
                    <b>{t(e, "name", lang)}</b>
                    <small>{(lang === "en" ? categoryNamesEn : categoryNames)[e.category]} · {t(e, "summary", lang)}</small>
                  </span>
                  <ChevronRight size={16} />
                </button>
              )) : (
                <div className="no-search">{lang === "en" ? "Nothing found." : "Ничего не найдено."}</div>
              )}
            </div>
          )}
        </div>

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
            go={go}
            lang={lang}
          />
        ) : parts.length > 0 ? (
          <NotFound go={go} lang={lang} />
        ) : (
          <HomePage go={go} favorites={favorites} lang={lang} />
        )}
      </main>

      {favOpen && (
        <div className="fav-panel" id="favorites-panel">
          <div className="fav-panel-head">
            <b>{lang === "en" ? "Favorites" : "Избранное"}</b>
            <button type="button" aria-label={lang === "en" ? "Close favorites" : "Закрыть избранное"} onClick={dismiss}><X size={16} /></button>
          </div>
          {favEntries.length === 0 ? (
            <p className="fav-empty">{lang === "en" ? "No favorites yet." : "Пока пусто. Добавляйте сердечком на карточках."}</p>
          ) : (
            <div className="fav-list">
              {favEntries.map(e => (
                <button key={e.id} className="fav-item" onClick={() => go(`/${e.category}/${e.id}`)}>
                  {e.image ? <img className="mini-img" src={e.image} alt="" loading="lazy" /> : <span className={`mini-symbol ${e.accent}`}>{e.symbol}</span>}
                  <span>{t(e, "name", lang)}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {mention && (
        <>
          <div className="nav-drop-backdrop" onClick={() => setMention(null)} />
          <div className="mention-pop" role="dialog" aria-label={t(mention, "name", lang)}>
            <div className="mention-pop-head">
              <span className={`detail-symbol small ${mention.accent}`}>
                {mention.image
                  ? <img src={mention.image} alt="" onError={e => { e.target.style.display = "none"; e.target.nextSibling.style.display = "flex"; }} />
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
              <a className="outline-btn" href={'#/' + mention.category + '/' + mention.id}>{lang === "en" ? "Open entry" : "Открыть запись"}</a>
              <button type="button" autoFocus className="outline-btn" onClick={dismiss}>{lang === "en" ? "Close" : "Закрыть"}</button>
            </div>
          </div>
        </>
      )}

      <footer className="footer">
        <div className="footer-brand">
          <span className="footer-emblem">G</span>
          <div><b>YOUR GUIDE IN HELL</b><small>{lang === "en" ? "UNOFFICIAL ENCYCLOPEDIA" : "НЕОФИЦИАЛЬНАЯ ЭНЦИКЛОПЕДИЯ"}</small></div>
        </div>
        <p>{lang === "en" ? "Fan learning project. Not affiliated with Dodge Roll or Devolver Digital." : "Учебный фанатский проект. Не связан с Dodge Roll или Devolver Digital."}</p>
        <span className="footer-copy">© GAME DATA // 2026</span>
      </footer>
    </div>
  );
}

function HomePage({ go, favorites, lang }) {
  const featured = entries.slice(0, 6);
  return (
    <div className="home-page">
      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow">{lang === "en" ? "Field guide" : "Полевой справочник"}</div>
          <h1>Enter the<br /><em>Gungeon</em></h1>
          <p className="hero-lead">
            {lang === "en"
              ? "Weapons, bosses and items from Enter the Gungeon in one field guide."
              : "Оружие, боссы и предметы Enter the Gungeon в одном справочнике."}
          </p>
          <div className="hero-buttons">
            <button className="primary-btn" onClick={() => go("/weapons")}>
              {lang === "en" ? "Study arsenal" : "Изучить арсенал"} <ChevronRight size={17} />
            </button>
            <button className="text-btn" onClick={() => go("/bosses")}>
              {lang === "en" ? "Bosses" : "Боссы"} <ArrowLeft size={15} />
            </button>
          </div>
          <div className="hero-meta">
            <span><i /> PC</span><span>•</span><span>{lang === "en" ? "Single-player" : "Одиночная игра"}</span><span>•</span><span>2016</span>
          </div>
        </div>
        <div className="hero-art">
          <img className="art-skull" src="images/gothic_skull_pixel.svg" alt="" />
          <span className="catalog-index">{lang === "en" ? "Archive" : "Архив"} / 001</span>
        </div>
      </section>

      <section className="home-cats page-pad">
        <div className="section-heading">
          <div>
            <div className="eyebrow">{lang === "en" ? "Sections" : "Разделы"}</div>
            <h2>{lang === "en" ? "Browse the archive" : "Каталог записей"}</h2>
          </div>
        </div>
        <div className="cat-grid">
          {categories.map(c => (
            <button key={c.id} className={`cat-card accent-${c.color}`} onClick={() => go(`/${c.id}`)}>
              <span className="cat-icon" aria-hidden="true"><CategoryGlyph id={c.id} /></span>
              <div>
                <b>{lang === "en" ? c.labelEn : c.label}</b>
                <small>{lang === "en" ? (c.subtitleEn || c.subtitle) : c.subtitle}</small>
              </div>
              <ChevronRight size={18} />
            </button>
          ))}
        </div>
      </section>

      <section className="page-pad">
        <div className="section-heading">
          <div>
            <div className="eyebrow">{lang === "en" ? "From the archive" : "Из архива"}</div>
            <h2>{lang === "en" ? "Start here" : "С чего начать"}</h2>
          </div>
        </div>
        <div className="featured-grid">
          {featured.map(e => (
            <EntryCard key={e.id} entry={e} lang={lang} />
          ))}
        </div>
      </section>
    </div>
  );
}

const PAST_ORDER = ["marine", "pilot", "hunter", "convict", "robot", "gunslinger", "bullet", "cultist", "paradox"];

const MISC_GROUPS = [
  { id: "chest", ru: "Сундуки", en: "Chests" },
  { id: "statue", ru: "Статуи", en: "Statues" },
  { id: "consumable", ru: "Расходники", en: "Consumables" }
];

const CAT_FULL_BG = {
  weapons: "images/weapons_bg.jpg",
  bosses: "images/bosses_bg.jpg",
  merchants: "images/merchants_bg.jpg",
  characters: "images/characters_bg.jpg",
  items: "images/items_bg.png"
};

const CAT_BG_ART = {
  misc: ["images/Albern_Chest.webp", "images/Rat_Chest.webp"]
};

function CatalogPage({ category, items, allItems, filter, setFilter, onlyFavorites, setOnlyFavorites, favorites, onFavorite, go, lang }) {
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
  const fullBg = chestTab ? "images/chests_bg_hd.png"
    : statueTab ? "images/statues_bg.jpg"
    : consumableTab ? "images/consumables_bg.png"
    : isBullet ? "images/past_bullet_hero.png"
    : isPasts ? "images/pasts_bg.png"
    : CAT_FULL_BG[category.id];
  return (
    <div className={`catalog-page page-pad cat-page cat-${category.id}${chestTab ? " chest-tab" : ""}${statueTab ? " statue-tab" : ""}${fullBg && category.id !== "bosses" ? " cat-fullbg" : ""}`}>
      {fullBg && (
        <div className={`boss-bg${chestTab ? " chest-boss-bg" : ""}`} aria-hidden="true">
          <img src={fullBg} alt="" />
        </div>
      )}
      {CAT_BG_ART[category.id] && !chestTab && !statueTab && !consumableTab && !isBullet && !isPasts && (
        <div className="cat-bg" aria-hidden="true">
          {CAT_BG_ART[category.id].map(src => <img key={src} src={src} alt="" />)}
        </div>
      )}
      <div className="catalog-head">
        <div>
          <div className="eyebrow">{lang === "en" ? "Catalog" : "Каталог"}</div>
          <h1>{lang === "en" ? (category.labelEn || category.label) : category.label}</h1>
          <p>{lang === "en" ? (category.subtitleEn || category.subtitle) : category.subtitle}{!isBullet && !isPasts ? ` · ${shown.length} ${lang === "en" ? "entries" : "записей"}` : ""}</p>
        </div>
        {!isBullet && !isPasts && (
        <div className="catalog-tools">
          <button className={`chip ${onlyFavorites ? "active" : ""}`} aria-pressed={onlyFavorites} onClick={() => setOnlyFavorites(v => !v)}>
            <Heart size={14} /> {lang === "en" ? "Favorites" : "Избранное"}
          </button>
          <div className="filter-row">
            {rarities.map(r => (
              <button key={r} className={`chip ${filter === r ? "active" : ""}`} onClick={() => setFilter(r)}>{r === "Все" ? (lang === "en" ? "All" : "Все") : tr(r, RARITY_EN, lang)}</button>
            ))}
          </div>
        </div>
        )}
      </div>
      {isMisc && (
        <div className="filter-row" style={{ margin: "4px 0 18px" }}>
          {MISC_GROUPS.map(g => (
            <button
              key={g.id}
              className={`chip ${miscGroup === g.id ? "active" : ""}`}
              onClick={() => { setMiscGroup(g.id); setFilter("Все"); }}
            >
              {lang === "en" ? g.en : g.ru}
            </button>
          ))}
          <button
            className={`chip ${isBullet ? "active" : ""}`}
            onClick={() => { setMiscGroup("bullet"); setFilter("Все"); }}
          >
            {lang === "en" ? "Bullet" : "Пуля"}
          </button>
          <button
            className={`chip ${isPasts ? "active" : ""}`}
            onClick={() => { setMiscGroup("pasts"); setFilter("Все"); }}
          >
            {lang === "en" ? "Pasts" : "Прошлое"}
          </button>
        </div>
      )}
      {isBullet && (
        <div className="misc-info-panel">
          <img src={PAST_ITEM.image} alt="" />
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
                          <img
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
          <p>{lang === "en" ? "Try changing filters." : "Попробуйте изменить фильтры."}</p>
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

function EntryCard({ entry, onFavorite, isFavorite, compact, lang = "ru" }) {
  const isChest = entry.category === "misc" && !entry.group;
  return (
    <article
      className={`entry-card ${compact ? "compact" : ""} accent-${entry.accent || "gold"}${isChest ? " chest-card" : ""}`}
    >
      <div className="card-top">
        <span className={`card-symbol ${entry.accent}`}>
          {entry.image ? (
            <>
              <img
                src={entry.image}
                alt=""
                onError={e => { e.target.style.display = "none"; if (e.target.nextSibling) e.target.nextSibling.style.display = "block"; }}
              />
              <span className="card-symbol-fallback" style={{ display: "none" }}>{entry.symbol || "•"}</span>
            </>
          ) : (
            entry.symbol || "•"
          )}
        </span>
        <div className="card-badges">
          {entry.rarity && <span className="badge">{tr(entry.rarity, RARITY_EN, lang)}</span>}
        </div>
        {onFavorite && (
          <button
            className={`card-fav ${isFavorite ? "on" : ""}`}
            onClick={e => { e.stopPropagation(); onFavorite(); }}
            aria-pressed={isFavorite}
            aria-label={(lang === "en" ? "Favorite: " : "Избранное: ") + t(entry, "name", lang)}
          >
            <Heart size={16} fill={isFavorite ? "currentColor" : "none"} />
          </button>
        )}
      </div>
      <h3><a className="entry-title-link" href={"#/" + entry.category + "/" + entry.id}>{t(entry, "name", lang)}</a></h3>

      <p>{t(entry, "summary", lang)}</p>
      <div className="card-foot">
        <span>{(lang === "en" ? categoryNamesEn : categoryNames)[entry.category]}</span>
        <ChevronRight size={16} />
      </div>
    </article>
  );
}

function DetailPage({ entry, favorites, onFavorite, go, lang, onMention }) {
  const isFav = favorites.includes(entry.id);
  const related = entries.filter(e => e.category === entry.category && e.id !== entry.id).slice(0, 4);
  const isPortrait = ["bosses", "characters", "merchants"].includes(entry.category);
  const loreData = (entry.category === "bosses" ? BOSS_LORE[entry.id] : null) || NPC_LORE[entry.id];
  const isChest = entry.category === "misc" && !entry.group;
  const isStatue = entry.category === "misc" && entry.group === "statue";
  const isConsumable = entry.category === "misc" && entry.group === "consumable";
  const detailBg = isChest ? "images/chests_bg_hd.png" : isStatue ? "images/statues_bg.jpg" : isConsumable ? "images/consumables_bg.png" : CAT_FULL_BG[entry.category];

  const rows = [
    [lang === "en" ? "Type" : "Тип", tr(entry.type, TYPE_EN, lang)],
    [lang === "en" ? "Quality" : "Качество", tr(entry.rarity, RARITY_EN, lang)],
    [lang === "en" ? "Floor" : "Этаж", tr(entry.floor, FLOOR_EN, lang)],
  ].filter(([, v], i) => v && !(i === 1 && v === tr(entry.type, TYPE_EN, lang)));

  return (
    <div className={`detail-page page-pad${entry.category === "bosses" ? " cat-bosses" : detailBg ? " cat-fullbg" : ""}${isStatue ? " statue-tab" : ""}`}>
      {detailBg && (
        <div className={`boss-bg${isChest ? " chest-boss-bg" : ""}`} aria-hidden="true">
          <img src={detailBg} alt="" />
        </div>
      )}
      <button className="back-link" onClick={() => go(`/${entry.category}`)}>
        <ArrowLeft size={16} /> {(lang === "en" ? categoryNamesEn : categoryNames)[entry.category]}
      </button>

      <div className="detail-layout">
        <div className="detail-main">
          <div className="detail-hero">
            <div className={`detail-symbol ${entry.accent}${isPortrait ? " detail-symbol-lg" : ""}`}>
              {entry.image ? (
                <img src={entry.image} alt={entry.en || entry.name} onError={e => { e.target.style.display = "none"; e.target.nextSibling.style.display = "flex"; }} />
              ) : null}
              <span style={{ display: entry.image ? "none" : "flex" }}>{entry.symbol || "•"}</span>
            </div>
            <div>
              <div className="detail-badges">
                {entry.rarity && entry.rarity !== entry.type && <span className="badge">{tr(entry.rarity, RARITY_EN, lang)}</span>}
                {entry.type && <span className="badge">{tr(entry.type, TYPE_EN, lang)}</span>}
              </div>
              <h1>{t(entry, "name", lang)}</h1>
              {lang === "ru" && entry.en && <div className="detail-en">{entry.en}</div>}
              <p className="detail-summary">{t(entry, "summary", lang)}</p>
              <button className={`fav-btn ${isFav ? "on" : ""}`} aria-pressed={isFav} onClick={() => onFavorite(entry.id)}>
                <Heart size={16} fill={isFav ? "currentColor" : "none"} />
                {isFav ? (lang === "en" ? "In favorites" : "В избранном") : (lang === "en" ? "Add to favorites" : "В избранное")}
              </button>
            </div>
          </div>

          {(entry.description || entry.descriptionEn) && (
            <section className="detail-section">
              <div className="detail-section-title"><span>01</span><h2>{lang === "en" ? "Description" : "Описание"}</h2></div>
              <p><MentionText text={t(entry, "description", lang)} lang={lang} onMention={onMention} /></p>
            </section>
          )}

          {loreData && (
            <section className="detail-section">
              <div className="detail-section-title"><span>01+</span><h2>{entry.category === "bosses" ? (lang === "en" ? "Boss lore" : "Лор босса") : (lang === "en" ? "Lore" : "Лор")}</h2></div>
              {(lang === "en" ? loreData.loreEn || loreData.lore : loreData.lore)
                .split("\n\n")
                .map((p, i) => <p key={i}><MentionText text={p} lang={lang} onMention={onMention} /></p>)}
            </section>
          )}

          {entry.category === "characters" && (
            <section className="detail-section">
              <div className="detail-section-title"><span>01++</span><h2>{lang === "en" ? "Past" : "Прошлое"}</h2></div>
              <p>{lang === "en"
                ? "Every Gungeoneer has a past — bosses from their history, defeated with the Bullet That Can Kill The Past. Open the full story, battle mechanics and rewards."
                : "У каждого оружельца есть прошлое — боссы из его истории, которых побеждают с Пулей, убивающей прошлое. Откройте полную историю, механики боя и награды."}</p>
              <button className="outline-btn" onClick={() => go(`/pasts/${entry.id}`)}>
                {lang === "en" ? "OPEN THE PAST →" : "ОТКРЫТЬ ПРОШЛОЕ →"}
              </button>
            </section>
          )}

          {tl(entry, "tactics", lang).length > 0 && (
            <section className="detail-section">
              <div className="detail-section-title"><span>02</span><h2>{lang === "en" ? "Tactics" : "Тактика"}</h2></div>
              <ul className="detail-list">{tl(entry, "tactics", lang).map((x, i) => <li key={i}><MentionText text={x} lang={lang} onMention={onMention} /></li>)}</ul>
            </section>
          )}

          {t(entry, "stats", lang) && (
            <section className="detail-section">
              <div className="detail-section-title"><span>03</span><h2>{lang === "en" ? "Stats" : "Характеристики"}</h2></div>
              <p className="stats-block">{t(entry, "stats", lang)}</p>
            </section>
          )}

          {tl(entry, "effects", lang).length > 0 && (
            <section className="detail-section">
              <div className="detail-section-title"><span>03</span><h2>{lang === "en" ? "Effects" : "Эффекты"}</h2></div>
              <ul className="detail-list">{tl(entry, "effects", lang).map((x, i) => <li key={i}><MentionText text={x} lang={lang} onMention={onMention} /></li>)}</ul>
            </section>
          )}

          {tl(entry, "synergies", lang).length > 0 && (
            <section className="detail-section">
              <div className="detail-section-title"><span>04</span><h2>{lang === "en" ? "Synergies" : "Синергии"}</h2></div>
              <ul className="detail-list">{tl(entry, "synergies", lang).map((x, i) => <li key={i}><MentionText text={x} lang={lang} onMention={onMention} /></li>)}</ul>
            </section>
          )}

          {t(entry, "obtain", lang) && (
            <section className="detail-section">
              <div className="detail-section-title"><span>05</span><h2>{lang === "en" ? "Obtain" : "Получение"}</h2></div>
              <p><MentionText text={t(entry, "obtain", lang)} lang={lang} onMention={onMention} /></p>
            </section>
          )}

          {t(entry, "location", lang) && (
            <section className="detail-section">
              <div className="detail-section-title"><span>05</span><h2>{lang === "en" ? "Location" : "Локация"}</h2></div>
              <p><MentionText text={t(entry, "location", lang)} lang={lang} onMention={onMention} /></p>
            </section>
          )}

          {tl(entry, "rewards", lang).length > 0 && (
            <section className="detail-section">
              <div className="detail-section-title"><span>06</span><h2>{lang === "en" ? "Rewards" : "Награды"}</h2></div>
              <ul className="detail-list">{tl(entry, "rewards", lang).map((x, i) => <li key={i}><MentionText text={x} lang={lang} onMention={onMention} /></li>)}</ul>
            </section>
          )}

          {entry.stock && (
            <section className="detail-section">
              <div className="detail-section-title"><span>03</span><h2>{lang === "en" ? "Stock" : "Ассортимент"}</h2></div>
              <p><MentionText text={entry.stock} lang={lang} onMention={onMention} /></p>
            </section>
          )}

          {t(entry, "unlock", lang) && (
            <section className="detail-section">
              <div className="detail-section-title"><span>07</span><h2>{lang === "en" ? "Unlock" : "Разблокировка"}</h2></div>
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
              {lang === "en" ? "Object card" : "Карточка объекта"} <span>№ {entry.id.slice(0, 3).toUpperCase()}</span>
            </div>
            {rows.map(([k, v]) => (
              <div className="spec-row" key={k}><span>{k}</span><b>{v}</b></div>
            ))}
            <div className="aside-bottom">YOUR GUIDE IN HELL <span>•</span> FAN WIKI</div>
          </div>
          <div className="aside-quote">
            <BookOpen size={18} aria-hidden="true" />
            <p>{lang === "en" ? "Knowledge is your best weapon. But don't forget to dodge." : "«Знание — твоё лучшее оружие. Но не забывай уклоняться.»"}</p>
            <small>{lang === "en" ? "Field note" : "Полевая заметка"}</small>
          </div>
          {isPortrait && entry.image && (
            <div className="aside-art">
              <div className="aside-heading">{lang === "en" ? "Object art" : "Арт объекта"} <span>№ {entry.id.slice(0, 3).toUpperCase()}</span></div>
              <div className="aside-art-frame" data-symbol={entry.symbol || "✦"}>
                <img src={entry.art || entry.image} alt={t(entry, "name", lang)} onError={(e) => { e.target.style.display = "none"; e.target.parentElement.classList.add("art-fallback"); }} />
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
