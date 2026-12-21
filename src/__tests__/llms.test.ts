import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

test('the hiring index links published AI articles and excludes drafts and private employer names', () => {
  // Keep the copy under the repo so the generator resolves its normal dependencies.
  const root = fs.mkdtempSync(path.resolve('.llms-test-'));
  try {
    for (const dir of ['scripts', 'public', 'content/blog', 'content/yml']) {
      fs.mkdirSync(path.join(root, dir), { recursive: true });
    }
    const script = 'scripts/generate-llms.mjs';
    fs.copyFileSync(script, path.join(root, script));
    fs.writeFileSync(path.join(root, 'content/yml/workexperiences.yaml'), `
- company: ZOLL Data Systems
  description:
    - Integrated an ambulance dispatch model at ZOLL Data Systems.
`);
    const post = (slug: string, draft: boolean) => fs.writeFileSync(
      path.join(root, 'content/blog', slug + '.md'),
      `---\ntitle: Agent reliability\ntags: [agents]\ndescription: Checkpoint recovery at Visa Inc.\ndraft: ${draft}\n---\n`
    );
    post('go-sqlite-agent-recovery', false);
    post('sqlite-fts5-agent-memory', true);
    execFileSync(process.execPath, [script], { cwd: root });
    const index = fs.readFileSync(path.join(root, 'public/llms.txt'), 'utf8');
    const links = Array.from(index.matchAll(/\]\(([^)]+)\)/g), match => match[1]);
    expect(links).toContain('https://nirmalhk7.com/blog/go-sqlite-agent-recovery');
    expect(index).not.toContain('sqlite-fts5-agent-memory');
    expect(index).toContain('ambulance dispatch');
    expect(index).not.toMatch(/ZOLL Data Systems|Visa Inc/i);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
