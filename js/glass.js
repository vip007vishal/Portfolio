/* Lazy loader for the Charles Liquid Glass engine (vendor/liquid-glass.js, MIT: github.com/LemonFace0309/charles-skills).
   It is only fetched when a glass placement is about to become visible. The engine itself falls back to a frosted CSS
   tile where WebGL 2 is unavailable, so callers never need to branch. */
let loading = null;

export function loadGlass() {
  if (window.LiquidGlass) return Promise.resolve(window.LiquidGlass);
  if (!loading) {
    loading = new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = 'vendor/liquid-glass.js';
      s.async = true;
      s.dataset.glassManual = '';
      s.onload = () => res(window.LiquidGlass);
      s.onerror = () => { loading = null; rej(new Error('liquid-glass.js could not be loaded')); };
      document.head.appendChild(s);
    });
  }
  return loading;
}

/* attach to `host`; resolves to the glass instance, or null if the engine could not load */
export async function attachGlass(host, options) {
  try {
    const LG = await loadGlass();
    return await LG.attach(host, options);
  } catch (err) {
    console.info('Liquid glass unavailable:', err.message);
    return null;
  }
}
