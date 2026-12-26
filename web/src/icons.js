'use strict';
// Unified 1.8px inline linear SVG icons & calm glass-harmonized task marks (Zero Emoji, Zero external assets)
const symbols = {
  now: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3" fill="currentColor" stroke="none"/>',
  sun: '<circle cx="12" cy="12" r="4.5"/><path d="M12 2.2v2.4M12 19.4v2.4M2.2 12h2.4M19.4 12h2.4M5.1 5.1l1.7 1.7M17.2 17.2l1.7 1.7M5.1 18.9l1.7-1.7M17.2 6.8l1.7-1.7"/>',
  star: '<path d="M12 3.2 14.7 9l6.3.8-4.6 4.4 1.1 6.2L12 17.4 6.5 20.4l1.1-6.2L3 9.8 9.3 9Z"/>',
  calendar: '<rect x="3.5" y="4.5" width="17" height="16" rx="3"/><path d="M8 2.8v3.4M16 2.8v3.4M3.5 9.6h17"/>',
  list: '<rect x="4" y="3.8" width="16" height="16.4" rx="3"/><path d="m7.8 9.2 1.2 1.2 2.2-2.4M13.8 9.2h2.6M7.8 14.8l1.2 1.2 2.2-2.4M13.8 14.8h2.6"/>',
  book: '<path d="M12 6.2C9 4.3 5.8 4.2 2.5 5v13.8c3.3-.8 6.5-.8 9.5 1 3-1.8 6.2-1.8 9.5-1V5c-3.3-.8-6.5-.7-9.5 1.2ZM12 6.3v13.5"/>',
  gear: '<circle cx="12" cy="12" r="3.2"/><path d="m9.6 4.2.7-1.9h3.4l.7 1.9 1.6.7 1.9-.7 2.4 2.4-.7 1.9.7 1.6 1.8.7v3.4l-1.8.7-.7 1.6.7 1.9-2.4 2.4-1.9-.7-1.6.7-.7 1.8h-3.4l-.7-1.8-1.6-.7-1.9.7-2.4-2.4.7-1.9-.7-1.6-1.8-.7v-3.4l1.8-.7.7-1.6-.7-1.9 2.4-2.4 1.9.7Z"/>',
  sliders: '<path d="M4 7h16M4 12h16M4 17h16"/><circle cx="9" cy="7" r="2" fill="currentColor" stroke="none"/><circle cx="15" cy="12" r="2" fill="currentColor" stroke="none"/><circle cx="10" cy="17" r="2" fill="currentColor" stroke="none"/>',
  mini: '<rect x="2.8" y="4.2" width="18.4" height="15.6" rx="3"/><rect x="11.5" y="11" width="7.2" height="5.8" rx="1.2" fill="currentColor" stroke="none"/><path d="m6 7.5 2.4 2.4"/>',
  expand: '<path d="M8 3.5H3.5V8M16 3.5h4.5V8M8 20.5H3.5V16M16 20.5h4.5V16M9 9 4 4m11 5 5-5M9 15l-5 5m11-5 5 5"/>',
  note: '<path d="M14 20H5.5a2 2 0 0 1-2-2V5.5a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2V13.5Zm0 0v-6.5h6.5M7.5 8.5h8.5M7.5 12.5h3.5"/>',
  search: '<circle cx="10.8" cy="10.8" r="6.8"/><path d="m16.2 16.2 4.6 4.6"/>',
  bell: '<path d="M5.5 10.2a6.5 6.5 0 0 1 13 0c0 3.8 1 4.8 2 6.6H3.5c1-1.8 2-2.8 2-6.6M10 19.8q2 2.4 4 0M12 2.4v1.2"/>',
  home: '<path d="m3.5 10.5 8.5-7 8.5 7v8.5a2 2 0 0 1-2 2h-4.5v-6.5h-4V21H5.5a2 2 0 0 1-2-2Z"/>',
  mug: '<path d="M4.5 8.2h12v6a5.8 5.8 0 0 1-5.8 5.8h-.4a5.8 5.8 0 0 1-5.8-5.8ZM16.5 9.2h1.8a2.8 2.8 0 0 1 0 5.6h-1.8M8.5 3.6v1.2m4.5-1.2v1.2"/>',
  pen: '<path d="m4.5 15.2 11.2-11.2q1-1 2 0l2.3 2.3q1 1 0 2L8.8 19.5l-5.3 1ZM13.8 6l4.2 4.2"/>',
  leaf: '<path d="M4 20c3-5.8 6.8-8.8 12.5-12.5M6.8 15.8C2.2 6.2 14 6.5 20.5 3.8c0 10.5-3.8 16.8-12.2 14"/>',
  clock: '<circle cx="12" cy="13" r="7.8"/><path d="M12 8.8v4.2l2.8 1.5M9.8 2.6h4.4M12 2.6v2.6"/>',
  feather: '<path d="M4 20 15 9M7 17v-5.5l7.5-7.5a4.2 4.2 0 0 1 6 6l-2.2 2.2H14l1.5 2.2-3.2 3.2Z"/>',
  play: '<path fill="currentColor" stroke="none" d="M6.4 5.2c0-1.4 1.4-2.2 2.6-1.5l10.6 6.8a1.8 1.8 0 0 1 0 3l-10.6 6.8c-1.2.7-2.6-.1-2.6-1.5Z"/>',
  pause: '<path d="M8.5 5.5v13M15.5 5.5v13" stroke-width="2.6"/>',
  done: '<path d="m5 12.2 4.6 4.6L19.2 7.2" stroke-width="2.2"/>',
  circle: '<circle cx="12" cy="12" r="8.6"/><path d="m8.2 12.2 2.7 2.7 5-5.6"/>',
  down: '<path d="m6.5 9.2 5.5 5.6 5.5-5.6"/>',
  right: '<path d="m9.2 6.5 5.6 5.5-5.6 5.5"/>',
  next: '<path d="M4.5 12h15m-6.2-6.2L19.5 12l-6.2 6.2"/>',
  refresh: '<path d="M4.5 10.2a7.6 7.6 0 0 1 13.4-3.8l1.8 1.8M19.8 4.4v3.8H16M19.5 13.8a7.6 7.6 0 0 1-13.4 3.8l-1.8-1.8m-.1 3.8v-3.8H8"/>',
  plus: '<path d="M12 5.2v13.6M5.2 12h13.6"/>',
  close: '<path d="M6.5 6.5 17.5 17.5M17.5 6.5 6.5 17.5"/>',
  edit: '<path d="M12 5H5.5a2 2 0 0 0-2 2v11.5a2 2 0 0 0 2 2H17a2 2 0 0 0 2-2V12M10.2 11.2l7.8-7.8q.9-.9 1.8 0l.8.8q.9.9 0 1.8l-7.8 7.8-3.6 1Z"/>',
  undo: '<path d="M4 11h10.5c7 0 7 8.5 1 8.5h-4M9.5 5.5 4 11l5.5 5.5"/>',
  more: '<circle cx="6" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="18" cy="12" r="1.4" fill="currentColor" stroke="none"/>',
  bin: '<path d="M3.8 6.5h16.4M9.2 6.5V4h5.6v2.5M5.8 6.5l1 13a1.2 1.2 0 0 0 1.2 1.1h8a1.2 1.2 0 0 0 1.2-1.1l1-13M10 10.5v6.5m4-6.5v6.5"/>',
  export: '<path d="M12 3.5v12.5m-4.8-4.8L12 16l4.8-4.8M4.5 15.5v4.5h15v-4.5"/>',
  import: '<path d="M12 16V3.5M7.2 8.3 12 3.5l4.8 4.8M4.5 15.5v4.5h15v-4.5"/>',
  shield: '<path d="m12 2.8 7.5 2.8v5.8q0 6.6-7.5 10.2-7.5-3.6-7.5-10.2V5.6Z"/><path d="m8.8 11.8 2.2 2.3 4.4-4.6"/>',
  flag: '<path d="M5.5 20.5V4.5c4.6-4.2 8.6 3.4 14 0v9.5c-5.4 3.4-9.4-4.2-14 0"/>',
  spark: '<path d="M10.5 4.2c1.2 5.2 2 6 7.3 7.3-5.3 1.3-6.1 2.1-7.3 7.3-1.2-5.2-2-6-7.3-7.3 5.3-1.3 6.1-2.1 7.3-7.3Zm8-1.5v4.2m-2.1-2.1h4.2"/>',
  light: '<path d="M8.5 15.8c0-2.8-2.8-3.2-2.8-6.6a6.3 6.3 0 0 1 12.6 0c0 3.4-2.8 3.8-2.8 6.6Zm.8 3h5.4m-4.6 2.8h3.8"/>',
  skip: '<path d="M5.5 5.5v13l9.2-6.5ZM18.5 5.5v13"/>',
  moon: '<path d="M20.2 14.4A8.2 8.2 0 0 1 9.6 3.8a8.4 8.4 0 1 0 10.6 10.6Z"/>',
  volume: '<path d="M4.5 9.5h3.8l5-4v13l-5-4H4.5Z"/><path d="M16.5 8.8a4.8 4.8 0 0 1 0 6.4M19 6.5a8.2 8.2 0 0 1 0 11"/>'
};

