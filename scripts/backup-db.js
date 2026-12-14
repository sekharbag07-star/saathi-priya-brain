'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
require('../src/config/dotenv_loader').loadDotEnv({ path: path.resolve(__dirname, '../.env') });
const crypto = require('crypto');
const { DatabaseSync } = require('node:sqlite');

function getKey() {
  const raw = process.env.BACKUP_ENCRYPTION_KEY || '';
  const key = Buffer.from(raw, 'base64');
  if (key.length !== 32) throw new Error('BACKUP_ENCRYPTION_KEY must be a base64-encoded 32-byte key.');
  return key;
}
function main() {
  const output = process.argv[2];
  if (!output) throw new Error('Usage: node scripts/backup-db.js <output.spa>');
  const target = path.resolve(output);
  if (fs.existsSync(target)) throw new Error('Output already exists; choose a new backup filename.');
  const source = path.resolve(process.env.SAATHI_DB_PATH || path.join(__dirname, '../src/storage/saathi-priya.sqlite'));
  if (!fs.existsSync(source)) throw new Error('Source database file not found.');
  const temp = path.join(os.tmpdir(), `saathi-snapshot-${crypto.randomUUID()}.sqlite`);
  try {
    const db = new DatabaseSync(source);
    try {
      const safePath = temp.replace(/'/g, "''");
      db.exec(`VACUUM INTO '${safePath}'`);
    } finally { db.close(); }
    if (process.platform !== 'win32') fs.chmodSync(temp, 0o600);
    const plaintext = fs.readFileSync(temp);
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', getKey(), iv);
    const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
    const payload = Buffer.concat([Buffer.from('SPB1'), iv, cipher.getAuthTag(), encrypted]);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, payload, { flag: 'wx', mode: 0o600 });
    console.log(`Encrypted database backup created: ${target}`);
  } finally { fs.rmSync(temp, { force: true }); }
}
try { main(); } catch (error) { console.error(`Backup failed: ${error.message}`); process.exitCode = 1; }
