import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const packageDirectory = path.resolve(scriptDirectory, '..');
const outputDirectory = path.join(packageDirectory, 'dist', 'public');
const indexPath = path.join(outputDirectory, 'index.html');
let html = await readFile(indexPath, 'utf8');

const scriptTag = html.match(/<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*><\/script>/i);
if (!scriptTag) {
  throw new Error('Could not find the built JavaScript entry in dist/public/index.html');
}

const scriptAssetPath = path.join(
  outputDirectory,
  scriptTag[1].replace(/^\/+/, ''),
);
const scriptContent = (await readFile(scriptAssetPath, 'utf8')).replace(
  /<\/script/gi,
  '<\\/script',
);
html = html.replace(
  scriptTag[0],
  () => `<script type="module">${scriptContent}</script>`,
);

const styleTag = html.match(
  /<link\b[^>]*\brel=["']stylesheet["'][^>]*\bhref=["']([^"']+)["'][^>]*>/i,
);
if (styleTag) {
  const styleAssetPath = path.join(
    outputDirectory,
    styleTag[1].replace(/^\/+/, ''),
  );
  const styleContent = (await readFile(styleAssetPath, 'utf8')).replace(
    /<\/style/gi,
    '<\\/style',
  );
  html = html.replace(styleTag[0], () => `<style>${styleContent}</style>`);
}

html = html.replace(/^\s*<link\b[^>]*\brel=["']icon["'][^>]*>\s*$/gim, '\n');
html = html.replace(
  /<meta name="description" content="[^"]*"/,
  '<meta name="description" content="لعبة تعليمية عربية لطلاب الصف السادس تعمل دون خادم وتحتفظ بالتقدم محلياً."',
);

const projectRoot = path.resolve(packageDirectory, '../..');
const standalonePath = path.join(projectRoot, 'TECH_ARENA_GRADE6.html');
await writeFile(standalonePath, html, 'utf8');

console.log(`Created ${path.relative(projectRoot, standalonePath)}`);