function icon(name, size = 18) {
  const optStyle = name === 'play' ? ' style="transform:translateX(1px)"' : '';
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"${optStyle}>${symbols[name] || ''}</svg>`;
}

// Theme-adaptive translucent Xiaobu brand icon (inline UI) + standalone favicon version
const logoFavicon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none" aria-hidden="true">
  <rect x="4" y="4" width="56" height="56" rx="16" fill="#EDF4FC" stroke="#9EC4EA" stroke-width="2"/>
  <path d="M16 44q6-2.5 5.5-14C21 18 27.5 12 37 12c8.5 0 14 5.5 14 14.5 0 6.5-6.2 9.2-7.8 14.5l-.8 9.2Q26.5 56 16 44Z" fill="#FFFFFF" stroke="#28425B" stroke-width="2.6" stroke-linejoin="round"/>
  <path d="M50.8 25q1 2.2 5.4 3.2c3 1.4-3.2 5.6-9.5 3.2q-2.2-1.5.8-4.8Z" fill="#F0A548" stroke="#28425B" stroke-width="2.2" stroke-linejoin="round"/>
  <path d="M21 35q10 5 24 3.2l-.8 6.4q-12 2.4-24.8-4Z" fill="#3B8CE2" stroke="#28425B" stroke-width="2.2" stroke-linejoin="round"/>
  <ellipse cx="40.5" cy="24" rx="2.3" ry="2.8" fill="#223648"/>
  <ellipse cx="35.2" cy="29.5" rx="4.2" ry="2.2" fill="#F5B4A0"/>
