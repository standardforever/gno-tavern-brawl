// Tavern Brawl web app: screens and the fight animation.
import { currentNetwork, NETWORKS, STAGES } from './config.js';
import { makeBackend } from './backend.js';
import { Game } from './game.js';
import { gnome, scene, icon, spark, BOSS_OF, CHARM_INFO, CLASS_INFO } from './art.js';
import { specialOf, C } from './rules.js';

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const gnot = (u) => `${(Number(u) / 1e6).toLocaleString(undefined, { maximumFractionDigits: 2 })} GNOT`;
const short = (a) => (a ? `${a.slice(0, 8)}…${a.slice(-4)}` : '');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const RANKS = [[0, 'Barhand'], [100, 'Brawler'], [250, 'Champion'], [450, 'Tavern Legend']];
const MOVE_INFO = {
  punch: { beats: 'Beats Grab', dmg: C.PunchDamage },
  kick: { beats: 'Beats Punch', dmg: C.KickDamage },
  grab: { beats: 'Beats Block, Kick', dmg: C.GrabDamage },
  block: { beats: 'Stops Punch, Kick', dmg: 0 },
};
const TAUNTS = {
  Pip: ['H-hi! Please go easy on me.', 'I-I sealed it! No peeking!', 'Okay… okay… your turn.', 'Ow! Not the face!'],
  Bramble: ['Every fight has a rhythm.', 'Hm. Patience.', 'Listen to the tavern.', 'A fair hit.'],
  'Old Tock': ['Tick, tock.', 'I have seen your moves.', 'Right on time.', 'A cog slipped…'],
};

const net = currentNetwork();
const backend = makeBackend(net);
const game = new Game(backend);
if (net.id === 'demo') globalThis.tavern = { backend, game }; // for poking at demo mode from the console
const S = { me: null, profile: null, balance: 0, live: true, busy: false, poll: null, fight: null, names: {}, autoReveal: new Set() };

/* ---------------- shell ---------------- */

function toast(msg, err = false) {
  const d = document.createElement('div');
  d.textContent = msg;
  if (err) d.className = 'err';
  $('#toast').append(d);
  setTimeout(() => d.remove(), err ? 7000 : 3500);
}

function setScene(id) { document.body.dataset.s = id; }

function renderBar() {
  const r = location.hash.split('/')[0] || '#home';
  $('#bar').innerHTML = `
    <a class="logo" href="#home">Tavern Brawl</a>
    <nav><a href="#home" class="${r === '#home' ? 'on' : ''}">Taverns</a><a href="#duels" class="${r === '#duels' ? 'on' : ''}">Duels</a></nav>
    <div class="right">
      <select id="net" aria-label="Network">${Object.values(NETWORKS).map((n) => `<option value="${n.id}" ${n.id === net.id ? 'selected' : ''}>${esc(n.name)}</option>`).join('')}</select>
      ${S.me ? `<span class="who"><span class="mono">${esc(net.id === 'demo' ? 'demo player' : short(S.me))}</span><b>${gnot(S.balance)}</b></span>`
        : `<button class="btn main" id="connect">Connect Adena</button>`}
    </div>`;
  $('#net').onchange = (e) => { location.search = `?net=${e.target.value}`; };
  $('#connect')?.addEventListener('click', connect);
  const notice = $('#notice');
  notice.hidden = true;
  if (!S.live) { notice.hidden = false; notice.textContent = `The game isn't answering on ${net.name} right now. Try again soon, or play the demo.`; }
  else if (net.id === 'demo') { notice.hidden = false; notice.textContent = 'Demo mode: everything runs in your browser with play money. Switch to Onyx testnet to fight on the real chain.'; }
}

async function refreshMe() {
  if (!S.me) return;
  try {
    [S.profile, S.balance] = await Promise.all([game.profile(), game.balance()]);
  } catch (e) { /* keep last */ }
}

async function connect() {
  try {
    S.me = await game.connect();
    await refreshMe();
    renderBar();
    route();
  } catch (e) {
    toast(e.message, true);
  }
}

async function act(label, fn) {
  if (S.busy) return;
  S.busy = true;
  document.body.classList.add('busy');
  if (net.id !== 'demo') toast(`${label}: confirm in Adena…`);
  try {
    await fn();
    await refreshMe();
    renderBar();
  } catch (e) {
    toast(e.message || String(e), true);
    throw e;
  } finally {
    S.busy = false;
    document.body.classList.remove('busy');
  }
}

