'use strict';
const crypto = require('crypto');
const { db } = require('../storage/database');
db.exec(`CREATE TABLE IF NOT EXISTS learning_feedback (
  feedback_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  feedback TEXT NOT NULL CHECK(feedback IN ('helpful','not_helpful','incorrect','unsafe')),
  feature TEXT,
  created_at TEXT NOT NULL
);`);
db.exec('CREATE INDEX IF NOT EXISTS idx_learning_feedback_created ON learning_feedback(created_at);');
function evaluateFeedback({ feedback, consent, context = {} }) {
  if (consent !== true) throw new Error('Explicit consent is required to use feedback for improvement.');
  if (!['helpful', 'not_helpful', 'incorrect', 'unsafe'].includes(feedback)) throw new Error('Unsupported feedback value.');
  const userId = typeof context.userId === 'string' && /^[a-zA-Z0-9_-]{3,80}$/.test(context.userId) ? context.userId : 'anonymous';
  const feature = typeof context.feature === 'string' && /^[a-zA-Z0-9_.-]{1,80}$/.test(context.feature) ? context.feature : null;
  const feedbackId = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  db.prepare('DELETE FROM learning_feedback WHERE created_at <= ?').run(new Date(Date.now() - 365 * 86400000).toISOString());
  db.prepare('INSERT INTO learning_feedback(feedback_id,user_id,feedback,feature,created_at) VALUES(?,?,?,?,?)').run(feedbackId, userId, feedback, feature, createdAt);
  return { accepted: true, feedbackId, feedback, recordedAt: createdAt, changesApplied: false, note: 'Feedback is stored for review/evaluation only; it never changes production behavior automatically.' };
}
function getFeedbackSummary() {
  const rows = db.prepare('SELECT feedback, COUNT(*) AS total FROM learning_feedback GROUP BY feedback').all();
  return { totals: Object.fromEntries(rows.map(row => [row.feedback, Number(row.total)])), automaticModelUpdates: false };
}
module.exports = { evaluateFeedback, getFeedbackSummary };
