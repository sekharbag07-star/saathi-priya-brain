'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
require('../src/config/dotenv_loader').loadDotEnv({ path: path.resolve(__dirname, '../.env') });
const crypto = require('crypto');
const { DatabaseSync } = require('node:sqlite');
function getKey() {
  const key = Buffer.from(process.env.BACKUP_ENCRYPTION_KEY || '', 'base64');
  if (key.length !== 32) throw new Error('BACKUP_ENCRYPTION_KEY must be a base64-encoded 32-byte key.');
  return key;
}
function main() {
  const input = process.argv[2]; const destination = process.argv[3];
  if (!input || !destination) throw new Error('Usage: node scripts/restore-db.js <backup.spa> <new-database.sqlite>');
  const source = path.resolve(input); const target = path.resolve(destination);
  if (!fs.existsSync(source)) throw new Error('Encrypted backup file not found.');
  if (fs.existsSync(target)) throw new Error('Destination exists. Restore to a new path; do not overwrite a live database.');
  const payload = fs.readFileSync(source);
  if (payload.length < 32 || payload.subarray(0, 4).toString() !== 'SPB1') throw new Error('Backup format is invalid.');
  const iv = payload.subarray(4, 16); const tag = payload.subarray(16, 32); const ciphertext = payload.subarray(32);
  const decipher = crypto.createDecipheriv('aes-256-gcm', getKey(), iv);
  decipher.setAuthTag(tag);
  const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  const temp = path.join(os.tmpdir(), `saathi-restore-${crypto.randomUUID()}.sqlite`);
  try {
    fs.writeFileSync(temp, plaintext, { flag: 'wx', mode: 0o600 });
    const db = new DatabaseSync(temp);
    let integrity;
    try { integrity = db.prepare('PRAGMA integrity_check').get(); } finally { db.close(); }
    if (!integrity || integrity.integrity_check !== 'ok') throw new Error('Restored database integrity check failed.');
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(temp, target, fs.constants.COPYFILE_EXCL);
    if (process.platform !== 'win32') fs.chmodSync(target, 0o600);
    console.log(`Database restored to new path and integrity checked: ${target}`);
  } finally { fs.rmSync(temp, { force: true }); }
}
try { main(); } catch (error) { console.error(`Restore failed: ${error.message}`); process.exitCode = 1; }