function stopPoll() { if (S.poll) clearInterval(S.poll); if (S.ticker) clearInterval(S.ticker); S.poll = null; S.ticker = null; S.fight = null; }

async function nameOf(addr, f) {
  if (!addr) return 'waiting…';
  if (addr === S.me) return S.profile?.name || 'You';
  if (f?.boss && addr === f.b) return BOSS_OF[f.stage];
  if (backend.nameOf) return backend.nameOf(addr);
  if (!(addr in S.names)) {
    try { S.names[addr] = (await game.profile(addr))?.name || short(addr); } catch { S.names[addr] = short(addr); }
  }
  return S.names[addr];
}

function rankOf(xp) {
  let r = RANKS[0], next = null;
  for (const k of RANKS) { if (xp >= k[0]) r = k; else { next = k; break; } }
  return { name: r[1], at: r[0], next };
}

/* ---------------- router ---------------- */

function route() {
  stopPoll();
  renderBar();
  const [r, arg] = location.hash.slice(1).split('/');
  if (r === 'fight' && arg) return viewFight(Number(arg));
  if (r === 'duels') return viewDuels();
  return viewHome();
}

/* ---------------- home: your gnome and the taverns ---------------- */

async function viewHome() {
  setScene('rusty');
  const v = $('#view');
  const p = S.profile;
  let running = [];
  if (S.me) { try { running = await game.myFights(); } catch { /* ignore */ } }
  const cleared = p?.cleared ?? [];
  const cls = p?.class ?? 'brawler';

  const meHTML = !S.me ? `
    <div class="panel me">
      <div class="portrait">${gnome('brawler')}<div><h2>Pick a fight</h2><p class="small">Connect the Adena wallet to fight on ${esc(net.name)}, or try the demo with play money.</p></div></div>
      <button class="btn main" id="connect2">Connect Adena</button>
      ${net.id !== 'demo' ? '<a class="btn" href="?net=demo">Play the demo, no wallet</a>' : ''}
      <p class="small">Each round both gnomes pick a move at the same time. Moves are sealed first and opened together, so nobody can switch after seeing yours.</p>
    </div>` : (() => {
    const r = rankOf(p?.xp ?? 0);
    const pct = r.next ? Math.round(((p.xp - r.at) / (r.next[0] - r.at)) * 100) : 100;
    return `<div class="panel me">
      <div class="portrait">${gnome(cls, 'idle', false, p?.goldenHat)}<div>
        <h2>${esc(p?.name || 'Nameless gnome')}</h2>
        <p class="rank"><b>${r.name}</b></p><div class="bar-x"><i style="width:${pct}%"></i></div>
        <p class="small">${p?.xp ?? 0} XP${r.next ? ` · ${r.next[0] - p.xp} to ${r.next[1]}` : ''}</p></div></div>
      <form class="row" id="nameform"><input id="name" maxlength="20" placeholder="Fighter name" value="${esc(p?.name ?? '')}" aria-label="Fighter name"><button class="btn">Save name</button></form>
      <div><h3>Class</h3><div class="classes">${['brawler', 'tank', 'trickster'].map((c) => `
        <button data-class="${c}" aria-pressed="${c === cls}">${gnome(c)}<b>${c[0].toUpperCase() + c.slice(1)}</b><small>${CLASS_INFO[c].hp} HP</small></button>`).join('')}</div>
        <p class="small" style="margin-top:6px">${esc(CLASS_INFO[cls].text)}. Special: ${esc(CLASS_INFO[cls].special)}.</p></div>
      <div><h3>Charm</h3><div class="charms">${Object.entries(CHARM_INFO).map(([id, c]) => {
        const own = p?.charms?.includes(id), on = p?.equipped === id;
        return `<div class="charm ${own ? '' : 'locked'} ${on ? 'on' : ''}"><div><b>${c.name}</b><br><span class="small">${c.text} · ${own ? 'earned' : `beat ${c.from}`}</span></div>
          ${own ? `<button class="btn ${on ? 'on' : ''}" data-charm="${on ? 'none' : id}">${on ? 'Equipped' : 'Equip'}</button>` : ''}</div>`;
      }).join('')}</div></div>
      <div class="stats"><div><b>${p?.bossWins ?? 0}–${p?.bossLosses ?? 0}</b><span class="small">bosses</span></div><div><b>${p?.duelWins ?? 0}–${p?.duelLosses ?? 0}</b><span class="small">duels</span></div><div><b>${((p?.earned ?? 0) / 1e6).toFixed(2)}</b><span class="small">net GNOT</span></div></div>
    </div>`;
  })();

  const stageCard = (st, i) => {
    const open = !st.requires || cleared.includes(st.requires);
    const done = cleared.includes(st.id);
    const boss = BOSS_OF[st.id];
    return `<article class="tcard ${open ? '' : 'locked'}" data-s="${st.id}"><div class="mini">${scene(st.id)}${gnome(boss, 'idle', true)}</div><div class="body">
      <span class="tag">Stage ${i + 1} ${done ? '<span class="chip ok">Cleared</span>' : open ? '' : '<span class="chip">Locked</span>'}</span>
      <h3>${st.name}</h3><p class="small">Boss: ${boss}, ${st.bossHp} HP · ${st.rule}</p><p class="small">Reward: ${CHARM_INFO[st.charm].name}</p>
      <button class="btn ${open ? 'main' : ''}" data-stage="${st.id}" ${open && S.me ? '' : 'disabled'}>${!open ? `Beat ${STAGES.find((s) => s.id === st.requires).name}` : done ? 'Fight again' : 'Fight'}</button></div></article>`;
  };

  v.innerHTML = `<div class="wrap">
    ${running.length ? `<div class="resume">${(await Promise.all(running.map(async (f) => `<a href="#fight/${f.id}">${icon('seal')} Fight #${f.id}: vs ${esc(await nameOf(f.a === S.me ? f.b : f.a, f))}, round ${f.round || 1} · Continue</a>`))).join('')}</div>` : ''}
    <div class="home">${meHTML}<div>
      <div class="taverns">${STAGES.map(stageCard).join('')}
        <article class="tcard" data-s="gold"><div class="mini">${scene('gold')}${gnome('trickster', 'idle', true)}</div><div class="body">
          <span class="tag">Real GNOT</span><h3>Duels</h3><p class="small">Lock a stake, fight another player. The winner takes the pot minus a 2% tavern fee.</p>
          <a class="btn main" href="#duels">Open the duel board</a></div></article>
      </div></div></div></div>`;

  $('#connect2')?.addEventListener('click', connect);
  $('#nameform')?.addEventListener('submit', (e) => { e.preventDefault(); act('Saving name', () => game.setName($('#name').value.trim())).then(viewHome, () => {}); });
  v.querySelectorAll('[data-class]').forEach((b) => b.addEventListener('click', () => act('Changing class', () => game.setClass(b.dataset.class)).then(viewHome, () => {})));
  v.querySelectorAll('[data-charm]').forEach((b) => b.addEventListener('click', () => act('Equipping', () => game.equipCharm(b.dataset.charm)).then(viewHome, () => {})));
  v.querySelectorAll('[data-stage]').forEach((b) => b.addEventListener('click', async () => {
    let id;
    try { await act('Starting the fight', async () => { id = await game.startBoss(b.dataset.stage); }); } catch { return; }
    location.hash = `#fight/${id}`;
  }));
}

