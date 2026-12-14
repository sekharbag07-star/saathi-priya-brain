'use strict';
function createTextToSpeechAdapter(provider = null) {
  return Object.freeze({
    configured: Boolean(provider && typeof provider.synthesize === 'function'),
    async synthesize(text, consent) {
      if (consent !== true) throw new Error('Explicit speech-output consent is required.');
      if (typeof text !== 'string' || !text.trim() || text.length > 5000) throw new Error('Text must be 1..5000 characters.');
      if (!provider || typeof provider.synthesize !== 'function') throw new Error('Text-to-speech provider is not configured.');
      return provider.synthesize(text.trim());
    }
  });
}
module.exports = { createTextToSpeechAdapter };
