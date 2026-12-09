/* Bundles and minifies the site for static hosting.
   Source stays readable in css/ and js/; the browser loads dist/.
   Three.js is deliberately NOT bundled: it is imported lazily from vendor/. */
import { build } from 'esbuild';

await build({
  entryPoints: ['js/main.js'],
  outfile: 'dist/app.js',
  bundle: true, minify: true, format: 'esm', target: 'es2020', sourcemap: true, legalComments: 'none',
  external: ['../vendor/three.min.js']
});

await build({
  entryPoints: ['css/index.css'],
  outfile: 'dist/site.css',
  bundle: true, minify: true, target: 'es2020',
  external: ['*.woff2']
});

console.log('built dist/app.js and dist/site.css');