/* ---------------- duels board ---------------- */

async function viewDuels() {
  setScene('gold');
  const v = $('#view');
  let duels = [];
  try { duels = await game.openDuels(); } catch (e) { toast(e.message, true); }
  const mine = duels.filter((d) => d.a === S.me), others = duels.filter((d) => d.a !== S.me);
  const rows = await Promise.all(others.map(async (d) => `<div class="drow">${gnome(d.classA)}<div class="info"><b>${esc(await nameOf(d.a))}</b><br><span class="small">${esc(d.classA)}${d.charmA !== 'none' ? ` · ${esc(CHARM_INFO[d.charmA]?.name ?? d.charmA)}` : ''} · ${d.maxA} HP</span></div>
      <span class="stake">${d.stake ? gnot(d.stake) : 'Friendly'}</span><button class="btn main" data-join="${d.id}" data-stake="${d.stake}" ${S.me ? '' : 'disabled'}>Fight</button></div>`));

  v.innerHTML = `<div class="wrap"><div class="duels">
    <div class="panel"><h2>Start a duel</h2>
      <p class="small">Lock a stake in the realm. Whoever accepts locks the same. The winner gets both minus a 2% tavern fee, paid by the realm itself.</p>
      <div class="stakes">${[0, 1, 5, 10].map((g) => `<button class="btn" data-preset="${g}">${g ? `${g} GNOT` : 'Friendly'}</button>`).join('')}</div>
      <form class="row" id="duelform"><input id="stake" type="number" min="0" step="0.1" value="1" aria-label="Stake in GNOT" style="width:110px"><span>GNOT</span><button class="btn main" ${S.me ? '' : 'disabled'}>Create duel</button></form>
      ${S.me ? '' : '<p class="small" style="margin-top:8px">Connect Adena to create or join duels.</p>'}
      ${mine.length ? `<h3 style="margin-top:16px">Your open duels</h3>${mine.map((d) => `<div class="drow"><div class="info">Duel #${d.id} · ${d.stake ? gnot(d.stake) : 'Friendly'}<br><span class="small">Waiting for an opponent</span></div><a class="btn" href="#fight/${d.id}">View</a><button class="btn" data-cancel="${d.id}">Cancel</button></div>`).join('')}` : ''}
    </div>
    <div><h2 style="margin-bottom:12px">Open challenges</h2><div class="dlist">${rows.join('') || '<div class="empty">No open challenges right now. Start one and share the link.</div>'}</div></div>
  </div></div>`;

  v.querySelectorAll('[data-preset]').forEach((b) => b.addEventListener('click', () => { $('#stake').value = b.dataset.preset; }));
  $('#duelform').addEventListener('submit', async (e) => {
    e.preventDefault();
    const ugnot = Math.round(Number($('#stake').value) * 1e6);
    if (!(ugnot >= 0)) return toast('Enter a stake of 0 or more GNOT', true);
    let id;
    try { await act('Creating the duel', async () => { id = await game.createDuel(ugnot); }); } catch { return; }
    location.hash = `#fight/${id}`;
  });
  v.querySelectorAll('[data-join]').forEach((b) => b.addEventListener('click', async () => {
    const id = Number(b.dataset.join);
    try { await act('Joining the duel', () => game.joinDuel(id, Number(b.dataset.stake))); } catch { return; }
    location.hash = `#fight/${id}`;
  }));
  v.querySelectorAll('[data-cancel]').forEach((b) => b.addEventListener('click', () => act('Cancelling', () => game.cancelDuel(Number(b.dataset.cancel))).then(viewDuels, () => {})));
}

