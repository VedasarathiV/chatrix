import { readFile, writeFile, chmod } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
const file = new URL('.env', import.meta.url);
let content;
try { content = await readFile(file, 'utf8'); }
catch { console.error('Copy .env.example to .env first.'); process.exit(1); }
for (const [key, size] of Object.entries({ MONGO_PASSWORD: 32, CREDS_KEY: 32, CREDS_IV: 16, JWT_SECRET: 32, JWT_REFRESH_SECRET: 32, POSTGRES_PASSWORD: 32, BACKEND_DB_PASSWORD: 32, BACKEND_JWT_SECRET: 48 })) {
  const blank = new RegExp(`^${key}=[ \t]*$`, 'm');
  if (blank.test(content)) content = content.replace(blank, `${key}=${randomBytes(size).toString('hex')}`);
}
await writeFile(file, content, { mode: 0o600 });
await chmod(file, 0o600);
console.log('Blank secret fields filled. Existing values preserved. Set domains and provider keys privately in .env.');
