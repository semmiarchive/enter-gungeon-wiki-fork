import React from "react";
import "./motion.css";

// Bespoke subject pictograms. Generic actions keep their familiar Lucide symbols.
// Each pictogram is decorative: the button/link always supplies its real label.
const symbols = {
  bosses: <><path d="M3 8l4.7 3.2L12 5l4.3 6.2L21 8l-1.6 9H4.6zM5.5 20h13"/><path d="M12 12.5v1.8"/></>,
  items: <><path d="M14.7 3.4l5.8 5.8-4.1 4.1-2.7-.5-2.3 2.3 1.4 1.4-2.1 2.1-1.5-1.4-2.9 2.9-3.1-.1.1-3.1 8.2-8.2-.5-2.7z"/><path d="M15.5 7.3l1.2 1.2"/></>,
  characters: <><path d="M8 8.3a4.2 4.2 0 1 1 8.4 0v1a4.2 4.2 0 0 1-8.4 0zM9.2 14.2c-3.6.7-5.7 2.4-5.7 5.2v.9h17v-.9c0-2.4-1.6-4.1-4.5-4.9"/><path d="M8.9 14.5l2.5 2.9 4.6-2.9m-4.6 2.9 2 .8"/></>,
  merchants: <><path d="M3.3 9.8l1.8-5.3h13.8l1.8 5.3v1.7a2.1 2.1 0 0 1-3.9 1 2.5 2.5 0 0 1-4.8 0 2.5 2.5 0 0 1-4.8 0 2.1 2.1 0 0 1-3.9-1zM5 14.8v4.7h14v-4.7M3.5 20h17"/><path d="M8.2 9l.7-2.2m6.9 2.2-.7-2.2"/></>,
  misc: <><path d="M3.5 11.5V9.8c0-2.8 1.4-4.3 3.1-4.3h10.8c1.7 0 3.1 1.5 3.1 4.3v8.7h-17zM3.5 11.5h6.7m3.6 0h6.7M7.5 8v3.4m9-3.4v3.4"/><path d="M10.2 10.4h3.6v3.8h-3.6z"/></>,
  weapons: <><path d="M8.1 3.1c-2.3 2.2-3.5 4-3.5 6.4v10.8h7V9.5c0-2.4-1.2-4.2-3.5-6.4zM4.6 10h7M4.6 17.7h7m3-4.4V10c0-1.9 1-3.5 2.5-5.2 1.7 1.7 2.7 3.3 2.7 5.2v9.2h-5.2M15 10.7h4.8"/></>,
  curses: <><path d="M14.1 2.7c.5 5.7-3.8 5.9-2.8 10.3-1.9-.5-2.9-2.2-2.7-4.4-3.8 3.1-4.4 7.4-1.6 10.4 2.6 2.8 7.1 2.9 9.8.4 2.7-2.4 3.3-6.2 1.2-9.7-.1 2-1.1 3.4-2.5 3.7 1.4-3.3 1.6-7.5-1.4-10.7z"/></>,
  default: <><path d="M3 5.1c3.2-.8 6.5-.3 9 1.9 2.6-2.2 5.8-2.7 9-1.9v13.6c-3.5-.7-6.4-.2-9 1.8-2.6-2-5.5-2.5-9-1.8zM12 7v13"/></>,
};

export function SectionGlyph({ id, size = 22, className = "" }) {
  return <svg className={("atlas-glyph " + className).trim()} width={size} height={size}
    viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {Object.hasOwn(symbols, id) ? symbols[id] : symbols.default}
  </svg>;
}

