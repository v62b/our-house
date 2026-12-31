// Run after any change: bundles Firebase, copies fonts, and stamps a new
// version so installed copies notice the update.
import {build} from 'esbuild';import {copyFileSync, readFileSync, writeFileSync} from 'node:fs';import {createHash} from 'node:crypto';
await build({entryPoints: ['tools/firebase-entry.js'], bundle: true, minify: true, format: 'esm', target: 'safari16', legalComments: 'none', outfile: 'vendor/firebase.js'});
copyFileSync('node_modules/@fontsource/young-serif/files/young-serif-latin-400-normal.woff2', 'fonts/young-serif.woff2');
copyFileSync('node_modules/@fontsource-variable/schibsted-grotesk/files/schibsted-grotesk-latin-wght-normal.woff2', 'fonts/schibsted.woff2');
const files = ['index.html', 'style.css', 'app.js', 'store.js', 'core.js', 'art.js', 'config.js', 'vendor/firebase.js', 'fonts/young-serif.woff2', 'fonts/schibsted.woff2', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'manifest.webmanifest'];
const h = createHash('sha256');for (const f of files) h.update(readFileSync(f));
const v = 'house-' + h.digest('hex').slice(0, 10);
writeFileSync('sw.js', readFileSync('sw.js', 'utf8').replace(/VERSION = '.*'/, `VERSION = '${v}'`).replace(/FILES = \[.*\]/, 'FILES = ' + JSON.stringify(['./', ...files.slice(1)])));
console.log(v, Math.round(readFileSync('vendor/firebase.js').length / 1024) + ' KB of Firebase');
