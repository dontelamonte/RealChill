import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { clients, filters } from './clients.js';

gsap.registerPlugin(ScrollTrigger);

const $ = (id) => document.getElementById(id);
const stage = $('stage');
const world = $('world');
const desk = $('desk');
const monitor = $('monitor');
const screen = $('screen');
const screenBg = $('screenBg');
const tunnel = $('tunnel');
const recordsEl = $('records');
const intro = $('intro');
const lineui = $('lineui');
const nav = $('nav');
const cue = $('scrollCue');

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const PALETTE = ['#2d3b4f', '#4a3a2c', '#1f3a35', '#5a2f3a', '#3c3c48', '#6b5a3e', '#24303f', '#40523f', '#55324f', '#6a4a2a', '#33465a', '#7a5c48'];
const LINE_START = 0.8; // timeline progress where the record line is settled

let tl = null;
let activeFilter = 'All';
let inLine = false;
let geo = null;

/* ---------- Build the DOM once ---------- */

const recs = clients.map((c, i) => {
  const btn = document.createElement('button');
  btn.className = 'rec';
  btn.type = 'button';
  btn.setAttribute('aria-label', `${c.name}, ${c.tags.join(' and ')}. Open record`);
  btn.innerHTML = `
    <div class="disc" aria-hidden="true"><div class="disc__label" style="background:${c.label}"></div></div>
    <div class="sleeve" style="background-color:${c.color};${c.cover ? `background-image:url(${c.cover})` : ''}">
      <span class="sleeve__num">${String(i + 1).padStart(2, '0')}</span>
      <span class="sleeve__name">${c.cover ? '' : c.name}</span>
    </div>`;
  btn.addEventListener('click', () => openDetail(i, btn));
  recordsEl.appendChild(btn);
  return btn;
});

// Tunnel: rings of small client screens around a warm core
const rings = [];
for (let k = 0; k < 6; k++) {
  const ring = document.createElement('div');
  ring.className = 'ring';
  const n = 10 + k * 4;
  for (let t = 0; t < n; t++) {
    const tile = document.createElement('div');
    tile.className = 'ring__tile';
    tile.style.background = PALETTE[(t + k * 3) % PALETTE.length];
    tile.dataset.a = String((360 / n) * t);
    ring.appendChild(tile);
  }
  tunnel.appendChild(ring);
  rings.push(ring);
}
const core = document.createElement('div');
core.className = 'tunnel__core';
tunnel.appendChild(core);

// Filters
filters.forEach((f) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'pill' + (f === 'All' ? ' pill--on' : '');
  b.textContent = f === 'All' ? `All ${clients.length}` : f;
  b.setAttribute('aria-pressed', String(f === 'All'));
  b.addEventListener('click', () => setFilter(f));
  b.dataset.filter = f;
  $('filters').appendChild(b);
});

// Studio client list and index list
$('studioClients').innerHTML = clients.map((c) => `<li>${c.name}</li>`).join('');
$('indexList').innerHTML = clients
  .map((c, i) => `<li><button type="button" data-i="${i}"><span class="index__name">${c.name}</span><span class="index__tags">${c.tags.join(' · ')} · ${c.year}</span></button></li>`)
  .join('');
$('indexList').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-i]');
  if (b) openDetail(Number(b.dataset.i), b);
});

/* ---------- Geometry ---------- */

function measure() {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const narrow = vw < 760;
  const sw = vw * (narrow ? 0.62 : 0.32);
  const sh = sw * (vh / vw);
  const bezel = Math.max(8, sw * 0.03);
  const sx = (vw - sw) / 2;
  const sy = Math.max(vh * 0.08, vh * 0.555 - sh - bezel);
  const S = vw / sw;

  // Record line (video 2 layout): one diagonal line, front record at bottom left
  const base = Math.min(vh * 0.36, vw * (narrow ? 0.42 : 0.23));
  const stepX = vw * (narrow ? 0.11 : 0.085);
  const stepY = vh * 0.05;
  const line = (j) => {
    const s = base * Math.max(0.45, 1 - j * 0.045);
    return { x: vw * 0.05 + stepX + j * stepX, y: vh * 0.8 - s - stepY - j * stepY, w: s, h: s, z: 100 - j };
  };

  return { vw, vh, sw, sh, sx, sy, bezel, S, line, stepX, stepY, narrow };
}

