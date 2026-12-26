import { NOTES_EN, OBTAIN_EN, LOCATION_EN, UNLOCK_EN, STATS_EN, TACTICS_EN, REWARDS_EN, EFFECTS_EN, SYNERGIES_EN, TYPE_EN, RARITY_EN, FLOOR_EN } from "../data/enFields";
// Dictionaries keyed by entry id (for fields that exist only in Russian)
const EN_MAPS = { notes: NOTES_EN, obtain: OBTAIN_EN, location: LOCATION_EN, unlock: UNLOCK_EN, stats: STATS_EN };
const EN_LISTS = { tactics: TACTICS_EN, rewards: REWARDS_EN, effects: EFFECTS_EN, synergies: SYNERGIES_EN };

// lang: "ru" | "en"
// English name lives in entry.en; Russian name in entry.name
// English body text lives in field+"En" (summaryEn, descriptionEn) or in EN_MAPS/EN_LISTS keyed by id
export function t(entry, field, lang) {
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
export function tl(entry, field, lang) {
  if (!entry) return [];
  if (lang === "en" && EN_LISTS[field] && EN_LISTS[field][entry.id]) return EN_LISTS[field][entry.id];
  return entry[field] || [];
}

// Translate a standalone Russian value (type/rarity/floor) via a lookup map
export const tr = (v, map, lang) => (lang === "en" && map && map[v]) ? map[v] : v;