/* ---------------- the fight ---------------- */

function kindOf(f, side) {
  if (f.boss && side === 1) return BOSS_OF[f.stage];
  return side === 0 ? f.classA : f.classB;
}

function turn(f, height) {
  const side = game.sideOf(f), boss = BOSS_OF[f.stage];
  const out = { side, canPlay: false, action: null, text: '', cards: [null, null] };
  const mine = side === 0 ? f.actedA : f.actedB, theirs = side === 0 ? f.actedB : f.actedA;
  if (f.phase === 'done' || f.phase === 'cancelled') return out;
  if (f.boss) {
    if (f.phase === 'house') out.text = `${boss} is sealing a move…`;
    if (f.phase === 'player') { out.text = side === 0 ? `${boss} has sealed a move. Pick yours.` : `${boss} has sealed a move.`; out.canPlay = side === 0; out.action = 'play'; out.cards = [null, 'down']; }
    if (f.phase === 'house-reveal') { out.text = `${boss} is opening the seal…`; out.cards = ['down', 'down']; }
  } else {
    const me = side, them = 1 - side;
    if (f.phase === 'open') out.text = side === 0 ? 'Waiting for someone to accept your challenge…' : 'This duel is waiting for an opponent.';
    if (f.phase === 'commit') {
      out.cards[me < 0 ? 0 : me] = (me < 0 ? f.actedA : mine) ? 'down' : null;
      out.cards[me < 0 ? 1 : them] = (me < 0 ? f.actedB : theirs) ? 'down' : null;
      if (side < 0) out.text = 'Both fighters are sealing their moves…';
      else if (mine) out.text = 'Your move is sealed. Waiting for your opponent…';
      else { out.text = theirs ? 'Your opponent has sealed. Seal your move.' : 'Seal your move.'; out.canPlay = true; out.action = 'seal'; }
    }
    if (f.phase === 'reveal') {
      out.cards = ['down', 'down'];
      if (side < 0) out.text = 'Both moves are sealed. Opening…';
      else if (mine) out.text = 'Waiting for your opponent to open their seal…';
      else { out.text = 'Both moves are sealed. Open yours.'; out.action = 'reveal'; }
    }
  }
  out.timedOut = height > f.deadline && f.deadline > 0;
  return out;
}

