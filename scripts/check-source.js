'use strict';
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const root = path.resolve(__dirname, '..');
const skip = new Set(['node_modules', '.git', 'backups', 'logs']);
function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (skip.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (entry.isFile() && full.endsWith('.js')) out.push(full);
  }
  return out;
}
const files = walk(root);
let failed = 0;
for (const file of files) {
  const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  if (result.status !== 0) { failed++; process.stderr.write(`${path.relative(root, file)}\n${result.stderr}`); }
}
process.stdout.write(`Syntax check: ${files.length - failed}/${files.length} JavaScript files passed.\n`);
process.exitCode = failed ? 1 : 0;
