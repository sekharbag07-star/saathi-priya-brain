'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const { spawn } = require('node:child_process');

function reservePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(error => error ? reject(error) : resolve(port));
    });
  });
}

function waitForServer(child, baseUrl, timeoutMs = 10000) {
  const started = Date.now();
  return new Promise((resolve, reject) => {
    let output = '';
    child.stdout.on('data', chunk => { output += chunk.toString(); });
    child.stderr.on('data', chunk => { output += chunk.toString(); });
    const poll = async () => {
      if (child.exitCode !== null) return reject(new Error(`Server exited early (${child.exitCode}): ${output}`));
      try {
        const response = await fetch(`${baseUrl}/health`);
        if (response.status === 200) return resolve();
      } catch { /* server is still starting */ }
      if (Date.now() - started > timeoutMs) return reject(new Error(`Server startup timeout: ${output}`));
      setTimeout(poll, 100);
    };
    poll();
  });
}

test('HTTP server smoke: health, auth, scope, CORS and 404', async t => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'saathi-http-smoke-'));
  const port = await reservePort();
  const apiKey = crypto.randomBytes(32).toString('base64url');
  const baseUrl = `http://127.0.0.1:${port}`;
  const child = spawn(process.execPath, [path.join(__dirname, '../../server.js')], {
    cwd: path.resolve(__dirname, '../..'),
    env: {
      ...process.env,
      NODE_ENV: 'development', HOST: '127.0.0.1', PORT: String(port),
      TRUST_PROXY_HOPS: '0', BRAIN_API_KEY: apiKey, BRAIN_ALLOW_LEGACY_SHARED_KEY: 'true',
      SAATHI_DB_PATH: path.join(tempDir, 'server.sqlite'),
      SAATHI_AUDIT_LOG_PATH: path.join(tempDir, 'audit.log'),
      AI_PROVIDER: 'none'
    },
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true
  });
  t.after(async () => {
    if (child.exitCode === null) {
      child.kill('SIGTERM');
      await new Promise(resolve => child.once('exit', resolve));
    }
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  await waitForServer(child, baseUrl);
  const health = await fetch(`${baseUrl}/health`);
  assert.equal(health.status, 200);
  assert.equal((await health.json()).status, 'running');

  const missing = await fetch(`${baseUrl}/brain`);
  assert.equal(missing.status, 401);

  const invalid = await fetch(`${baseUrl}/brain`, { headers: { Authorization: 'Bearer invalid' } });
  assert.equal(invalid.status, 401);

  const scoped = await fetch(`${baseUrl}/brain`, { headers: { Authorization: `Bearer ${apiKey}` } });
  assert.equal(scoped.status, 200);

  const cors = await fetch(`${baseUrl}/health`, { headers: { Origin: 'https://untrusted.invalid' } });
  assert.equal(cors.status, 403);

  const missingRoute = await fetch(`${baseUrl}/not-a-real-route`);
  assert.equal(missingRoute.status, 404);
});