// An original cut-paper throne niche around the project's existing Bullet King portrait.
// No canvas, JS RAF loop, filters, fonts, external assets or new image requests beyond the specimen.
const plateImage = import.meta.env.BASE_URL + "images/Bullet_King.webp";
export function ExhibitArt() {
  const hatch = React.useId().replace(/:/g, "") + "-engraving";
  return <svg className="atlas-exhibit" viewBox="0 0 480 290" preserveAspectRatio="xMidYMid slice"
    width="480" height="290" aria-hidden="true" focusable="false">
    <defs>
      <pattern id={hatch} patternUnits="userSpaceOnUse" width="6" height="6">
        <path d="M-1 1l2-2m-1 7 6-6m-1 7 2-2" stroke="#ad9872" strokeWidth=".75" />
      </pattern>
    </defs>
    <path fill="#252520" d="M0 0h480v290H0z"/>
    {/* A pair of massive stone jambs makes the small, vivid specimen the focus. */}
    <path fill="#2f2c24" d="M0 0h132l29 31v183L88 290H0z"/>
    <path fill="#353229" d="M480 0H348l-26 31v183l73 76h85z"/>
    <g fill="none" stroke="#665c46" strokeWidth="1">
      <path d="M0 26l102 40 36-25M0 90l104 22 33-16M0 148l104 6 33-6M0 223l107-23 32 8M480 26L378 66l-36-25m138 49-104 22-33-16m137 52-104 6-33-6m137 75-107-23-32 8"/>
      <path d="M53 46v56m24 5v45M25 151v66m398-170v55m-24 5v45m53-1v66" opacity=".7"/>
    </g>
    <path fill="#1c1d19" d="M101 220V96c0-55 54-91 139-119 87 28 139 64 139 119v124l-27-5V100c0-44-44-72-112-97-68 25-112 53-112 97v115z"/>
    <path fill={`url(#${hatch})`} opacity=".55" d="M105 218V96c0-50 47-87 135-116 86 29 135 66 135 116v122l-9-3V98c0-49-46-79-126-106-78 27-126 57-126 106v117z"/>
    <path fill="#4c4536" stroke="#877657" strokeWidth="1.4" d="M122 214V99c0-44 42-75 118-101 76 26 118 57 118 101v115l-20-4V102c0-36-36-63-98-85-62 22-98 49-98 85v108z"/>
    <path fill="#312e26" d="M143 210V103c0-35 33-59 97-82 64 23 97 47 97 82v107z"/>
    <path fill="#3c372b" d="M159 208V106c0-30 30-52 81-71 53 19 81 41 81 71v102z"/>
    <path fill="none" stroke="#736348" strokeWidth="1.1" d="M148 207V104c0-33 32-57 92-79 60 22 92 46 92 79v103"/>
    <g stroke="#252520" strokeWidth="2" fill="none">
      <path d="M126 81l19 5m-6-35 15 11m14-36 11 15m27-32 6 16m140 56-19 5m6-35-15 11m-14-36-11 15m-27-32-6 16M123 128h18m-18 40h18m198-40h18m-18 40h18"/>
    </g>
    <g fill="#28271f" stroke="#5d5442" strokeWidth="1">
      <path d="M16 175v-64l19 5 10 14v45l-6-2v-39l-6-11-9-2v52zM464 175v-64l-19 5-10 14v45l6-2v-39l6-11 9-2v52z"/>
      <path d="M87 214v-57l8 1v54zM393 214v-57l-8 1v54z"/>
    </g>
    <path fill="#26251f" d="M143 209h194l143 81H0z"/>
    <g fill="none" stroke="#625741" strokeWidth="1">
      <path d="M144 209L3 289m161-80L61 290m130-81-65 81m90-81-24 81m144-81 141 80m-161-80 103 81m-130-81 65 81m-90-81 24 81M107 231h266M61 256h359" />
    </g>
    <path fill="#534938" d="M169 202h142l22 10H147z"/>
    <image className="atlas-exhibit__specimen" href={plateImage} x="166" y="33" width="148" height="178" preserveAspectRatio="xMidYMax meet"/>
    <g stroke="#8b7959" strokeWidth="1">
      <path fill="#413c2e" d="M162 210h156l17 11H145z"/>
      <path fill="#262620" d="M145 221h190v6H145z"/>
      <path fill="#474033" d="M145 227h190l18 11H127z"/>
      <path fill="#292923" d="M127 238h226v7H127z"/>
      <path fill="#514936" d="M127 245h226l23 13H104z"/>
      <path fill="#2b2a23" d="M104 258h272v7H104z"/>
    </g>
    <path fill={`url(#${hatch})`} opacity=".38" d="M147 222h186v4H147zm-18 17h222v5H129zm-23 20h268v5H106z"/>
    <path className="atlas-exhibit__inlay" d="M194 257.5h92" fill="none" stroke="#f0c77e" strokeWidth="1.6"/>
  </svg>;
}