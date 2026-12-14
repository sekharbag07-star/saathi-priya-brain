'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

test('disabled dotenv loader never calls dotenv, even with an explicit file path', () => {
  const dotenv = require('dotenv');
  const originalConfig = dotenv.config;
  let configCalled = false;
  const previousSetting = process.env.SAATHI_DISABLE_DOTENV;

  process.env.SAATHI_DISABLE_DOTENV = '1';
  dotenv.config = () => {
    configCalled = true;
    throw new Error('dotenv.config must not run while isolation is enabled');
  };

  try {
    const { loadDotEnv } = require('../../src/config/dotenv_loader');
    const result = loadDotEnv({ path: 'explicit-test-only.env' });

    assert.deepEqual(result, { parsed: {} });
    assert.equal(configCalled, false);
  } finally {
    dotenv.config = originalConfig;
    if (previousSetting === undefined) delete process.env.SAATHI_DISABLE_DOTENV;
    else process.env.SAATHI_DISABLE_DOTENV = previousSetting;
  }
});
