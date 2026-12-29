// dist/: the site for Firebase Hosting. demo/index.html: one self-contained trial page without a server.
import { build } from 'esbuild'; import fs from 'node:fs';
const read = (f) => fs.readFileSync('public/' + f, 'utf8'), base = { entryPoints: ['public/app.js'], bundle: true, format: 'esm', target: 'es2022', charset: 'utf8' };
fs.rmSync('dist', { recursive: true, force: true }); fs.mkdirSync('dist'); fs.mkdirSync('demo', { recursive: true });
await build({ ...base, minify: true, splitting: true, outdir: 'dist' });
for (const f of ['style.css', 'icon-192.png', 'icon-512.png', 'manifest.webmanifest', 'privacy.html', 'delete.html', 'preview.png']) fs.copyFileSync('public/' + f, 'dist/' + f);
fs.writeFileSync('dist/index.html', read('index.html').replace('</head>', '<meta name="description" content="התוועדויות ושיעורי תורה באזור שלך: מוצאים, נרשמים או פותחים אירוע משלכם. חינם.">\n<meta property="og:title" content="התוועדות"><meta property="og:description" content="התוועדויות ושיעורי תורה באזור שלך"><meta property="og:type" content="website"><meta property="og:url" content="https://yonatancohennn-tech.github.io/hitvaadut/"><meta property="og:image" content="https://yonatancohennn-tech.github.io/hitvaadut/preview.png">\n<link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="icon-192.png"><link rel="apple-touch-icon" href="icon-192.png">\n</head>'));
fs.writeFileSync('dist/sw.js', read('sw.js').replace('BUILD', Date.now().toString(36)));
if (process.argv.includes('--emulator')) { // the real Firebase code against local emulators
  const emu = { name: 'emu', setup(b) { b.onLoad({ filter: /config\.js$/ }, () => ({ contents: "export const firebaseConfig={apiKey:'demo',projectId:'demo-hitvaadut',authDomain:'localhost',emulator:true},CONTACT=''" })); } };
  fs.cpSync('dist', 'dist-emulator', { recursive: true }); await build({ ...base, splitting: true, outdir: 'dist-emulator', plugins: [emu] });
}
const none = { name: 'demo', setup(b) { b.onResolve({ filter: /boot-firebase/ }, () => ({ path: 'x', namespace: 'none' })); b.onLoad({ filter: /.*/, namespace: 'none' }, () => ({ contents: 'export const start=()=>{throw Error()}' })); b.onLoad({ filter: /config\.js$/ }, () => ({ contents: "export const firebaseConfig={apiKey:''},CONTACT=''" })); } };
const js = (await build({ ...base, write: false, plugins: [none] })).outputFiles[0].text.replace(/<\/script/g, '<\\/script');
fs.writeFileSync('demo/index.html', read('index.html').replace('<link rel="stylesheet" href="style.css">', () => `<style>\n${read('style.css')}</style>`).replace('<script type="module" src="app.js"></script>', () => `<script type="module">\n${js}</script>`));
console.log('dist', fs.readdirSync('dist').join(' '), '| demo', fs.statSync('demo/index.html').size);
