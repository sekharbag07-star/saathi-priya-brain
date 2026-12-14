'use strict';
function decomposeTask(text) {
  if (typeof text !== 'string' || !text.trim()) throw new Error('Task text required.');
  const normalized = text.trim().replace(/\s+/g, ' ');
  const parts = normalized.split(/\s+(?:and then|then|after that|phir|aur phir)\s+/i).slice(0, 10);
  return parts.map((description, index) => ({ step: index + 1, description: description.slice(0, 1000), kind: 'proposal', executable: false }));
}
module.exports = { decomposeTask };
