'use strict';

const net = require('node:net');
const path = require('node:path');
const { spawn } = require('node:child_process');

async function reserveLoopbackPort() {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const port = probe.address().port;
      probe.close(error => error ? reject(error) : resolve(port));
    });
  });
}

async function waitForHealth(child, baseUrl, timeoutMs = 10000) {
  const startedAt = Date.now();
  let output = '';
  child.stdout.on('data', chunk => { output += chunk.toString(); });
  child.stderr.on('data', chunk => { output += chunk.toString(); });

  while (Date.now() - startedAt < timeoutMs) {
    if (child.exitCode !== null) throw new Error(`Isolated server exited early (${child.exitCode}): ${output}`);
    try {
      const response = await fetch(`${baseUrl}/health`);
      if (response.status === 200) return;
    } catch { /* The isolated server is still starting. */ }
    await new Promise(resolve => setTimeout(resolve, 100));
  }

  throw new Error(`Isolated server startup timed out: ${output}`);
}

async function startIsolatedServer({ projectRoot, temporaryDirectory, port, environment = {} }) {
  const baseUrl = `http://127.0.0.1:${port}`;
  const child = spawn(process.execPath, [path.join(projectRoot, 'server.js')], {
    cwd: projectRoot,
    env: {
      ...process.env,
      NODE_ENV: 'development',
      HOST: '127.0.0.1',
      PORT: String(port),
      TRUST_PROXY_HOPS: '0',
      AI_PROVIDER: 'none',
      SAATHI_DISABLE_DOTENV: '1',
      DOTENV_CONFIG_PATH: path.join(temporaryDirectory, 'dotenv-disabled.test-env'),
      SAATHI_DB_PATH: path.join(temporaryDirectory, 'server.sqlite'),
      SAATHI_AUDIT_LOG_PATH: path.join(temporaryDirectory, 'audit.log'),
      ...environment
    },
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true
  });

  try {
    await waitForHealth(child, baseUrl);
  } catch (error) {
    child.kill('SIGTERM');
    throw error;
  }

  async function stop() {
    if (child.exitCode !== null) return;
    child.kill('SIGTERM');
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Isolated server did not stop in time.')), 5000);
      child.once('exit', () => { clearTimeout(timeout); resolve(); });
    });
  }

  return { child, baseUrl, stop };
}

module.exports = { reserveLoopbackPort, startIsolatedServer };