function layoutStatic(g) {
  gsap.set(monitor, { left: g.sx - g.bezel, top: g.sy - g.bezel, width: g.sw + g.bezel * 2, height: g.sh + g.bezel * 2 });
  gsap.set(screen, { x: g.sx, y: g.sy, scale: g.sw / g.vw });
  gsap.set(world, { transformOrigin: `${g.sx + g.sw / 2}px ${g.sy + g.sh / 2}px` });

  const vmin = Math.min(g.vw, g.vh);
  rings.forEach((ring, k) => {
    const r = vmin * (0.12 + k * 0.085);
    const tw = vmin * (0.05 + k * 0.022);
    const th = tw * 0.62;
    [...ring.children].forEach((tile) => {
      const a = Number(tile.dataset.a);
      const rad = (a * Math.PI) / 180;
      gsap.set(tile, { width: tw, height: th, xPercent: -50, yPercent: -50, x: r * Math.cos(rad), y: r * Math.sin(rad), rotation: a + 90 });
    });
  });
}

function ringPose(i, g) {
  // Client tiles sit on the bottom arc of the third ring (scaled 1.35 by the push in), first client at bottom left
  const vmin = Math.min(g.vw, g.vh);
  const k = 2;
  const r = vmin * (0.12 + k * 0.085) * 1.35;
  const tw = vmin * (0.05 + k * 0.022) * 1.35;
  const a = 150 - (i * 120) / (clients.length - 1);
  const rad = (a * Math.PI) / 180;
  const cx = g.vw / 2 + r * Math.cos(rad);
  const cy = g.vh / 2 + r * Math.sin(rad);
  return { x: cx - tw / 2, y: cy - (tw * 0.62) / 2, w: tw, h: tw * 0.62, rot: a + 90 };
}

/* ---------- The scroll timeline ---------- */