// Clocks: the chain says how many seconds each player had at its last block;
// between polls the page counts down locally.
function clockNow(side) {
  const c = S.fight?.clock;
  if (!c) return null;
  return c.left[side] - (c.running[side] ? Date.now() / 1000 - c.at : 0);
}
function clockText(left) {
  if (left === null) return '';
  const t = Math.max(0, Math.ceil(left));
  return `⏱ ${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
}
function tickClocks() {
  document.querySelectorAll('.clk').forEach((el) => {
    const side = Number(el.dataset.side), left = clockNow(side);
    el.textContent = left !== null && left <= 0 && S.fight?.clock.running[side] ? '⏱ 0:00 out of time' : clockText(left);
    el.classList.toggle('low', left !== null && left < 20 && S.fight?.clock.running[side]);
    el.classList.toggle('on', !!S.fight?.clock.running[side]);
  });
  const claim = $('#claim');
  if (claim) claim.hidden = !outOfTimeSide(S.fight?.g);
}
function outOfTimeSide(g) {
  if (!g || g.phase === 'done' || g.phase === 'open' || g.phase === 'cancelled') return null;
  if (g.boss && (g.phase === 'house' || g.phase === 'house-reveal')) return null;
  // The chain says who is out of time as of its last block, so a claim
  // shown here won't be refused for being early.
  if (g.outA) return { side: 0 };
  if (g.outB) return { side: 1 };
  return null;
}

function hudSide(f, side, name) {
  const hp = side ? f.hpB : f.hpA, max = side ? f.maxB : f.maxA, pw = side ? f.powB : f.powA;
  const charm = side ? f.charmB : f.charmA;
  return `<div class="side ${side ? 'r' : 'l'}"><b>${esc(name)}</b><div class="hp"><i style="width:${max ? Math.round((hp / max) * 100) : 0}%"></i></div>
    <div class="pw ${pw >= 100 ? 'full' : ''}"><i style="width:${pw}%"></i></div><small>${hp} HP · power ${pw >= 100 ? 'FULL' : `${pw}%`}${charm && charm !== 'none' ? ` · ${esc(CHARM_INFO[charm]?.name ?? charm)}` : ''}</small>
    ${f.boss && side === 1 ? '' : `<span class="clk" data-side="${side}">${clockText(clockNow(side))}</span>`}</div>`;
}

function cardHTML(state, move) {
  if (!state) return '<div class="pcard empty"><div class="inner"><div class="face back">' + icon('seal') + '</div></div></div>';
  return `<div class="pcard ${state === 'up' ? 'up' : ''}"><div class="inner"><div class="face back">${icon('seal')}</div><div class="face front">${icon(move ?? 'seal')}<span>${esc(move ?? '')}</span></div></div></div>`;
}

function arenaHTML(f, names, o = {}) {
  const t = o.turn ?? { cards: [null, null], text: '' };
  const poses = o.poses ?? [f.phase === 'done' && f.winner === 1 ? 'ko' : 'idle', f.phase === 'done' && f.winner === 0 ? 'ko' : 'idle'];
  const cards = o.cards ?? t.cards;
  const gold = [f.a === S.me && S.profile?.goldenHat, false];
  let h = scene(f.boss ? f.stage : 'duel') + '<div class="floor"></div>';
  h += `<div class="hud">${hudSide(f, 0, names[0])}<div class="rnd">${f.round ? `Round ${f.round}` : 'Ready'}<small>${f.boss ? esc(STAGES.find((s) => s.id === f.stage)?.rule ?? '') : f.stake ? `${gnot(f.stake * 2)} pot` : 'Friendly duel'}</small></div>${hudSide(f, 1, names[1])}</div>`;
  h += `<div class="fw f0 ${o.anim?.[0] ?? ''}">${gnome(kindOf(f, 0), poses[0], false, gold[0])}</div><div class="fw f1 ${o.anim?.[1] ?? ''}">${gnome(kindOf(f, 1), poses[1], true)}</div>`;
  h += `<div class="table">${cardHTML(cards[0], o.moves?.[0])}${cardHTML(cards[1], o.moves?.[1])}</div>`;
  if (o.status) h += `<div class="status">${o.status}</div>`;
  else if (t.text && f.phase !== 'done') h += `<div class="status"><p>${esc(t.text)}</p></div>`;
  for (const s of o.sparks ?? []) h += `<div class="spark k${s}">${spark}</div>`;
  for (const [s, txt, heal] of o.dmg ?? []) h += `<div class="dmg d${s} ${heal ? 'heal' : ''}">${txt}</div>`;
  if (f.boss && !o.status && f.phase !== 'done') {
    const lines = TAUNTS[BOSS_OF[f.stage]];
    h += `<div class="bubble">${esc(lines[(f.round + f.history.length) % lines.length])}</div>`;
  }
  if (f.phase === 'done' && !o.noOverlay) h += koHTML(f);
  return h;
}

function koHTML(f) {
  const side = game.sideOf(f);
  const won = f.winner === side, draw = f.winner === 2;
  const st = STAGES.find((s) => s.id === f.stage);
  let extra = '';
  if (f.boss && won) {
    const idx = STAGES.findIndex((s) => s.id === f.stage), next = STAGES[idx + 1];
    extra = `<p class="rule">${CHARM_INFO[st.charm].name} is yours (first win), plus XP</p>
      <div class="row" style="justify-content:center">${next ? `<button class="btn main" data-again="${next.id}">Next: ${next.name}</button>` : ''}<a class="btn" href="#home">Back to the taverns</a></div>`;
  } else if (f.boss) {
    extra = `<div class="row" style="justify-content:center"><button class="btn main" data-again="${f.stage}">Rematch</button><a class="btn" href="#home">Back to the taverns</a></div>`;
  } else {
    const pot = f.stake * 2, prize = pot - Math.floor(pot * 0.02);
    extra = `${f.stake ? `<p class="rule">${draw ? 'Draw: both stakes returned' : `${won ? 'You win' : 'Winner takes'} ${gnot(prize)}`}</p>` : ''}<div class="row" style="justify-content:center"><a class="btn main" href="#duels">Back to the duel board</a></div>`;
  }
  if (f.phase === 'cancelled') return `<div class="ov"><span class="ko">Cancelled</span><a class="btn" href="#duels">Back</a></div>`;
  return `<div class="ov"><span class="ko">${draw ? 'Draw' : 'K.O.!'}</span><h2>${side < 0 ? '' : draw ? 'Nobody stands' : won ? 'You win!' : 'You hit the floor'}</h2><p class="small">${esc(f.reason)}</p>${extra}</div>`;
}

function handHTML(f, t) {
  const myPow = t.side === 1 ? f.powB : f.powA;
  const cls = t.side === 1 ? f.classB : f.classA;
  const sp = specialOf(cls);
  const enabled = t.canPlay && !S.busy;
  return ['punch', 'kick', 'grab', 'block'].map((m) => {
    const dmg = m === 'kick' && cls === 'brawler' ? C.KickDamage + C.BrawlerKickBonus : MOVE_INFO[m].dmg - (cls === 'tank' && MOVE_INFO[m].dmg ? C.TankDamageCut : 0);
    return `<button class="mcard" data-move="${m}" ${enabled ? '' : 'disabled'}>${icon(m)}<b>${m[0].toUpperCase() + m.slice(1)}</b><small>${MOVE_INFO[m].beats}${dmg ? ` · ${dmg}` : ' · +power'}</small></button>`;
  }).join('') + `<button class="mcard sp" data-move="special" ${enabled && myPow >= 100 ? '' : 'disabled'}>${icon('special')}<b>${esc(sp.name)}</b><small>${myPow >= 100 ? `Ready! ${sp.damage} dmg` : `Power ${myPow}%`}</small></button>`;
}

function logHTML(f, names) {
  if (!f.history.length) return '<div class="small">No rounds yet.</div>';
  return [...f.history].reverse().map((r) => `<div><b>Round ${r.n}</b> · ${esc(names[0])} ${esc(r.a)}, ${esc(names[1])} ${esc(r.b)}<br>${esc(r.text)} · ${r.hpA}–${r.hpB} HP</div>`).join('');
}

async function viewFight(id) {
  const v = $('#view');
  let f;
  try { f = await game.fight(id); } catch (e) { toast(e.message, true); }
  if (!f) { v.innerHTML = '<div class="wrap"><div class="empty">Fight not found.</div></div>'; return; }
  setScene(f.boss ? f.stage : 'duel');
  const names = [await nameOf(f.a, f), await nameOf(f.b, f)];
  const title = f.boss ? STAGES.find((s) => s.id === f.stage)?.name : `Duel #${f.id}`;
  v.innerHTML = `<div class="wrap"><div class="ftitle"><a class="btn" href="${f.boss ? '#home' : '#duels'}">← Back</a><h2>${esc(title)}</h2>
      ${f.stake ? `<span class="chip">${gnot(f.stake)} each</span>` : ''}<span class="chip">Fight #${f.id}</span>
      ${net.gnoweb ? `<a class="small" href="${net.gnoweb}/${net.realm.replace('gno.land/', '')}:fight/${f.id}" target="_blank" rel="noopener">See it on gnoweb</a>` : ''}</div>
    <div class="fightgrid"><section><div class="arena" id="arena"></div><div class="hand" id="hand"></div><div class="actions" id="actions"></div></section>
    <aside class="panel"><h3>Rounds</h3><div class="log" id="log"></div>
      <p class="small" style="margin-top:10px">⏱ Each player has 90 seconds, plus 10 every round. Your clock only runs while the game waits for you. Run out and you lose.</p>
      <div class="chart"><span><b>Punch</b> beats Grab</span><span><b>Kick</b> beats Punch</span><span><b>Grab</b> beats Block and Kick</span><span><b>Block</b> stops Punch and Kick, +power</span><span><b>Special</b> needs full power</span></div></aside></div></div>`;

  S.fight = { id, seen: f.history.length, animating: false, names };
  let height = 0;
  const draw = (g) => {
    const t = turn(g, height);
    S.fight.g = g;
    S.fight.clock = { left: [g.clockA ?? 0, g.clockB ?? 0], running: [!!g.runningA, !!g.runningB], at: Date.now() / 1000 };
    $('#arena').innerHTML = arenaHTML(g, S.fight.names, { turn: t });
    $('#hand').innerHTML = g.phase === 'done' || t.side < 0 ? '' : handHTML(g, t);
    const acts = [];
    if (t.action === 'reveal') acts.push('<button class="btn main" id="reveal">Open my seal</button>');
    const out = outOfTimeSide(g);
    const mySide = t.side;
    acts.push(`<span id="claim" ${out ? '' : 'hidden'}><button class="btn main" id="timeout">${out && out.side === mySide ? 'Your clock ran out' : 'Claim the win: out of time'}</button></span>`);
    if (g.boss && (g.phase === 'house' || g.phase === 'house-reveal') && t.timedOut) acts.push('<button class="btn" id="housetimeout">The house is stalling: end this fight</button>');
    if (g.phase === 'open' && t.side === 0) acts.push(`<button class="btn" id="cancel">Cancel duel</button><span class="small">Share this page so a friend can accept: ${esc(location.href)}</span>`);
    $('#actions').innerHTML = acts.join('');
    $('#log').innerHTML = logHTML(g, S.fight.names);
    bindFight(g, t);
    if (t.action === 'reveal' && !S.autoReveal.has(`${g.id}:${g.round}`) && game.sealedMove(g.id, g.round)) {
      S.autoReveal.add(`${g.id}:${g.round}`);
      reveal(g);
    }
  };
  const bindFight = (g, t) => {
    $('#hand').querySelectorAll('[data-move]').forEach((b) => b.addEventListener('click', () => {
      const move = b.dataset.move;
      const fn = t.action === 'play' ? () => game.play(g.id, move) : () => game.seal(g.id, g.round, move);
      act(t.action === 'play' ? `Playing ${move}` : `Sealing ${move}`, fn).then(tick, () => {});
    }));
    $('#reveal')?.addEventListener('click', () => reveal(g));
    $('#timeout')?.addEventListener('click', () => act('Claiming the win', () => game.claimTimeout(g.id)).then(tick, () => {}));
    $('#housetimeout')?.addEventListener('click', () => act('Ending the fight', () => game.claimTimeout(g.id)).then(tick, () => {}));
    $('#cancel')?.addEventListener('click', () => act('Cancelling', () => game.cancelDuel(g.id)).then(tick, () => {}));
    $('#arena').querySelectorAll('[data-again]').forEach((b) => b.addEventListener('click', async () => {
      let nid;
      try { await act('Starting the fight', async () => { nid = await game.startBoss(b.dataset.again); }); } catch { return; }
      location.hash = `#fight/${nid}`;
    }));
  };
  const reveal = (g) => act('Opening your seal', () => game.reveal(g.id, g.round)).then(tick, () => {});

  async function tick() {
    if (!S.fight || S.fight.id !== id || S.fight.animating) return;
    let g;
    try { [g, height] = await Promise.all([game.fight(id), game.height().catch(() => 0)]); } catch { return; }
    if (!S.fight || S.fight.id !== id) return;
    if (g.b && S.fight.names[1] === 'waiting…') S.fight.names[1] = await nameOf(g.b, g);
    if (g.history.length > S.fight.seen) {
      S.fight.animating = true;
      await animateRound(g, S.fight.seen);
      if (!S.fight || S.fight.id !== id) return; // left the fight during the animation
      S.fight.seen = g.history.length;
      S.fight.animating = false;
      if (g.phase === 'done') { await refreshMe(); renderBar(); }
    }
    draw(g);
  }

  try { height = await game.height(); } catch { /* ignore */ }
  draw(f);
  S.poll = setInterval(tick, net.id === 'demo' ? 700 : 2500);
  S.ticker = setInterval(tickClocks, 250);
}

