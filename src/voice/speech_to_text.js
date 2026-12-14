'use strict';
function createSpeechToTextAdapter(provider = null) {
  return Object.freeze({
    configured: Boolean(provider && typeof provider.transcribe === 'function'),
    async transcribe(audio, consent) {
      if (consent !== true) throw new Error('Explicit audio-processing consent is required.');
      if (!provider || typeof provider.transcribe !== 'function') throw new Error('Speech-to-text provider is not configured.');
      if (!Buffer.isBuffer(audio) || audio.length === 0 || audio.length > 20 * 1024 * 1024) throw new Error('Audio payload must be a non-empty buffer under 20 MB.');
      const text = await provider.transcribe(audio);
      if (typeof text !== 'string' || text.length > 5000) throw new Error('Speech provider returned invalid transcript.');
      return text.trim();
    }
  });
}
module.exports = { createSpeechToTextAdapter };
