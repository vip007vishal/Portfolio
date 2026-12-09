import './icons.js'; // sets window.ICONS before anything renders
import { $, env } from './util.js';
import { initScroll } from './scroll.js';
import { initUI } from './ui.js';
import { initMotion } from './motion.js';
import { initWork } from './work.js';
import { initFile } from './file.js';
import { initArchive } from './archive.js';
import { initTech } from './tech.js';
import { initCraft, initProcess } from './craft.js';
import { initLab } from './lab.js';
import { initContact } from './contact.js';
import { heroStatic, initHero } from './hero.js';

const { ScrollTrigger } = window;
const root = document.documentElement;
const intro = $('#intro');
const idle = (fn, timeout = 400) => (window.requestIdleCallback ? requestIdleCallback(fn, { timeout }) : setTimeout(fn, 60));

/* 1 · foundation: smooth scroll + the always-needed shell */
initScroll();
if (env.reduced) root.classList.add('no-motion');
initUI(); initFile(); initMotion();

/* 2 · brief, skippable opening. The veil lifts when fonts are ready (never later than 1.5 s). The headline
      reveal is pure CSS, keyed to html.is-open, so it never waits on JavaScript or WebGL. */
let opened = false, heroApi = null, heroStarted = false;
function startHero() { if (heroApi && opened && !heroStarted) { heroStarted = true; heroApi.start(); } }
function openSite() {
  if (opened) return; opened = true;
  intro.classList.add('is-done');
  root.classList.add('is-open');
  setTimeout(() => intro.remove(), 900);
  startHero(); ScrollTrigger.refresh();
}
$('#intro-skip').addEventListener('click', openSite);
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !opened) openSite(); });
Promise.race([
  Promise.all([document.fonts.ready, new Promise((r) => setTimeout(r, env.reduced ? 0 : 400))]),
  new Promise((r) => setTimeout(r, 1500))
]).then(openSite);

/* 3 · the rest of the page initialises in idle time, one module per task, after first paint */
const tasks = [initWork, initArchive, initTech, initCraft, initProcess, initLab, initContact];
function runTasks() {
  const next = tasks.shift();
  if (!next) { ScrollTrigger.sort(); ScrollTrigger.refresh(); restoreHash(); return; }
  idle(() => { next(); runTasks(); });
}
function restoreHash() { // a deep link such as #contact should land correctly once everything has been built
  const id = location.hash.slice(1), el = id && document.getElementById(id);
  if (el) requestAnimationFrame(() => el.scrollIntoView());
}
(document.readyState === 'complete' ? Promise.resolve() : new Promise((r) => addEventListener('load', r, { once: true }))).then(() => setTimeout(runTasks, 0));

/* 4 · the signature hero. Three.js is fetched lazily once the page is idle, so it cannot delay first paint. */
const canvas = $('#hero-canvas'), hero = $('#top');
async function bootHero() {
  try {
    if (env.reduced) { root.classList.add('no-webgl'); heroApi = heroStatic(canvas, hero); }
    else heroApi = await initHero(canvas, hero);
  } catch (err) {
    console.info('Hero is showing static art (' + (err && err.message) + ')');
    root.classList.add('no-webgl'); heroApi = heroStatic(canvas, hero);
  }
  startHero();
}
(document.readyState === 'complete' ? Promise.resolve() : new Promise((r) => addEventListener('load', r, { once: true }))).then(() => idle(bootHero, 1200));

/* 5 · keep ScrollTrigger honest once images and fonts settle */
document.fonts.ready.then(() => ScrollTrigger.refresh());
