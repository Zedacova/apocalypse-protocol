// Copies the landing site (site/index.html + site/img) to dist/client, around the game build in dist/client/jogo.
import { cpSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'dist/client');
if (!existsSync(join(out, 'jogo/index.html'))) throw new Error('Game build missing: run vite build first');
mkdirSync(out, { recursive: true });
cpSync(join(root, 'site/index.html'), join(out, 'index.html'));
cpSync(join(root, 'site/img'), join(out, 'img'), { recursive: true });
console.log('site copied to dist/client');
