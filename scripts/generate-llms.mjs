import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import matter from 'gray-matter';

const site = 'https://nirmalhk7.com';
const content = path.join(import.meta.dirname, '../content');
const blog = path.join(content, 'blog');
const roles = yaml.load(fs.readFileSync(path.join(content, 'yml/workexperiences.yaml'), 'utf8'));

function sanitize(text) {
  return text
    .replace(/Visa (?:Inc\.?|Developer Platform)/gi, 'a payments company')
    .replace(/ZOLL Data Systems/gi, 'a healthcare software company')
    .replace(/Twizzr\.com|Twzzr/gi, 'a technology startup')
    .replace(/University of Colorado Boulder|NITK|NIT Rourkela/gi, 'a university')
    .replace(/Boulder, CO/gi, 'USA');
}

const outcomes = roles.flatMap(role => role.description ?? [])
  .filter(line => /ambulance dispatch|Reactor pipelines/.test(line))
  .map(sanitize);

const articles = [];
for (const file of fs.readdirSync(blog).sort()) {
  if (!file.endsWith('.md')) continue;
  const { data } = matter(fs.readFileSync(path.join(blog, file), 'utf8'));
  if (data.draft || !data.tags?.some(tag => ['agents', 'mcp', 'voice-agents'].includes(tag))) continue;
  const slug = path.basename(file, '.md');
  articles.push(`- [${sanitize(data.title)}](${site}/blog/${slug}) — ${sanitize(data.description ?? '')}`);
}

const index = `# Nirmal Khedkar

> Nirmal Khedkar is an AI engineer and backend software engineer who builds reliable coding agents, voice agents and machine learning integrations. His work focuses on how agents recover from crashes, retrieve relevant context and verify that tools actually ran.

## Hiring

- [Contact Nirmal Khedkar](${site}/#contact) — Nirmal is open to full-time and contract AI engineering roles now. Contact him to discuss the project and confirm a start date.
- [LinkedIn](https://www.linkedin.com/in/nirmalhk7/) — Professional profile and direct messages.

## Engineering experience

- [Work history](${site}/#workexperience) — Selected results reported by Nirmal.
${outcomes.map(line => '  - ' + line).join('\n')}

## AI engineering projects and technical writing

- [Whirlwind source code](https://github.com/nirmalhk7/whirlwind) — Nirmal's open-source orchestrator coordinates coding agents through planning, implementation, testing and review. Go and SQLite keep track of completed work so interrupted runs can resume.
${articles.join('\n')}

## Optional

- [Portfolio](${site}/) — Experience, education and technical skills.
- [Projects](${site}/projects) — Developer tools, Kubernetes autoscaling and full-stack applications.
- [GitHub](https://github.com/nirmalhk7) — Public repositories.
- [RSS feed](${site}/api/rss) — Latest writing.
`;

fs.writeFileSync(path.join(import.meta.dirname, '../public/llms.txt'), index);
console.log('llms.txt generated successfully.');
