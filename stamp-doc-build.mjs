import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { randomBytes, webcrypto } from 'node:crypto';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const sourceDir = fileURLToPath(new URL('.', import.meta.url));
const target = process.argv[2];
const fonts = process.argv[3];
if (!target || !fonts) throw new Error('Usage: node stamp-doc-build.mjs SITE_ROOT FONT_DIRECTORY');
const username = process.env.STAMP_USERNAME?.trim();
const password = process.env.STAMP_PASSPHRASE;
if (!username || !password || password.length < 24 || password.length > 512 || username.length > 120) {
  throw new Error('Set STAMP_USERNAME and a randomly generated STAMP_PASSPHRASE of at least 24 characters.');
}

const parts = await Promise.all(['export.mjs', 'layout.mjs', 'builder.mjs'].map(
  filename => readFile(join(sourceDir, 'stamp-doc-' + filename), 'utf8')
));
const encoder = new TextEncoder();
const { subtle } = webcrypto;
const salt = randomBytes(16);
const iv = randomBytes(12);
const iterations = 600000;
const keyMaterial = await subtle.importKey(
  'raw', encoder.encode(JSON.stringify([username, password])), 'PBKDF2', false, ['deriveKey']
);
const key = await subtle.deriveKey(
  { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
  keyMaterial, { name: 'AES-GCM', length: 256 }, false, ['encrypt']
);
const ciphertext = Buffer.from(await subtle.encrypt(
  { name: 'AES-GCM', iv }, key, encoder.encode(parts.join('\n\n'))
));
const deploy = resolve(target);
await mkdir(join(deploy, 'fonts'), { recursive: true });
for (const [alias, font] of Object.entries({
  bebas: 'BebasNeue-Regular.ttf',
  inter: 'InterTight[wght].ttf',
  rajdhani: 'Rajdhani-Regular.ttf',
  urdu: 'NotoNastaliqUrdu[wght].ttf'
})) {
  await copyFile(join(fonts, font), join(deploy, 'fonts', alias + '.ttf'));
  await copyFile(join(fonts, alias + '-OFL.txt'), join(deploy, 'fonts', alias + '-OFL.txt'));
}
await copyFile(join(sourceDir, 'stamp-doc-farq.svg'), join(deploy, 'farq.svg'));
await writeFile(join(deploy, 'builder.enc.json'), JSON.stringify({
  salt: salt.toString('base64'), iv: iv.toString('base64'), ciphertext: ciphertext.toString('base64'), iterations
}) + '\n');
