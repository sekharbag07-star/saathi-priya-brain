'use strict';
const STATES = Object.freeze(['idle', 'listening', 'processing', 'speaking', 'interrupted', 'ended']);
function canTransition(from, to) {
  const transitions = { idle: ['listening', 'ended'], listening: ['processing', 'interrupted', 'ended'], processing: ['speaking', 'listening', 'interrupted', 'ended'], speaking: ['listening', 'interrupted', 'ended'], interrupted: ['listening', 'ended'], ended: [] };
  return STATES.includes(from) && (transitions[from] || []).includes(to);
}
module.exports = { STATES, canTransition };
