'use strict';

function createVoiceSession(options = {}) {
  const maxTurnMs = options.maxTurnMs || 120000;
  let state = 'idle';
  let startedAt = null;
  let turns = 0;
  function start(consent) {
    if (consent !== true) throw new Error('Explicit microphone/voice consent is required.');
    if (state !== 'idle' && state !== 'ended') throw new Error('Voice session already active.');
    state = 'listening'; startedAt = Date.now(); turns = 0;
    return snapshot();
  }
  function acceptTranscript(text) {
    if (state !== 'listening') throw new Error('Voice session is not listening.');
    if (Date.now() - startedAt > maxTurnMs) { state = 'ended'; throw new Error('Voice session timed out.'); }
    if (typeof text !== 'string' || !text.trim() || text.length > 5000) throw new Error('Transcript must be 1..5000 characters.');
    turns++; state = 'processing'; return { text: text.trim(), turn: turns };
  }
  function finishTurn() { if (state !== 'processing') throw new Error('No voice turn is processing.'); state = 'listening'; return snapshot(); }
  function interrupt() { if (state === 'ended' || state === 'idle') return snapshot(); state = 'listening'; return snapshot(); }
  function end() { state = 'ended'; startedAt = null; return snapshot(); }
  function snapshot() { return { state, turns, active: state !== 'idle' && state !== 'ended' }; }
  return Object.freeze({ start, acceptTranscript, finishTurn, interrupt, end, snapshot });
}
module.exports = { createVoiceSession };
