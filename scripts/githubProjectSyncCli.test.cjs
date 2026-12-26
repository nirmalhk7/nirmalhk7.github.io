const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

test('the CLI reports disk-full failure without losing its previous snapshot and can retry', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'project-sync-cli-'));
  try {
    const scripts = path.join(root, 'scripts'), projects = path.join(root, 'content', 'projects');
    fs.mkdirSync(scripts, {recursive:true}); fs.mkdirSync(projects, {recursive:true});
    for (const name of ['githubProjectSync.mjs', 'sync-github-projects.mjs', 'projectSyncEnvironment.mjs', 'projectMarkdown.mjs']) {
      fs.copyFileSync(path.join(__dirname, name), path.join(scripts, name));
    }
    fs.symlinkSync(path.resolve(__dirname, '../node_modules'), path.join(root, 'node_modules'));
    const preload = `const fs=require('node:fs'); const write=fs.writeFileSync;
      global.fetch=async url=>({ok:true,status:200,headers:{get:()=>null},json:async()=>url.includes('/users/')?[{name:'new',fork:false,html_url:'https://example.invalid/new'}]:url.endsWith('/topics')?{names:[]}:{content:''}});
      fs.writeFileSync=function(p,...args){if(process.env.SYNC_TEST_FAULT==='1'&&String(p).endsWith('/new.md')){console.error('INJECTED_ENOSPC');const e=new Error('disk full');e.code='ENOSPC';throw e;}return write.call(this,p,...args)};`;
    const preloadPath = path.join(root, 'preload.cjs'); fs.writeFileSync(preloadPath, preload);
    const old = '---\nsource: github\n---\nold\n', manifest = 'previous manifest\n';
    fs.writeFileSync(path.join(projects, 'old.md'), old); fs.writeFileSync(path.join(projects, '.github-sync.json'), manifest);
    const run = fault => spawnSync(process.execPath, ['--require', preloadPath, path.join(scripts, 'sync-github-projects.mjs')], {
      cwd: root, encoding:'utf8', env:{...process.env, GITHUB_TOKEN:'synthetic', SYNC_TEST_FAULT:fault ? '1' : '0'},
    });
    const failed = run(true);
    assert.match(failed.stderr, /INJECTED_ENOSPC/); assert.notEqual(failed.status, 0);
    assert.equal(fs.readFileSync(path.join(projects, 'old.md'), 'utf8'), old);
    assert.equal(fs.readFileSync(path.join(projects, '.github-sync.json'), 'utf8'), manifest);
    const retry = run(false);
    assert.equal(retry.status, 0, retry.stderr); assert.equal(fs.existsSync(path.join(projects, 'new.md')), true);
    assert.equal(fs.existsSync(path.join(projects, 'old.md')), false);
  } finally { fs.rmSync(root, {recursive:true, force:true}); }
});
