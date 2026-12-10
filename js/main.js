import './icons.js'; // sets window.ICONS before anything renders
import { $, env } from './util.js';
import { initScroll, scrollToSection } from './scroll.js';
import { CONFIG } from './data.js';
import { initUI } from './ui.js';
import { initMotion } from './motion.js';
import { initWork } from './work.js';
import { initFile } from './file.js';
import { initArchive } from './archive.js';
import { initTech } from './tech.js';
import { initCraft, initProcess } from './craft.js';
import { initLab } from './lab.js';
import { initContact } from './contact.js';
import { initCosmos } from './cosmos.js';
import { initHandoff } from './handoff.js';
import { initPaint } from './paint.js';
import { heroStatic, initHero } from './hero.js';

const { ScrollTrigger } = window;
const root = document.documentElement;
const intro = $('#intro');
const idle = (fn, timeout = 400) => (window.requestIdleCallback ? requestIdleCallback(fn, { timeout }) : setTimeout(fn, 60));

/* 1 · foundation: smooth scroll + the always-needed shell */
initScroll();
if (env.reduced) root.classList.add('no-motion');
initUI(); initFile(); initMotion(); initPaint();

/* 2 · the opening. First visit in a session, at the top of the page, with motion allowed: the portrait sequence
      (my photograph -> name -> monogram, all one particle population). Everything else gets the short veil.
      Deep links, reduced motion, repeat visits in the same session and any failure skip straight to the page.
      The headline reveal is pure CSS keyed to html.is-open, so content never waits on JavaScript or WebGL. */
const skipBtn = $('#intro-skip');
let opened = false, heroApi = null, heroStarted = false, introPlaying = false;
const seen = (() => { try { return sessionStorage.getItem('vp-intro') === '1'; } catch { return false; } })();
const forced = /[?&]intro=1/.test(location.search);
const wantPortrait = !!CONFIG.portrait && !env.reduced && (forced || (!seen && !location.hash.slice(1) && scrollY < 40));
if (wantPortrait) try { sessionStorage.setItem('vp-intro', '1'); } catch { /* storage blocked: the intro may replay, which is harmless */ }

function startHero() { // used by the plain (no-portrait) path
  if (heroApi && opened && !heroStarted) { heroStarted = true; heroApi.start(); }
}
function openSite() {
  if (opened) return; opened = true;
  intro.classList.add('is-done');
  root.classList.add('is-open');
  skipBtn.classList.add('is-gone'); setTimeout(() => skipBtn.remove(), 700);
  setTimeout(() => intro.remove(), 900);
  if (!introPlaying) startHero();
  ScrollTrigger.refresh();
}
skipBtn.addEventListener('click', () => { if (introPlaying && heroApi) { introPlaying = false; heroApi.skip(); } openSite(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !opened) skipBtn.click(); });

if (wantPortrait) {
  root.classList.add('is-intro');
  setTimeout(() => { if (!opened && !introPlaying) openSite(); }, 6000); // safety net: never trap a visitor behind a stalled load
} else {
  Promise.race([
    Promise.all([document.fonts.ready, new Promise((r) => setTimeout(r, env.reduced ? 0 : 400))]),
    new Promise((r) => setTimeout(r, 1500))
  ]).then(openSite);
}

let touched = false;
['wheel', 'touchstart', 'keydown'].forEach((t) => addEventListener(t, () => (touched = true), { passive: true, once: true }));

/* 3 · the rest of the page initialises in idle time, one module per task, after first paint */
const tasks = [initCosmos, initWork, initHandoff, initArchive, initTech, initCraft, initProcess, initLab, initContact];
function runTasks() {
  const next = tasks.shift();
  if (!next) { ScrollTrigger.sort(); ScrollTrigger.refresh(); restoreHash(); return; }
  idle(() => { try { next(); } catch (err) { console.error(`${next.name} failed to initialise`, err); if (next === initCosmos) root.classList.add('cosmos-flow'); } runTasks(); });   // one broken chapter must not take the rest with it
}
function restoreHash() { // a deep link such as #contact should land correctly once everything has been built
  const id = location.hash.slice(1);
  if (id && !touched) requestAnimationFrame(() => scrollToSection(id, { immediate: true }));   // never yank a visitor who has already started scrolling
}
(document.readyState === 'complete' ? Promise.resolve() : new Promise((r) => addEventListener('load', r, { once: true }))).then(() => setTimeout(runTasks, 0));

/* 4 · the signature hero. Three.js is fetched lazily once the page is idle, so it cannot delay first paint. */
const canvas = $('#hero-canvas'), hero = $('#top');
async function bootHero() {
  try {
    if (env.reduced) { root.classList.add('no-webgl'); heroApi = heroStatic(canvas, hero); }
    else heroApi = await initHero(canvas, hero, wantPortrait ? { portrait: CONFIG.portrait } : {});
  } catch (err) {
    console.info('Hero is showing static art (' + (err && err.message) + ')');
    root.classList.add('no-webgl'); heroApi = heroStatic(canvas, hero);
  }
  if (wantPortrait && !opened && heroApi.playIntro && heroApi.hasPortrait) {   // skipped before the hero was ready: stay skipped
    intro.classList.add('is-done'); // the veil lifts onto the dark stage; the sequence begins
    introPlaying = true;
    heroApi.playIntro({
      onOpen: () => { heroStarted = true; openSite(); },
      onDone: () => { introPlaying = false; }
    });
  } else {
    if (wantPortrait) { introPlaying = false; }
    openSite(); startHero();
  }
}
const ready = document.readyState === 'complete' ? Promise.resolve() : new Promise((r) => addEventListener('load', r, { once: true }));
if (wantPortrait) bootHero(); else ready.then(() => idle(bootHero, 1200));

/* 5 · keep ScrollTrigger honest once images and fonts settle */
document.fonts.ready.then(() => ScrollTrigger.refresh());
/* demonstrations, filters and lazy content change section heights after the triggers were measured */
let height = 0, pending = 0;
new ResizeObserver(([e]) => {
  const h = Math.round(e.contentRect.height);
  if (h === height) return;
  height = h; clearTimeout(pending); pending = setTimeout(() => ScrollTrigger.refresh(true), 220);   // `true`: wait until scrolling stops
}).observe($('#main'));
