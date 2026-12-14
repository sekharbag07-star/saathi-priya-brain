'use strict';

/**
 * Loads the optional local environment file for normal application use.
 *
 * Test processes set SAATHI_DISABLE_DOTENV=1 before importing application
 * modules. That guard prevents both default dotenv discovery and callers
 * that supply an explicit path from loading the project-root .env.
 *
 * @param {{path?: string}} options Optional explicit dotenv path for normal scripts.
 * @returns {{parsed?: object, error?: Error}} dotenv result, or an empty result when disabled.
 */
function loadDotEnv(options = {}) {
  if (process.env.SAATHI_DISABLE_DOTENV === '1') {
    return { parsed: {} };
  }

  try {
    return require('dotenv').config(options);
  } catch (error) {
    if (error && error.code === 'MODULE_NOT_FOUND') {
      return { parsed: {} };
    }
    throw error;
  }
}

module.exports = { loadDotEnv };
