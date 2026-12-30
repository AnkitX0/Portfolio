import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import * as content from '../../src/content';

const brief = readFileSync('docs/ORIGINAL_BRIEF.txt', 'utf8').replace(/\s+/g, ' ');
const all = JSON.stringify(content);

describe('content against the brief', () => {
  it.each(['59', '735', '228', '96.92%', '94.96%', '615', '255', '321', '39', '1,540'])(
    'number %s is on the site and in the brief',
    (n) => {
      expect(brief).toContain(n);
      expect(all).toContain(n);
    },
  );

  it('uses only profile and repository links that the brief lists', () => {
    const urls = [...all.matchAll(/https:\/\/[^"]+/g)].map((m) => m[0]);
    expect(urls.length).toBeGreaterThanOrEqual(7);
    for (const u of urls) {
      if (u.includes('leetcode.com')) expect(brief).toContain('ankit_3k');
      else expect(brief).toContain(u.replace('https://', '').replace('www.', ''));
    }
    expect(brief).toContain(content.contact.email);
  });

  it('keeps the attribution and honesty notes', () => {
    const [heds, , phishing] = content.featuredProjects;
    expect(heds.status).toMatch(/mock mode/);
    expect(phishing.credit).toMatch(/Anmol Kumar Mishra/);
    expect(phishing.status).toMatch(/Real-world accuracy is unmeasured/);
    const [hand, agri] = content.moreProjects;
    expect(hand.credit).toBe('Team project');
    expect(agri.credit).toBe('Team project');
    expect(agri.built).toMatch(/simulated/);
  });

  it('maps every skill to at least one project, and only real skills', () => {
    const skills = content.skillGroups.flatMap((g) => g.skills);
    const used = Object.values(content.projectSkills).flat();
    for (const s of skills) expect(used).toContain(s);
    for (const s of used) expect(skills).toContain(s);
    const ids = [...content.featuredProjects, ...content.moreProjects].map((p) => p.id);
    expect(Object.keys(content.projectSkills).sort()).toEqual(ids.sort());
  });

  it('points only at files that exist', () => {
    expect(existsSync(`public/${content.about.photo.file}`)).toBe(true);
    if (content.resume.file) expect(existsSync(`public/${content.resume.file}`)).toBe(true);
  });

  it('contains no phone number anywhere in the source or public files', () => {
    const walk = (d: string): string[] =>
      readdirSync(d).flatMap((f) => {
        const p = join(d, f);
        return statSync(p).isDirectory() ? walk(p) : [p];
      });
    for (const f of [...walk('src'), ...walk('public'), 'index.html'])
      expect(readFileSync(f, 'latin1')).not.toMatch(/\+91|(?<![\d.])[6-9]\d{4}[ -]?\d{5}(?!\d)/);
  });
});
