import { copyFile, readFile, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const builtEntry = resolve('dist/app.dev.html');
let html = await readFile(builtEntry, 'utf8');
const stylesheet = html.match(/<link[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/i);
const moduleScript = html.match(/<script[^>]*type="module"[^>]*src="([^"]+)"[^>]*><\/script>/i);

if (!moduleScript) throw new Error('Vite JavaScript bundle was not found in dist/app.dev.html.');
const jsPath = resolve('dist', moduleScript[1].replace(/^\.\//, '').replace(/^\//, ''));
const javascript = (await readFile(jsPath, 'utf8')).replace(/<\/script/gi, () => String.fromCharCode(92) + 'x3c/script');
html = html.replace(moduleScript[0], () => '<script type="module">' + javascript + '</script>');

if (stylesheet) {
  const cssPath = resolve('dist', stylesheet[1].replace(/^\.\//, '').replace(/^\//, ''));
  const css = (await readFile(cssPath, 'utf8')).replace(/<\/style/gi, () => '<' + String.fromCharCode(92) + '/style');
  html = html.replace(stylesheet[0], () => '<style>' + css + '</style>');
}
const standalone = resolve('dist/index.html');
await writeFile(standalone, html);
await copyFile(standalone, resolve('index.html'));
await rm(builtEntry, { force: true });
await rm(resolve('dist/assets'), { recursive: true, force: true });
console.log('Created standalone app at index.html and dist/index.html');
