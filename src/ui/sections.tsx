/** The portfolio content, shared by the 3D panels and the plain page. */
import { useState } from 'react';
import {
  about,
  contact,
  featuredProjects,
  journey,
  moreProjects,
  now,
  projectSkills,
  resume,
  skillGroups,
  type Project,
  type RegionId,
} from '../content';
import { useStore } from '../store';

const asset = (file: string) => import.meta.env.BASE_URL + file;

function External({ href, children, label }: { href: string; children: string; label?: string }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" aria-label={label}>
      {children}
    </a>
  );
}

export function ResumeAction({ className = 'button' }: { className?: string }) {
  if (resume.file)
    return (
      <a className={className} href={asset(resume.file)} download>
        Download resume
      </a>
    );
  return (
    <a
      className={className}
      href={`mailto:${contact.email}?subject=${encodeURIComponent(resume.requestSubject)}`}
    >
      Request resume by email
    </a>
  );
}

function About() {
  return (
    <div className="about">
      <img
        src={asset(about.photo.file)}
        alt={about.photo.alt}
        width={480}
        height={480}
        loading="lazy"
        decoding="async"
      />
      <div className="lead">
        {about.paragraphs.map((p) => (
          <p key={p}>{p}</p>
        ))}
      </div>
      <dl className="facts">
        {about.facts.map((f) => (
          <div key={f.label}>
            <dt>{f.label}</dt>
            <dd>{f.value}</dd>
          </div>
        ))}
      </dl>
      <div className="row">
        <ResumeAction />
        <a className="button quiet" href={`mailto:${contact.email}`}>
          Email Ankit
        </a>
      </div>
    </div>
  );
}

function FeaturedProject({ project: p }: { project: Project }) {
  return (
    <article className="project">
      <h3>{p.name}</h3>
      {p.subtitle && <p className="subtitle">{p.subtitle}</p>}
      {p.credit && <p className="subtitle">{p.credit}</p>}
      {p.facts && (
        <ul className="stats" aria-label="Key numbers">
          {p.facts.map((f) => (
            <li key={f.label}>
              <strong>{f.value}</strong> <span>{f.label}</span>
            </li>
          ))}
        </ul>
      )}
      <dl>
        <dt>Problem</dt>
        <dd>{p.problem}</dd>
        <dt>What was built</dt>
        <dd>{p.built}</dd>
        <dt>A design decision</dt>
        <dd>{p.decision}</dd>
        <dt>Status</dt>
        <dd>{p.status}</dd>
      </dl>
      <p className="stack">{p.stack.join(', ')}</p>
      {p.repo && (
        <a
          className="button"
          href={p.repo}
          target="_blank"
          rel="noreferrer"
          aria-label={`View ${p.name} code on GitHub`}
        >
          View code
        </a>
      )}
    </article>
  );
}

function Projects() {
  return (
    <>
      {featuredProjects.map((p) => (
        <FeaturedProject key={p.id} project={p} />
      ))}
      <h3 className="group-title">More projects</h3>
      <ul className="compact">
        {moreProjects.map((p) => (
          <li key={p.id}>
            <h4>{p.name}</h4>
            {p.credit && <span className="credit">{p.credit}</span>}
            <p>
              {p.built} <span className="stack">{p.stack.join(', ')}</span>
            </p>
            {p.repo && (
              <External href={p.repo} label={`View ${p.name} code on GitHub`}>
                View code
              </External>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}

const allProjects = [...featuredProjects, ...moreProjects];

function Skills() {
  const [skill, setSkill] = useState<string | null>(null);
  const choose = (s: string) => {
    const next = s === skill ? null : s;
    setSkill(next);
    // The matching satellite above the Arsenal lights up.
    useStore.getState().set({ skill: next });
  };
  const using = skill ? allProjects.filter((p) => projectSkills[p.id].includes(skill)) : [];
  return (
    <>
      <p className="hint">Choose a skill to see which projects use it.</p>
      {skillGroups.map((g) => (
        <div className="skill-group" key={g.name}>
          <h3>{g.name}</h3>
          <ul>
            {g.skills.map((s) => (
              <li key={s}>
                <button type="button" aria-pressed={s === skill} onClick={() => choose(s)}>
                  {s}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
      <div className="used-in">
        <h3>{skill ? `Projects using ${skill}` : 'Projects'}</h3>
        <p className="visually-hidden" role="status">
          {skill ? `${skill} is used in ${using.map((p) => p.name).join(', ')}.` : ''}
        </p>
        <ul className={skill ? 'filtering' : undefined}>
          {allProjects.map((p) => (
            <li key={p.id} data-match={using.includes(p) || undefined}>
              {p.name}
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

function Journey() {
  const { leetcode: l } = journey;
  const parts = [
    { name: 'Easy', n: l.easy },
    { name: 'Medium', n: l.medium },
    { name: 'Hard', n: l.hard },
  ];
  return (
    <>
      <h3 className="group-title">Experience</h3>
      {journey.experience.map((e) => (
        <article className="entry" key={e.title}>
          <p className="date">{e.dates}</p>
          <h4>{e.title}</h4>
          <p className="org">{e.org}</p>
          <p>{e.detail}</p>
        </article>
      ))}
      <h3 className="group-title">Problem solving</h3>
      <p className="leetcode">
        <strong>{l.solved}</strong> LeetCode problems, contest rating {l.rating}
      </p>
      <div className="split" aria-hidden="true">
        {parts.map((p) => (
          <span key={p.name} style={{ flexGrow: p.n }} data-level={p.name} />
        ))}
      </div>
      <ul className="split-key">
        {parts.map((p) => (
          <li key={p.name} data-level={p.name}>
            {p.n} {p.name.toLowerCase()}
          </li>
        ))}
      </ul>
      <p className="date">As of {l.asOf}</p>
      <h3 className="group-title">Certifications</h3>
      <ul className="certs">
        {journey.certifications.map((c) => (
          <li key={c.name}>
            <span>{c.name}</span> <span className="date">{c.date}</span>
          </li>
        ))}
      </ul>
      <h3 className="group-title">Recognition</h3>
      <ul className="plain-list">
        {journey.recognition.map((r) => (
          <li key={r}>{r}</li>
        ))}
      </ul>
    </>
  );
}

function Now() {
  return (
    <ul className="now">
      {now.map((n) => (
        <li key={n.name}>
          <p className="status">{n.status}</p>
          <h3>{n.name}</h3>
          <p>{n.detail}</p>
          {n.progress && (
            <progress
              value={n.progress.value}
              max={n.progress.max}
              aria-label={`${n.progress.value} of ${n.progress.max}`}
            />
          )}
          <p className="date">Last updated {n.updated}</p>
        </li>
      ))}
    </ul>
  );
}

function Contact() {
  return (
    <>
      <p className="client-line">{contact.clientLine}</p>
      <a className="email" href={`mailto:${contact.email}`}>
        {contact.email}
      </a>
      <dl className="facts">
        {contact.links.map((l) => (
          <div key={l.label}>
            <dt>{l.label}</dt>
            <dd>
              <External href={l.url} label={`${l.label}: ${l.text}`}>
                {l.text}
              </External>
            </dd>
          </div>
        ))}
        <div>
          <dt>Resume</dt>
          <dd>
            {!resume.file && <p>{resume.missingNote}</p>}
            <ResumeAction />
          </dd>
        </div>
      </dl>
    </>
  );
}

export const sectionFor: Record<RegionId, () => React.JSX.Element> = {
  about: About,
  projects: Projects,
  skills: Skills,
  journey: Journey,
  now: Now,
  contact: Contact,
};