</svg>`;

const logo = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none" aria-hidden="true">
  <rect x="4" y="4" width="56" height="56" rx="16" fill="var(--logo-tile, #EDF4FC)" stroke="var(--logo-rim, #9EC4EA)" stroke-width="2"/>
  <path d="M16 44q6-2.5 5.5-14C21 18 27.5 12 37 12c8.5 0 14 5.5 14 14.5 0 6.5-6.2 9.2-7.8 14.5l-.8 9.2Q26.5 56 16 44Z" fill="var(--duck-body, #FFFFFF)" stroke="var(--duck-stroke, #28425B)" stroke-width="2.6" stroke-linejoin="round"/>
  <path d="M50.8 25q1 2.2 5.4 3.2c3 1.4-3.2 5.6-9.5 3.2q-2.2-1.5.8-4.8Z" fill="var(--duck-bill, #F0A548)" stroke="var(--duck-stroke, #28425B)" stroke-width="2.2" stroke-linejoin="round"/>
  <path d="M21 35q10 5 24 3.2l-.8 6.4q-12 2.4-24.8-4Z" fill="var(--duck-scarf, #3B8CE2)" stroke="var(--duck-stroke, #28425B)" stroke-width="2.2" stroke-linejoin="round"/>
  <ellipse cx="40.5" cy="24" rx="2.3" ry="2.8" fill="var(--duck-stroke, #223648)"/>
  <ellipse cx="35.2" cy="29.5" rx="4.2" ry="2.2" fill="var(--duck-cheek, #F5B4A0)" opacity="0.82"/>
</svg>`;

// Calm unified icon mapping for task pic keys (preserving 100% v1.7 data compatibility)
const pictures = {
  room: 'home',
  desk: 'list',
  tea: 'mug',
  walk: 'leaf',
  art: 'pen',
  rest: 'sun',
  paper: 'book',
  bowl: 'mug',
  bag: 'flag',
  bed: 'moon'
};

function picture(name) {
  return icon(pictures[name] || 'leaf', 19);
}
