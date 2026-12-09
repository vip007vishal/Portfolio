/* One shared Three.js renderer for the two 3D demonstrations (only one is ever on screen), created on first use. */
let T = null, renderer = null, envTex = null, failed = false;

export async function getThree() {
  if (!T) T = await import('../vendor/three.bench.min.js');
  return T;
}

export async function getRenderer() {
  if (failed) throw new Error('WebGL unavailable');
  const T = await getThree();
  if (!renderer) {
    try {
      renderer = new T.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    } catch (err) { failed = true; throw err; }
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    const pm = new T.PMREMGenerator(renderer);
    envTex = pm.fromScene(new T.RoomEnvironment(), 0.04).texture;
    pm.dispose();
  }
  return { T, renderer, env: envTex };
}

export function releaseRenderer() { if (renderer) renderer.domElement.remove(); }