// The reveal: both cards flip together, the gnomes act it out, damage pops.
async function animateRound(g, seenBefore) {
  const r = g.history[g.history.length - 1];
  const prev = g.history.length >= 2 ? g.history[g.history.length - 2] : { hpA: g.maxA, hpB: g.maxB };
  const names = S.fight.names;
  const before = { ...g, hpA: prev.hpA, hpB: prev.hpB, phase: 'reveal', round: r.n };
  const moves = [r.a, r.b];
  const el = $('#arena');
  if (!el || !S.fight) return;
  $('#hand')?.querySelectorAll('button').forEach((b) => { b.disabled = true; });
  el.innerHTML = arenaHTML(before, names, { cards: ['down', 'down'], moves, status: '<p>Opening the seals…</p>', noOverlay: true });
  await sleep(450);
  el.querySelectorAll('.pcard').forEach((c) => c.classList.add('up'));
  await sleep(750);
  const atk = (m) => m !== 'block' && m !== 'fumble';
  el.innerHTML = arenaHTML(before, names, { cards: ['up', 'up'], moves, poses: moves, anim: [atk(r.a) ? 'lunge0' : '', atk(r.b) ? 'lunge1' : ''], noOverlay: true,
    status: `<div class="big">${esc(r.a)} vs ${esc(r.b)}</div>` });
  await sleep(550);
  const d0 = prev.hpA - r.hpA, d1 = prev.hpB - r.hpB;
  const dmg = [], sparks = [];
  if (d0 > 0) { dmg.push([0, `-${d0}`]); sparks.push(0); } else if (d0 < 0) dmg.push([0, `+${-d0}`, true]);
  if (d1 > 0) { dmg.push([1, `-${d1}`]); sparks.push(1); } else if (d1 < 0) dmg.push([1, `+${-d1}`, true]);
  const after = { ...before, hpA: r.hpA, hpB: r.hpB, powA: g.powA, powB: g.powB };
  el.innerHTML = arenaHTML(after, names, { cards: ['up', 'up'], moves, poses: [d0 > 0 ? 'hit' : r.a, d1 > 0 ? 'hit' : r.b], anim: [d0 > 0 ? 'shake' : '', d1 > 0 ? 'shake' : ''], dmg, sparks, noOverlay: true,
    status: `<div class="big">${d1 > 0 && d0 <= 0 ? 'Hit!' : d0 > 0 && d1 <= 0 ? 'Ouch!' : 'Clash!'}</div><p>${esc(r.text)}</p>` });
  await sleep(1500);
}

/* ---------------- start ---------------- */

window.addEventListener('hashchange', route);
(async () => {
  S.live = await backend.isLive();
  if (net.id === 'demo') {
    S.me = await game.connect();
    await refreshMe();
  } else if (globalThis.adena) {
    // Reconnect quietly if this site was already approved in Adena.
    try {
      const acct = await globalThis.adena.GetAccount();
      if (acct?.status === 'success' && acct.data?.chainId === net.chainId) { S.me = acct.data.address; game.me = S.me; await refreshMe(); }
    } catch { /* not connected yet */ }
  }
  route();
})();
