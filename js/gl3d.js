/* One shared Three.js renderer for the two 3D demonstrations (only one is ever on screen), created on first use. */
let T = null, renderer = null, envTex = null, failed = false;

/* Tagged so callers can tell a genuine WebGL failure from an ordinary module or runtime error. */
const webglError = (m) => Object.assign(new Error(m), { code: 'WEBGL' });

export async function getThree() {
  if (!T) T = await import('../vendor/three.bench.min.js');
  return T;
}

function bake(T) {
  const pm = new T.PMREMGenerator(renderer);
  envTex = pm.fromScene(new T.RoomEnvironment(), 0.04).texture;
  pm.dispose();
}

export async function getRenderer() {
  if (failed) throw webglError('WebGL unavailable');
  const T = await getThree();
  if (!renderer) {
    try {
      renderer = new T.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    } catch (err) { failed = true; throw webglError(err.message); }
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    bake(T);
    /* the baked environment lives on the GPU, so it has to be rebuilt if the context is lost and restored */
    renderer.domElement.addEventListener('webglcontextlost', (e) => e.preventDefault());
    renderer.domElement.addEventListener('webglcontextrestored', () => bake(T));
  }
  return { T, renderer, env: envTex };
}

/* Detach the shared canvas, but only if it is still ours to remove (a stale demo must never pull it out of a live one). */
export function releaseRenderer(view) { if (renderer && (!view || renderer.domElement.parentNode === view)) renderer.domElement.remove(); }
