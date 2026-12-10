import { $, $$, env } from './util.js';
import { scrollTo, scrollToSection, lockScroll, unlockScroll } from './scroll.js';

const SECTIONS = [['top', 'Intro'], ['cosmos', 'Approach'], ['work', 'Work'], ['archive', 'Archive'], ['tech', 'Ecosystem'], ['craft', 'Craft'], ['about', 'About'], ['process', 'Process'], ['lab', 'Lab'], ['contact', 'Contact']];

export function initUI() {
  const { gsap } = window;

  /* ---- anchors: all in-page links go through the scroll controller ---- */
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || a.getAttribute('href') === '#') return;
    const id = a.getAttribute('href').slice(1);
    const t = document.getElementById(id);
    if (!t) return;
    e.preventDefault();
    closeMenu();
    if (a.classList.contains('skip')) { t.focus({ preventScroll: true }); scrollTo(t, { immediate: true }); return; }
    scrollToSection(id);
    history.replaceState(null, '', id === 'top' ? location.pathname : '#' + id);
  });
  $('#to-top').addEventListener('click', () => scrollTo(0));

  /* ---- menu ---- */
  const menu = $('#menu'), btn = $('#menu-btn');
  let open = false;
  const items = $$('.menu__list li');
  const behind = ['#main', '.foot'].map((s) => $(s));                 // not reachable by keyboard while the menu covers them
  function openMenu() {
    if (open) return; open = true;
    behind.forEach((n) => (n.inert = true));
    $('#bar').classList.remove('is-away');
    gsap.killTweensOf(menu); gsap.killTweensOf(items);                  // a half-finished close must not hide the menu we are opening
    menu.hidden = false; menu.classList.add('is-open');
    btn.setAttribute('aria-expanded', 'true'); lockScroll();
    if (env.reduced) { menu.style.clipPath = 'inset(0)'; return; }
    gsap.fromTo(menu, { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: 0.9, ease: 'expo.inOut' });
    gsap.fromTo(items, { yPercent: 100, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.9, ease: 'expo.out', stagger: 0.045, delay: 0.35 });
    items[0].querySelector('a').focus({ preventScroll: true });
  }
  function closeMenu() {
    if (!open) return; open = false;
    behind.forEach((n) => (n.inert = false));
    gsap.killTweensOf(menu); gsap.killTweensOf(items); gsap.set(items, { yPercent: 0, opacity: 1 });
    btn.setAttribute('aria-expanded', 'false'); unlockScroll();
    const done = () => { menu.classList.remove('is-open'); menu.hidden = true; };
    if (env.reduced) { menu.style.clipPath = ''; done(); return; }
    gsap.to(menu, { clipPath: 'inset(100% 0 0 0)', duration: 0.7, ease: 'expo.inOut', onComplete: () => { menu.style.clipPath = ''; done(); } });
  }
  btn.addEventListener('click', () => (open ? closeMenu() : openMenu()));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) { closeMenu(); btn.focus(); } });
  menu.hidden = true;

  /* ---- rail + chapter label ---- */
  const rail = $('#rail');
  rail.innerHTML = SECTIONS.map(([id, l]) => `<a href="#${id}" tabindex="-1"><span>${l}</span><i></i></a>`).join('');
  const links = $$('a', rail), label = $('#bar-chapter');
  const secs = SECTIONS.map(([id]) => document.getElementById(id));
  const io = new IntersectionObserver((ents) => {
    ents.forEach((e) => {
      if (!e.isIntersecting) return;
      const i = e.target.matches('.foot') ? SECTIONS.length - 1 : secs.indexOf(e.target);   // the footer closes the contact chapter
      links.forEach((l, k) => l.classList.toggle('is-on', k === i));
      label.textContent = secs[i].dataset.chapter || SECTIONS[i][1];
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  [...secs, $('.foot')].forEach((s) => s && io.observe(s));

  /* ---- the bar steps out of the way while reading downwards, so it never sits across the content ---- */
  const bar = $('#bar');
  let lastY = scrollY;
  addEventListener('scroll', () => {
    const dy = scrollY - lastY;
    if (Math.abs(dy) < 6 && scrollY > 8) return;
    lastY = scrollY;
    bar.classList.toggle('is-away', !open && dy > 0 && scrollY > innerHeight * 0.6);
  }, { passive: true });

  /* ---- cursor ---- */
  if (env.fine && !env.reduced) {
    document.documentElement.classList.add('has-cursor');
    const cur = $('#cursor'), dot = $('.cursor__dot'), ring = $('.cursor__ring'), lab = $('.cursor__label');
    const xd = gsap.quickSetter(dot, 'x', 'px'), yd = gsap.quickSetter(dot, 'y', 'px');
    const xr = gsap.quickTo(ring, 'x', { duration: 0.45, ease: 'power3' }), yr = gsap.quickTo(ring, 'y', { duration: 0.45, ease: 'power3' });
    addEventListener('pointermove', (e) => { xd(e.clientX); yd(e.clientY); xr(e.clientX); yr(e.clientY); }, { passive: true });
    document.addEventListener('pointerover', (e) => {
      const t = e.target.closest('[data-cursor], a, button, summary, input, textarea, [role="button"]');
      cur.classList.toggle('is-link', !!(t && t.dataset.cursor));
      cur.classList.toggle('is-hover', !!(t && !t.dataset.cursor));
      lab.textContent = t && t.dataset.cursor ? t.dataset.cursor : '';
    });
    addEventListener('pointerdown', () => cur.classList.add('is-down'));
    addEventListener('pointerup', () => cur.classList.remove('is-down'));
  }
}

export function closeMenu() { const b = $('#menu-btn'); if (b && b.getAttribute('aria-expanded') === 'true') b.click(); }
