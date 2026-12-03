// Drawings: gnomes, tavern scenes, move icons. All SVG strings.

export const LOOKS = {
  brawler: { hat: '#e2483d', tunic: '#3b6fb6', trim: '#f2c14e', label: 'Brawler' },
  tank: { hat: '#7d8a96', tunic: '#8a5a2b', trim: '#c9cfd4', label: 'Tank' },
  trickster: { hat: '#8e5bd6', tunic: '#2f8f6b', trim: '#f2c14e', label: 'Trickster' },
  Pip: { hat: '#3fa7e0', tunic: '#c9a04a', trim: '#2a0f17', label: 'Pip' },
  Bramble: { hat: '#7bc96f', tunic: '#6b4a2a', trim: '#e9dcc8', label: 'Bramble' },
  'Old Tock': { hat: '#b07be0', tunic: '#6d7a86', trim: '#f2c14e', label: 'Old Tock' },
};

export const BOSS_OF = { rusty: 'Pip', mush: 'Bramble', frost: 'Old Tock' };

const POSE = {
  idle: { fa: -25, ba: 20, fl: 0, bl: 0, w: 0 },
  punch: { fa: -92, ba: 25, fl: -12, bl: 12, w: 4 },
  kick: { fa: -40, ba: 40, fl: -88, bl: 6, w: -10 },
  block: { fa: -158, ba: -150, fl: 0, bl: 0, w: -3 },
  grab: { fa: -80, ba: -72, fl: -18, bl: 12, w: 6 },
  special: { fa: -95, ba: -98, fl: -22, bl: 12, w: 4, aura: 1 },
  fumble: { fa: 30, ba: -40, fl: 8, bl: -8, w: 8 },
  hit: { fa: 35, ba: 45, fl: 12, bl: -8, w: -12 },
  ko: { fa: -170, ba: -160, fl: -20, bl: -10, w: -84, x: 1 },
};

// gnome draws a fighter facing right (or left with flip).
// kind: 'brawler' | 'tank' | 'trickster' | a boss name. gold: golden hat.
export function gnome(kind, pose = 'idle', flip = false, gold = false) {
  const L = LOOKS[kind] ?? LOOKS.brawler;
  const p = POSE[pose] ?? POSE.idle;
  const hat = gold ? '#ffd25e' : L.hat;
  const tank = kind === 'tank', trick = kind === 'trickster', brawl = kind === 'brawler';
  const bodyW = tank ? 56 : 48, bodyX = tank ? 33 : 37;
  const hatTip = trick ? 'M41 50 L85 50 L44 -6 Z' : 'M41 50 L85 50 L50 2 Z';
  const fist = brawl ? 10.5 : 8.5;
  return `<svg class="gnome" viewBox="0 0 120 160" aria-hidden="true"><g transform="${flip ? 'translate(120 0) scale(-1 1)' : ''}">
  <ellipse cx="60" cy="154" rx="34" ry="5" fill="#0006"/><g transform="rotate(${p.w} 60 152)">
  ${p.aura ? '<ellipse cx="62" cy="90" rx="54" ry="68" fill="var(--acc)" opacity=".35"/>' : ''}
  <g transform="rotate(${p.bl} 50 118)"><rect x="44" y="114" width="12" height="36" rx="5" fill="#4a2a1e"/><ellipse cx="53" cy="150" rx="10" ry="5" fill="#24130d"/></g>
  <g transform="rotate(${p.ba} 46 88)"><rect x="40" y="86" width="12" height="32" rx="6" fill="${L.tunic}" style="filter:brightness(.75)"/><circle cx="46" cy="118" r="${fist - 1.5}" fill="#e7b896"/></g>
  <rect x="${bodyX}" y="78" width="${bodyW}" height="46" rx="15" fill="${L.tunic}"/>
  ${tank ? `<rect x="${bodyX}" y="88" width="${bodyW}" height="5" fill="${L.trim}" opacity=".8"/><rect x="${bodyX}" y="112" width="${bodyW}" height="5" fill="${L.trim}" opacity=".8"/>` : '<path d="M37 92 Q61 82 85 92" stroke="#0003" stroke-width="3" fill="none"/>'}
  <rect x="${bodyX}" y="104" width="${bodyW}" height="7" fill="#3a2414"/><rect x="56" y="103" width="10" height="9" rx="2" fill="${L.trim}"/>
  ${trick ? `<path d="M44 76 L80 76 L74 86 L62 82 L50 86 Z" fill="${L.trim}"/>` : ''}
  <g transform="rotate(${p.fl} 68 118)"><rect x="62" y="114" width="12" height="36" rx="5" fill="#5a3424"/><ellipse cx="73" cy="150" rx="10" ry="5" fill="#24130d"/></g>
  <circle cx="62" cy="60" r="17" fill="#f2c9a8"/><path d="M45 62 Q62 ${tank ? 104 : 100} 81 62 Q63 75 45 62" fill="#efe6dc"/><circle cx="75" cy="62" r="4.6" fill="#e08f74"/>
  ${p.x ? '<path d="M65 51l5 5M70 51l-5 5" stroke="#2a0f17" stroke-width="2"/>' : '<circle cx="68" cy="54" r="2.1" fill="#2a0f17"/><path d="M64 48l8 2" stroke="#2a0f17" stroke-width="2"/>'}
  <path d="${hatTip}" fill="${hat}"/><path d="${trick ? 'M44 -6 L85 50 L66 50Z' : 'M50 2 L85 50 L66 50Z'}" fill="#0000002e"/><rect x="39" y="45" width="48" height="8" rx="4" fill="${hat}"/>
  ${gold ? '<circle cx="50" cy="6" r="4" fill="#fff8d0"/>' : ''}
  <g transform="rotate(${p.fa} 72 88)"><rect x="66" y="86" width="12" height="32" rx="6" fill="${L.tunic}"/><circle cx="72" cy="119" r="${fist}" fill="#f2c9a8"/></g>
  </g></g></svg>`;
}

