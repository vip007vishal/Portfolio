import { CONFIG } from './data.js';
import { $, esc, env, whenVisible, mulberry } from './util.js';

export function initContact() {
  /* ---- links: only real ones are shown ---- */
  const links = [];
  if (CONFIG.email) links.push(['Email', 'mailto:' + CONFIG.email, CONFIG.email]);
  links.push(['GitHub', CONFIG.github, 'vip007vishal']);
  if (CONFIG.linkedin) links.push(['LinkedIn', CONFIG.linkedin, 'Profile']);
  links.push(['All repositories', CONFIG.github + '?tab=repositories', '16 projects']);
  /* the footer reuses the same configured addresses, never invented ones */
  const foot = links.filter(([l]) => l !== 'All repositories');
  $('#foot-links').innerHTML = foot.map(([l, h]) => `<li><a href="${esc(h)}" target="${h.startsWith('mailto') ? '_self' : '_blank'}" rel="noopener">${esc(l)}</a></li>`).join('');

  /* the monogram draws itself once as the page closes */
  const sig = $('#foot-sig');
  if (!env.reduced) {
    sig.classList.add('is-pending');
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { sig.classList.remove('is-pending'); io.disconnect(); } }, { threshold: 0.5 });
    io.observe(sig);
  }

  $('#contact-links').innerHTML = links.map(([l, h, s]) => `<li><a href="${esc(h)}" target="${h.startsWith('mailto') ? '_self' : '_blank'}" rel="noopener"><span>${esc(l)}</span><span class="mono">${esc(s)}</span></a></li>`).join('');

  /* ---- form: composes a real mail, never pretends to have sent one ---- */
  const form = $('#contact-form'), status = $('#form-status');
  const say = (html, err) => { status.innerHTML = html; status.classList.toggle('is-err', !!err); };
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = new FormData(form), name = f.get('name').trim(), email = f.get('email').trim(), msg = f.get('message').trim();
    let bad = false;
    [['f-name', name], ['f-email', /^\S+@\S+\.\S+$/.test(email) ? email : ''], ['f-msg', msg]].forEach(([id, v]) => { const el = document.getElementById(id); el.setAttribute('aria-invalid', String(!v)); if (!v) { if (!bad) el.focus(); bad = true; } });
    if (bad) return say('Please fill in your name, a valid email and a message.', true);
    if (!CONFIG.email) return say(`This form can't send yet: no contact address has been set up on this site. Message me on <a href="${esc(CONFIG.github)}" target="_blank" rel="noopener">GitHub</a> in the meantime.`, true);
    const subject = encodeURIComponent(`Portfolio enquiry from ${name}`);
    const body = encodeURIComponent(`${msg}\n\n— ${name} (${email})`);
    location.href = `mailto:${CONFIG.email}?subject=${subject}&body=${body}`;
    say(`Your email app should open with the message ready to send. If nothing happens, write to <a href="mailto:${esc(CONFIG.email)}">${esc(CONFIG.email)}</a> directly.`);
  });
  form.addEventListener('input', (e) => e.target.removeAttribute('aria-invalid'));

  /* ---- the closing chapter's backdrop: drifting points that join near the pointer ---- */
  const cv = $('#contact-canvas'), ctx = cv.getContext('2d'), host = $('#contact');
  let W = 0, H = 0; const r = mulberry(17), pts = [];
  const N = env.lowPower ? 55 : 110, mouse = { x: -999, y: -999 };
  const size = () => { const b = host.getBoundingClientRect(), d = Math.min(devicePixelRatio, 1.5); if (pts.length && W && H) pts.forEach((p) => { p.x *= b.width / W; p.y *= b.height / H; }); W = b.width; H = b.height; cv.width = W * d; cv.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0); if (!pts.length) for (let i = 0; i < N; i++) pts.push({ x: r() * W, y: r() * H, vx: (r() - 0.5) * 0.25, vy: (r() - 0.5) * 0.25 }); };
  new ResizeObserver(size).observe(host); size();
  host.addEventListener('pointermove', (e) => { const b = host.getBoundingClientRect(); mouse.x = e.clientX - b.left; mouse.y = e.clientY - b.top; });
  host.addEventListener('pointerleave', () => (mouse.x = mouse.y = -999));
  let raf = 0, on = false;
  const draw = () => {
    ctx.clearRect(0, 0, W, H);
    for (const p of pts) { if (!env.reduced) { p.x += p.vx; p.y += p.vy; } if (p.x < 0 || p.x > W) p.vx *= -1; if (p.y < 0 || p.y > H) p.vy *= -1; }
    ctx.lineWidth = 1;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i]; ctx.fillStyle = 'rgba(214,204,255,.5)'; ctx.fillRect(a.x, a.y, 1.6, 1.6);
      const dm = Math.hypot(a.x - mouse.x, a.y - mouse.y);
      if (dm < 190) { ctx.strokeStyle = `rgba(255,122,77,${(1 - dm / 190) * 0.55})`; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(mouse.x, mouse.y); ctx.stroke(); }
      for (let j = i + 1; j < pts.length; j++) { const b = pts[j], d = Math.hypot(a.x - b.x, a.y - b.y); if (d < 120) { ctx.strokeStyle = `rgba(154,120,255,${(1 - d / 120) * 0.2})`; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); } }
    }
  };
  const tick = () => { raf = requestAnimationFrame(tick); draw(); };
  whenVisible(host, () => { if (env.reduced) draw(); else if (!on) { on = true; tick(); } }, () => { on = false; cancelAnimationFrame(raf); });
}
