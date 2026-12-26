import React, { createContext, useContext, useSyncExternalStore } from 'react';

// One listener for the whole application. Animation remains the default; source
// artwork, image alt text, layout dimensions, handlers and links are unchanged.
const MotionPreference = createContext(false);
const media = typeof window !== 'undefined' && window.matchMedia
  ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
const snapshot = () => media?.matches === true;
const defaultSnapshot = () => false;
const subscribe = notify => {
  if (!media) return () => {};
  media.addEventListener('change', notify);
  return () => media.removeEventListener('change', notify);
};
export function ArtMotionProvider({children}) {
  const reduced = useSyncExternalStore(subscribe, snapshot, defaultSnapshot);
  return <MotionPreference.Provider value={reduced}>{children}</MotionPreference.Provider>;
}
const animated = new Set([
  'Glitch_Chest.gif', 'paradox_avatar.webp', 'Rainbow_Chest.gif',
  'The_Bullet.webp', 'The_Convict.webp', 'The_Cultist.webp', 'The_Hunter.webp',
  'The_Marine.webp', 'The_Pilot.webp', 'The_Robot.webp',
]);
export function artSource(src, reduced) {
  // Project paths are relative to the document, not the domain root on Pages.
  if (!reduced || typeof src !== 'string' || /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(src)) return src;
  return src.replace(/(^|\/)images\/([^/?#]+)([?#].*)?$/, (all, slash, file, suffix='') =>
    animated.has(file) ? `${slash}images/optimized/still/${file.replace(/\.[^.]+$/, '')}.webp${suffix}` : all);
}
export function AccessibleArt({src, srcSet, ...props}) {
  const resolved = artSource(src, useContext(MotionPreference));
  // A stale animated srcset must not supersede a requested still.
  return <img {...props} src={resolved} srcSet={resolved === src ? srcSet : undefined} />;
}