function build() {
  if (tl) { tl.scrollTrigger && tl.scrollTrigger.kill(); tl.kill(); }
  gsap.killTweensOf([world, desk, ...recs, core, intro, screenBg, recordsEl, cue, lineui]);
  geo = measure();
  const g = geo;
  layoutStatic(g);
  activeFilter = 'All';
  syncFilterButtons();

  // Starting states
  gsap.set(world, { x: 0, y: 0, scale: 1 });
  gsap.set(desk, { autoAlpha: 1 });
  gsap.set(rings, { scale: 1, autoAlpha: 1 });
  gsap.set(core, { scale: 1, autoAlpha: 1 });
  gsap.set(intro, { autoAlpha: 0, y: 20 });
  gsap.set(lineui, { autoAlpha: 0 });
  gsap.set(screenBg, { backgroundColor: '#09090b' });
  gsap.set(recordsEl, { x: 0, y: 0 });
  recs.forEach((r, i) => {
    const p = ringPose(i, g);
    gsap.set(r, { x: p.x, y: p.y, width: p.w, height: p.h, rotation: p.rot, rotationY: 0, zIndex: 100 - i, autoAlpha: 0, scale: 1 });
    gsap.set(r.querySelector('.disc'), { autoAlpha: 0, top: '0%' });
  });

  tl = gsap.timeline({ defaults: { ease: 'power2.inOut' } });

  // 01 to 02: hold on the desk, then push into the screen
  tl.to(cue, { autoAlpha: 0, duration: 0.6 }, 0.4)
    .to(world, { x: g.vw / 2 - (g.sx + g.sw / 2), y: g.vh / 2 - (g.sy + g.sh / 2), scale: g.S, duration: 2.2 }, 1.2)
    .to(rings, { scale: 1.35, duration: 2.2, ease: 'none' }, 1.2)
    .set(desk, { autoAlpha: 0 }, 3.45);

  // The tunnel keeps spinning; client tiles light up on its outer ring
  tl.to(recs, { autoAlpha: 1, duration: 0.5, stagger: 0.03, ease: 'power2.out' }, 3.3)
    .to(intro, { autoAlpha: 1, y: 0, duration: 0.5, ease: 'power2.out' }, 3.5);

  // 03: the tunnel unravels like a string, each client tile squaring up into a record
  tl.to(intro, { autoAlpha: 0, y: -10, duration: 0.4 }, 4.6)
    .to(rings, { scale: 1.9, autoAlpha: 0, duration: 1.6, stagger: { each: 0.15, from: 'end' }, ease: 'power2.in' }, 4.5)
    .to(core, { scale: 3, autoAlpha: 0, duration: 1, ease: 'power2.in' }, 5.6)
    .to(screenBg, { backgroundColor: '#f5f5f3', duration: 1.8, ease: 'none' }, 5.0);
  recs.forEach((r, i) => {
    const p = g.line(i);
    const at = 4.5 + i * 0.17;
    tl.to(r, { x: p.x, y: p.y, width: p.w, height: p.h, rotation: 0, rotationY: -40, duration: 1.2, ease: 'power3.inOut' }, at)
      .set(r, { zIndex: p.z }, at + 0.3)
      .to(r.querySelector('.disc'), { autoAlpha: 1, top: '-32%', duration: 0.5, ease: 'power2.out' }, at + 0.9);
  });

  // 04: the record line, gently drifting along its diagonal
  tl.to(lineui, { autoAlpha: 1, duration: 0.4 }, 7.6)
    .to(recordsEl, { x: -g.stepX, y: g.stepY, duration: 1.8, ease: 'none' }, 7.7)
    .to({}, { duration: 0.2 });

  inLine = null;
  if (reduceMotion) {
    tl.progress(1).pause();
    setLineState(true);
    return;
  }
  setLineState(false);

  ScrollTrigger.create({
    animation: tl,
    trigger: stage,
    start: 'top top',
    end: () => `+=${window.innerHeight * 7}`,
    pin: true,
    scrub: 0.8,
    onUpdate: (self) => setLineState(self.progress >= LINE_START),
  });
}

function setLineState(on) {
  if (on === inLine) return;
  inLine = on;
  nav.classList.toggle('is-on', on);
  lineui.classList.toggle('is-on', on);
  recs.forEach((r) => (r.style.pointerEvents = on ? 'auto' : 'none'));
  recs.forEach((r) => (r.tabIndex = on ? 0 : -1));
  if (!on && activeFilter !== 'All') resetFilter();
}

/* ---------- Filters ---------- */

function visibleIndexes(f) {
  return clients.map((c, i) => i).filter((i) => f === 'All' || clients[i].tags.includes(f));
}

function syncFilterButtons() {
  [...$('filters').children].forEach((b) => {
    const on = b.dataset.filter === activeFilter;
    b.classList.toggle('pill--on', on);
    b.setAttribute('aria-pressed', String(on));
  });
}

function setFilter(f) {
  if (!inLine) return;
  activeFilter = f;
  syncFilterButtons();
  const vis = visibleIndexes(f);
  recs.forEach((r, i) => {
    const j = vis.indexOf(i);
    if (j === -1) {
      gsap.to(r, { autoAlpha: 0, scale: 0.8, duration: 0.4, overwrite: 'auto' });
      r.tabIndex = -1;
    } else {
      const p = geo.line(j);
      gsap.to(r, { autoAlpha: 1, scale: 1, x: p.x, y: p.y, width: p.w, height: p.h, zIndex: p.z, duration: 0.7, ease: 'power3.inOut', overwrite: 'auto' });
      r.tabIndex = 0;
    }
  });
}

function resetFilter() {
  activeFilter = 'All';
  syncFilterButtons();
  recs.forEach((r, i) => {
    const p = geo.line(i);
    gsap.set(r, { autoAlpha: 1, scale: 1, x: p.x, y: p.y, width: p.w, height: p.h, zIndex: p.z });
  });
}

/* ---------- Record detail ---------- */

