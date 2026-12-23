import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const sourceDir = fileURLToPath(new URL('.', import.meta.url));
const target = process.argv[2];
const fonts = process.argv[3];
if (!target || !fonts) throw new Error('Usage: node stamp-doc-build.mjs SITE_ROOT FONT_DIRECTORY');

const parts = await Promise.all(['export', 'layout', 'builder'].map(
  name => readFile(join(sourceDir, 'stamp-doc-' + name + '.mjs'), 'utf8')
));
const deploy = resolve(target);
await mkdir(join(deploy, 'fonts'), { recursive: true });
for (const [alias, font] of Object.entries({
  bebas: 'BebasNeue-Regular.ttf',
  inter: 'InterTight[wght].ttf'
})) {
  await copyFile(join(fonts, font), join(deploy, 'fonts', alias + '.ttf'));
  await copyFile(join(fonts, alias + '-OFL.txt'), join(deploy, 'fonts', alias + '-OFL.txt'));
}
await copyFile(join(sourceDir, 'stamp-doc-farq.svg'), join(deploy, 'farq.svg'));
await copyFile(join(sourceDir, 'stamp-doc-farq-lockup.svg'), join(deploy, 'farq-lockup.svg'));
await writeFile(join(deploy, 'builder.mjs'), parts.join('\n\n'));
