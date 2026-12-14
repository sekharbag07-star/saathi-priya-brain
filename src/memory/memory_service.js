'use strict';

const crypto = require('crypto');
const { db } = require('../storage/database');
const { assertMemoryConsent, sanitizeMemoryText } = require('./memory_privacy');

db.exec(`CREATE TABLE IF NOT EXISTS user_memory (
  memory_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  category TEXT NOT NULL CHECK(category IN ('preference','context','feedback')),
  content TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT,
  consent_version TEXT NOT NULL,
  UNIQUE(user_id, category, content)
);`);
db.exec('CREATE INDEX IF NOT EXISTS idx_user_memory_user ON user_memory(user_id, created_at);');

function validateUserId(userId) {
  if (typeof userId !== 'string' || !/^[a-zA-Z0-9_-]{3,80}$/.test(userId)) throw new Error('Valid userId required.');
}
function saveMemory({ userId, category, content, consent, ttlDays = 180 }) {
  validateUserId(userId);
  assertMemoryConsent(consent);
  if (!['preference', 'context', 'feedback'].includes(category)) throw new Error('Unsupported memory category.');
  const safeContent = sanitizeMemoryText(content);
  if (!Number.isInteger(ttlDays) || ttlDays < 1 || ttlDays > 3650) throw new Error('ttlDays must be 1..3650.');
  const now = new Date();
  const expiresAt = new Date(now.getTime() + ttlDays * 86400000).toISOString();
  const id = crypto.randomUUID();
  db.prepare(`INSERT INTO user_memory(memory_id,user_id,category,content,created_at,expires_at,consent_version)
    VALUES(?,?,?,?,?,?,?) ON CONFLICT(user_id,category,content) DO UPDATE SET memory_id=excluded.memory_id, created_at=excluded.created_at, expires_at=excluded.expires_at, consent_version=excluded.consent_version`)
    .run(id, userId, category, safeContent, now.toISOString(), expiresAt, '1');
  return { saved: true, memoryId: id, expiresAt };
}
function listMemories(userId) {
  validateUserId(userId);
  db.prepare('DELETE FROM user_memory WHERE expires_at IS NOT NULL AND expires_at <= ?').run(new Date().toISOString());
  const rows = db.prepare('SELECT memory_id AS memoryId, category, content, created_at AS createdAt, expires_at AS expiresAt FROM user_memory WHERE user_id = ? ORDER BY created_at DESC LIMIT 200').all(userId);
  return rows.filter(item => { try { sanitizeMemoryText(item.content); return true; } catch { return false; } });
}
function deleteMemory(userId, memoryId) {
  validateUserId(userId);
  if (typeof memoryId !== 'string') throw new Error('memoryId required.');
  return Number(db.prepare('DELETE FROM user_memory WHERE user_id = ? AND memory_id = ?').run(userId, memoryId).changes) > 0;
}
function clearUserMemories(userId, consent) {
  validateUserId(userId);
  if (consent !== true) throw new Error('Explicit deletion confirmation is required.');
  return Number(db.prepare('DELETE FROM user_memory WHERE user_id = ?').run(userId).changes);
}
module.exports = { saveMemory, listMemories, deleteMemory, clearUserMemories };
