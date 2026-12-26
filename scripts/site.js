'use strict';

/* Copies the character from the app to the website, so there is only ever one Fenn. */

const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
for (const file of ['fenn-character.js', 'fenn-character.css']) {
  fs.copyFileSync(path.join(root, 'src/renderer', file), path.join(root, 'docs', file));
}

/* A self-contained, animated picture of Fenn for the README. */
const { SVG } = require(path.join(root, 'src/renderer/fenn-character.js'));
const css = fs.readFileSync(path.join(root, 'src/renderer/fenn-character.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const edge = ['1.6px 0', '-1.6px 0', '0 1.6px', '0 -1.6px'].map((offset) => `drop-shadow(${offset} 0 #fdebd0)`).join(' ');
fs.writeFileSync(path.join(root, 'docs/fenn.svg'), SVG.trim()
  .replace('<svg class="fenn" viewBox="56 74 492 446"', '<svg class="fenn" data-mood="scan" viewBox="30 60 540 460" width="540" height="460"')
  .replace('>', `><style>${css.replace('width: 100%; height: auto;', '')}.fenn-all{filter:${edge}}</style>`));
