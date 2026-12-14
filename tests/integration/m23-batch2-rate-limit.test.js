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
    const probe = net.createServer();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const port = probe.address().port;
      probe.close(error => error ? reject(error) : resolve(port));
    });
  });
}

async function waitForServer(child, baseUrl) {
  const deadline = Date.now() + 10000;
  let output = '';
  child.stdout.on('data', chunk => { output += chunk.toString(); });
  child.stderr.on('data', chunk => { output += chunk.toString(); });
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`Server exited early (${child.exitCode}): ${output}`);
    try {
      const response = await fetch(`${baseUrl}/health`);
      if (response.status === 200) return;
    } catch { /* The isolated test server is still starting. */ }
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error(`Server startup timed out: ${output}`);
}

test('Malik session endpoint is covered by the general per-IP limiter', async t => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'saathi-m23-rate-limit-'));
  const port = await reservePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const child = spawn(process.execPath, [path.resolve(__dirname, '../../server.js')], {
    cwd: path.resolve(__dirname, '../..'),
    env: {
      ...process.env,
      NODE_ENV: 'development', HOST: '127.0.0.1', PORT: String(port), TRUST_PROXY_HOPS: '0',
      BRAIN_API_KEY: crypto.randomBytes(32).toString('base64url'),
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
  let finalStatus = null;
  for (let index = 0; index < 61; index++) {
    const response = await fetch(`${baseUrl}/api/malik/session`);
    finalStatus = response.status;
    await response.arrayBuffer();
  }
  assert.equal(finalStatus, 429);
});
