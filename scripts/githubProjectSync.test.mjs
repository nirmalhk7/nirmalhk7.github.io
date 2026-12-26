import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { commitProjects } from './githubProjectSync.mjs';

test('stages a complete replacement before changing the prior snapshot', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'project-sync-test-'));
  const dir = path.join(root, 'projects');
  fs.mkdirSync(dir);
  const previous = '---\nsource: github\n---\nOld content\n';
  const manifest = '{"status":"complete","repoCount":1}\n';
  fs.writeFileSync(path.join(dir, 'old.md'), previous);
  fs.writeFileSync(path.join(dir, '.github-sync.json'), manifest);
  fs.writeFileSync(path.join(dir, 'manual.md'), 'Handwritten');
  let fired = false;
  const io = { ...fs, writeFileSync(...args) {
    if (String(args[0]).endsWith('new.md')) { fired = true; const error = new Error('disk full'); error.code = 'ENOSPC'; throw error; }
    return fs.writeFileSync(...args);
  }};
  const generated = [{fileName:'new.md', markdown:'---\nsource: github\n---\nNew content\n'}];
  try {
    assert.throws(() => commitProjects(generated, {status:'complete',repoCount:1}, dir, io), /disk full/);
    assert.equal(fired, true);
    assert.equal(fs.readFileSync(path.join(dir, 'old.md'), 'utf8'), previous);
    assert.equal(fs.readFileSync(path.join(dir, '.github-sync.json'), 'utf8'), manifest);
    assert.equal(fs.readFileSync(path.join(dir, 'manual.md'), 'utf8'), 'Handwritten');
    commitProjects(generated, {status:'complete',repoCount:1}, dir);
    assert.equal(fs.existsSync(path.join(dir, 'old.md')), false);
    assert.equal(fs.readFileSync(path.join(dir, 'new.md'), 'utf8'), generated[0].markdown);
    assert.equal(fs.readFileSync(path.join(dir, 'manual.md'), 'utf8'), 'Handwritten');
  } finally { fs.rmSync(root, {recursive:true, force:true}); }
});