// Tavern scenes behind the arena and on the map cards.
export function scene(id) {
  const open = '<svg class="scene" viewBox="0 0 500 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">';
  let g = '';
  if (id === 'rusty' || id === 'duel') {
    g = `<rect width="500" height="300" fill="#3a1620"/>${[...Array(10)].map((_, i) => `<rect x="${i * 50}" y="0" width="47" height="300" fill="#43192a"/>`).join('')}
    <rect x="200" y="40" width="100" height="80" rx="6" fill="#1a2240"/><circle cx="262" cy="72" r="16" fill="#f6e9c0"/><rect x="200" y="78" width="100" height="5" fill="#5a2a1a"/><rect x="248" y="40" width="5" height="80" fill="#5a2a1a"/>
    <rect x="20" y="105" width="150" height="9" fill="#6a351f"/><rect x="330" y="105" width="150" height="9" fill="#6a351f"/>
    ${[30, 68, 106, 340, 378, 416, 454].map((x) => `<rect x="${x}" y="80" width="20" height="25" rx="3" fill="#b9763f"/><rect x="${x + 20}" y="86" width="6" height="12" rx="3" fill="none" stroke="#b9763f" stroke-width="3"/>`).join('')}
    ${[[60, 170], [440, 170]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="40" fill="#f2c14e" opacity=".14"/><rect x="${x - 5}" y="${y - 4}" width="10" height="24" fill="#f4ead8"/><ellipse cx="${x}" cy="${y - 9}" rx="4" ry="7" fill="#f2c14e"/>`).join('')}`;
  }
  if (id === 'mush') {
    g = `<defs><linearGradient id="mg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a1c1a"/><stop offset="1" stop-color="#163a2f"/></linearGradient></defs><rect width="500" height="300" fill="url(#mg)"/>
    ${[[50, 220, 70, '#ff7ad9'], [140, 200, 40, '#c86bff'], [450, 215, 80, '#ff7ad9'], [360, 195, 38, '#c86bff'], [250, 120, 50, '#ff9ae4']].map(([x, y, r, c]) => `<circle cx="${x}" cy="${y - r * 0.3}" r="${r * 1.5}" fill="${c}" opacity=".13"/><rect x="${x - r * 0.18}" y="${y - r * 0.3}" width="${r * 0.36}" height="${r * 1.6}" rx="${r * 0.1}" fill="#e9dcc8"/><path d="M${x - r} ${y - r * 0.2} Q${x} ${y - r * 1.4} ${x + r} ${y - r * 0.2} Z" fill="${c}"/><circle cx="${x - r * 0.35}" cy="${y - r * 0.55}" r="${r * 0.12}" fill="#fff" opacity=".8"/>`).join('')}
    ${[...Array(18)].map((_, i) => `<circle cx="${(i * 97) % 500}" cy="${((i * 61) % 240) + 10}" r="2.2" fill="#f6ff9e" opacity=".8"/>`).join('')}`;
  }
  if (id === 'frost') {
    g = `<defs><linearGradient id="fg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1a2d"/><stop offset="1" stop-color="#23476b"/></linearGradient></defs><rect width="500" height="300" fill="url(#fg)"/>
    <path d="M0 190 L90 90 L160 160 L250 60 L340 150 L420 80 L500 160 L500 300 L0 300Z" fill="#8fb5cc"/><path d="M90 90 L115 118 L70 115Z M250 60 L280 98 L225 94Z M420 80 L445 108 L400 106Z" fill="#f2fbff"/>
    <path d="M0 240 L120 200 L260 235 L380 195 L500 230 L500 300 L0 300Z" fill="#c9e6f5" opacity=".55"/>
    ${[...Array(30)].map((_, i) => `<circle cx="${(i * 83) % 500}" cy="${(i * 47) % 290}" r="${1.5 + (i % 3)}" fill="#fff" opacity=".85"/>`).join('')}`;
  }
  if (id === 'gold') {
    g = `<rect width="500" height="300" fill="#2f1c48"/>${[30, 130, 330, 430].map((x) => `<rect x="${x}" y="0" width="40" height="300" fill="#3d2560"/><rect x="${x - 6}" y="0" width="52" height="16" fill="#d9a83f"/><rect x="${x + 16}" y="16" width="8" height="284" fill="#d9a83f" opacity=".35"/>`).join('')}
    <path d="M215 40 L230 65 L250 38 L270 65 L285 40 L280 85 L220 85Z" fill="#ffd25e"/><rect x="220" y="85" width="60" height="8" fill="#d9a83f"/>
    ${[180, 320].map((x) => `<path d="M${x - 22} 0 L${x + 22} 0 L${x + 22} 90 L${x} 75 L${x - 22} 90Z" fill="#9e2a3a"/>`).join('')}`;
  }
  return open + g + '</svg>';
}

const ICON = {
  punch: '<rect x="4" y="9" width="20" height="14" rx="5" fill="currentColor"/><rect x="2" y="13" width="6" height="8" rx="3" fill="currentColor"/><path d="M10 9v7M15 9v7M20 9v7" stroke="#0006" stroke-width="1.6"/>',
  kick: '<path d="M9 2h8v13l8 3v7H6l1-5z" fill="currentColor"/><path d="M6 21h19" stroke="#0006" stroke-width="1.6"/>',
  grab: `<rect x="6" y="13" width="16" height="12" rx="4" fill="currentColor"/>${[7, 11, 15, 19].map((x) => `<rect x="${x}" y="4" width="3.4" height="12" rx="1.7" fill="currentColor"/>`).join('')}`,
  block: '<path d="M14 2l10 4v8c0 6-5 10-10 12C9 24 4 20 4 14V6z" fill="currentColor"/><path d="M14 6v16" stroke="#0006" stroke-width="1.6"/>',
  special: '<path d="M14 1l3.6 8 8.4 1-6.3 5.8 1.7 8.5L14 20l-7.4 4.3 1.7-8.5L2 10l8.4-1z" fill="currentColor"/>',
  fumble: '<path d="M8 8l12 12M20 8L8 20" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>',
  seal: '<circle cx="14" cy="14" r="10" fill="currentColor"/><path d="M14 8v7l4 3" stroke="#0007" stroke-width="2" fill="none"/>',
};
export const icon = (m) => `<svg viewBox="0 0 28 28" aria-hidden="true">${ICON[m] ?? ''}</svg>`;

export const spark = '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 0 L60 35 L100 30 L68 55 L90 95 L50 70 L10 95 L32 55 L0 30 L40 35Z" fill="#fff"/><path d="M50 18 L56 40 L80 38 L62 54 L74 78 L50 64 L26 78 L38 54 L20 38 L44 40Z" fill="var(--acc)"/></svg>';

export const CHARM_INFO = {
  'lucky-mug': { name: 'Lucky Mug', from: 'The Rusty Mug', text: '+10 max HP' },
  'thick-gloves': { name: 'Thick Gloves', from: 'Mushroom Inn', text: 'Blocks give +15 power' },
  'frost-boots': { name: 'Frost Boots', from: 'Frost Lodge', text: 'Never slip on ice' },
};

export const CLASS_INFO = {
  brawler: { hp: 100, text: 'Kicks deal 24', special: 'Keg Slam: 40 damage' },
  tank: { hp: 120, text: 'Blocks give 40 power; attacks deal 2 less', special: 'Iron Belly: 20 damage, heals 20' },
  trickster: { hp: 92, text: '+6 power whenever it gains power', special: 'Pickpocket: 26 damage, steals 30 power' },
};
