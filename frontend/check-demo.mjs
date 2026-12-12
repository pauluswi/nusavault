import { access, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const workspace = dirname(fileURLToPath(import.meta.url));
const root = resolve(workspace, '..');
const html = await readFile(resolve(root, 'index.html'), 'utf8');

for (const asset of ['styles.css', 'app.js']) {
  if (!html.includes(`href="${asset}"`) && !html.includes(`src="${asset}"`)) {
    throw new Error(`The root demo does not reference ${asset}`);
  }
  await access(resolve(root, asset));
}