const detail = $('detail');
let current = 0;
let returnFocus = null;

function fillDetail(i) {
  const c = clients[i];
  current = i;
  $('detailMeta').textContent = `${String(i + 1).padStart(2, '0')} / ${clients.length} · ${c.year}`;
  $('detailName').textContent = c.name;
  $('detailLine').textContent = c.line;
  const sleeve = $('detailSleeve');
  sleeve.style.backgroundColor = c.color;
  sleeve.style.backgroundImage = c.cover ? `url(${c.cover})` : '';
  $('detailSleeveName').textContent = c.cover ? '' : c.name;
  const label = $('detailLabel');
  label.style.background = c.label;
  label.style.color = c.color;
  $('detailLabelName').textContent = c.name;
  const tracks = [...c.tags.map((t) => `[${t} work, described]`), '[Result with a number]', '[Result with a number]'];
  const sides = ['A1', 'A2', 'B1', 'B2', 'B3'];
  $('detailTracks').innerHTML = tracks.map((t, k) => `<li><span>${sides[k]}</span>${t}</li>`).join('');
}

function playDetailIn() {
  const disc = $('detailDisc');
  disc.classList.remove('is-spinning');
  gsap.fromTo($('detailSleeve'), { y: 40, rotationY: -30, autoAlpha: 0 }, { y: 0, rotationY: 0, autoAlpha: 1, duration: 0.7, ease: 'power3.out' });
  gsap.fromTo(disc, { xPercent: 0 }, { xPercent: 42, duration: 0.9, delay: 0.35, ease: 'power3.out', onComplete: () => !reduceMotion && disc.classList.add('is-spinning') });
  gsap.fromTo('.detail__info > *', { y: 16, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.5, stagger: 0.04, delay: 0.2, ease: 'power2.out' });
}

function openDetail(i, from) {
  returnFocus = from || null;
  fillDetail(i);
  detail.hidden = false;
  document.body.style.overflow = 'hidden';
  playDetailIn();
  $('detailClose').focus();
}

function closeDetail() {
  detail.hidden = true;
  document.body.style.overflow = '';
  if (returnFocus) returnFocus.focus();
}

function stepDetail(dir) {
  const vis = visibleIndexes(activeFilter);
  const k = vis.indexOf(current);
  const next = vis[(k + dir + vis.length) % vis.length];
  fillDetail(next);
  playDetailIn();
}

$('detailClose').addEventListener('click', closeDetail);
$('detailNext').addEventListener('click', () => stepDetail(1));
$('detailPrev').addEventListener('click', () => stepDetail(-1));
detail.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeDetail();
  if (e.key === 'ArrowRight') stepDetail(1);
  if (e.key === 'ArrowLeft') stepDetail(-1);
});

/* ---------- Index view ---------- */

const indexEl = $('index');
$('viewIndex').addEventListener('click', () => {
  indexEl.hidden = false;
  $('viewIndex').setAttribute('aria-pressed', 'true');
  $('viewCrate').setAttribute('aria-pressed', 'false');
  indexEl.querySelector('button').focus();
});
function closeIndex() {
  indexEl.hidden = true;
  $('viewIndex').setAttribute('aria-pressed', 'false');
  $('viewCrate').setAttribute('aria-pressed', 'true');
  $('viewIndex').focus();
}
$('indexClose').addEventListener('click', closeIndex);
$('viewCrate').addEventListener('click', () => { if (!indexEl.hidden) closeIndex(); });
indexEl.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeIndex(); });

/* ---------- Start ---------- */

// Slow constant spin on the tunnel rings, independent of scroll
rings.forEach((ring, k) => gsap.to(ring, { rotation: k % 2 ? -360 : 360, duration: 60 + k * 12, repeat: -1, ease: 'none' }));

build();

let resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    const st = ScrollTrigger.getAll()[0];
    const progress = st ? st.progress : 0;
    build();
    ScrollTrigger.refresh();
    const nst = ScrollTrigger.getAll()[0];
    if (nst) window.scrollTo(0, nst.start + (nst.end - nst.start) * progress);
  }, 200);
});
