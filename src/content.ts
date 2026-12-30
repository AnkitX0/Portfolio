/**
 * Every word, number and link on the site lives in this file.
 * Edit here; nothing in the 3D code needs to change.
 *
 * Facts come from docs/ORIGINAL_BRIEF.txt. The "problem" and "decision" lines on the
 * project cards, which the brief asks for but does not word, come from Ankit's career profile.
 */

export type RegionId = 'about' | 'projects' | 'skills' | 'journey' | 'now' | 'contact';

export interface Region {
  /** Also the deep-link hash: #projects, #skills, ... */
  id: RegionId;
  /** Place name on Ruinworld. */
  place: string;
  /** Plain section name. */
  title: string;
  line: string;
  action: string;
  accent: string;
}

export interface Project {
  id: string;
  name: string;
  subtitle?: string;
  credit?: string;
  problem?: string;
  built: string;
  decision?: string;
  status?: string;
  facts?: { value: string; label: string }[];
  stack: string[];
  repo?: string;
}

export interface SkillGroup {
  name: string;
  skills: string[];
}

export interface NowItem {
  name: string;
  detail: string;
  status: string;
  updated: string;
  /** Only where there is a real count behind it. */
  progress?: { value: number; max: number };
}

export const site = {
  issue: 'Issue 01',
  name: 'Ankit Singh',
  role: 'I build backend systems, machine learning applications and automation tools.',
  target: 'Backend · Distributed systems · Databases · Fintech infrastructure',
};

export const captions = {
  incursion: 'Two worlds. One sky.',
  impact: 'Incursion',
  forging: 'From the wreckage.',
  finale: 'To be continued... with you?',
  kernel: { name: 'Kernel', line: 'Systems and backend' },
  ember: { name: 'Ember', line: 'AI and experiments' },
};

export const regions: Region[] = [
  {
    id: 'about',
    place: 'Citadel',
    title: 'About',
    line: 'Who I am, where I study and what I am open to.',
    action: 'Meet Ankit',
    accent: '#d9e4f2',
  },
  {
    id: 'projects',
    place: 'Forge',
    title: 'Projects',
    line: 'A distributed print system, an interview platform and a phishing detector.',
    action: 'See projects',
    accent: '#ff8a3d',
  },
  {
    id: 'skills',
    place: 'Arsenal',
    title: 'Skills',
    line: 'The tools I use, and the projects that use them.',
    action: 'See skills',
    accent: '#37d6c5',
  },
  {
    id: 'journey',
    place: 'Archive',
    title: 'Journey',
    line: 'Experience, certifications and 615 solved problems.',
    action: 'Read the journey',
    accent: '#e9c07a',
  },
  {
    id: 'now',
    place: 'Frontier',
    title: 'Now',
    line: 'What is under construction right now.',
    action: 'See current work',
    accent: '#ff6a55',
  },
  {
    id: 'contact',
    place: 'Beacon',
    title: 'Contact',
    line: 'Need a website or a backend? Let’s talk.',
    action: 'Get in touch',
    accent: '#7cc4ff',
  },
];

export const about = {
  photo: { file: 'ankit-singh.webp', alt: 'Ankit Singh, smiling, in a dark green kurta' },
  paragraphs: [
    'I’m a third-year B.Tech CSE (AI & ML) student at Parul University, Vadodara.',
    'I build backend systems, machine learning applications and automation tools.',
  ],
  facts: [
    { label: 'Studying', value: 'B.Tech CSE (AI & ML), Parul University' },
    { label: 'Dates', value: 'July 2024 to June 2028' },
    { label: 'Based in', value: 'Vadodara' },
    { label: 'Open to', value: 'Remote, on-site or hybrid work' },
  ],
};

export const featuredProjects: Project[] = [
  {
    id: 'heds',
    name: 'HEDS',
    subtitle: 'Hybrid Edge Distributed Print System',
    problem:
      'Campus print shops take files over WhatsApp or USB drives and set up each job by hand. That means queues, misprints, duplicate jobs and personal documents left on shop computers.',
    built:
      'Print orders travel from a QR storefront to the shop’s printers. A FastAPI and PostgreSQL backend queues each job, and a Python edge agent with its own SQLite queue prints it.',
    decision:
      'Agents claim jobs with FOR UPDATE SKIP LOCKED, so two agents never take the same row. Each claim is a lease: if an agent crashes, the lease expires and the job can be claimed again.',
    status: 'In development. Payments run in mock mode by default.',
    facts: [{ value: '59', label: 'test functions' }],
    stack: ['Next.js', 'FastAPI', 'PostgreSQL', 'Python', 'SQLite'],
    repo: 'https://github.com/AnkitX0/HEDS-Hybrid-Edge-Distributed-Print-System',
  },
  {
    id: 'interview',
    name: 'AI Interview Intelligence Platform',
    problem:
      'Practising alone gives you no questions about your own resume, and no record of whether you are improving.',
    built:
      'Mock interviews built from a resume, with scoring and progress tracking across sessions.',
    decision:
      'Eye-contact and blink tracking runs in the browser with MediaPipe, so video never leaves the candidate’s machine.',
    status: 'In development.',
    facts: [
      { value: '735', label: 'questions' },
      { value: '228', label: 'test functions' },
    ],
    stack: ['React', 'FastAPI', 'SQLAlchemy', 'MediaPipe'],
    repo: 'https://github.com/AnkitX0/Interview_System',
  },
  {
    id: 'phishing',
    name: 'PhishingGuard',
    credit: 'Built with Anmol Kumar Mishra',
    problem:
      'Elderly and non-technical users need to spot dangerous links without knowing anything about cybersecurity.',
    built: 'A Chrome extension and ML API that classify a URL and explain why.',
    decision:
      'The Random Forest was scored again with repeated dataset rows removed, and both numbers are published rather than only the higher one.',
    status: 'Tested on a held-out dataset split only. Real-world accuracy is unmeasured.',
    facts: [
      { value: '96.92%', label: 'accuracy, held-out split' },
      { value: '94.96%', label: 'with repeated rows removed' },
    ],
    stack: ['Chrome extension', 'FastAPI', 'scikit-learn', 'React'],
    repo: 'https://github.com/AnkitX0/PhishingExtensiom',
  },
];

export const moreProjects: Project[] = [
  {
    id: 'handgesture',
    name: 'HandGesture',
    credit: 'Team project',
    built: 'Sign language to text and speech.',
    stack: ['MediaPipe', 'PyTorch'],
    repo: 'https://github.com/RaghavXE/HandGesture',
  },
  {
    id: 'agritrust',
    name: 'Agri-Trust',
    credit: 'Team project',
    built: 'Browser prototype of a farmer marketplace. Escrow and delivery proof are simulated.',
    stack: ['HTML', 'CSS', 'JavaScript'],
  },
  {
    id: 'java',
    name: 'Java desktop apps',
    built: 'School, library, vehicle logging and ticket booking systems.',
    stack: ['Java', 'SQL'],
  },
];

export const skillGroups: SkillGroup[] = [
  {
    name: 'Languages',
    skills: ['Python', 'Java', 'TypeScript', 'JavaScript', 'SQL', 'HTML', 'CSS'],
  },
  {
    name: 'Backend and data',
    skills: ['FastAPI', 'REST', 'SQLAlchemy', 'Alembic', 'PostgreSQL', 'SQLite'],
  },
  { name: 'Frontend', skills: ['React', 'Next.js', 'Vite', 'Tailwind CSS'] },
  {
    name: 'ML and vision',
    skills: ['scikit-learn', 'XGBoost', 'PyTorch', 'pandas', 'MediaPipe', 'OpenCV'],
  },
  { name: 'Tools', skills: ['Docker', 'pytest', 'Chrome extensions', 'CUPS/IPP'] },
];

/** Which skills each project uses. Checked against the public repositories on 30 December 2026. */
export const projectSkills: Record<string, string[]> = {
  heds: [
    'Python',
    'TypeScript',
    'SQL',
    'FastAPI',
    'REST',
    'SQLAlchemy',
    'Alembic',
    'PostgreSQL',
    'SQLite',
    'React',
    'Next.js',
    'Tailwind CSS',
    'Docker',
    'pytest',
    'CUPS/IPP',
  ],
  interview: [
    'Python',
    'JavaScript',
    'SQL',
    'HTML',
    'CSS',
    'FastAPI',
    'REST',
    'SQLAlchemy',
    'Alembic',
    'PostgreSQL',
    'SQLite',
    'React',
    'Vite',
    'MediaPipe',
    'Docker',
    'pytest',
  ],
  phishing: [
    'Python',
    'TypeScript',
    'HTML',
    'CSS',
    'FastAPI',
    'REST',
    'React',
    'Vite',
    'Tailwind CSS',
    'scikit-learn',
    'XGBoost',
    'pandas',
    'Chrome extensions',
  ],
  handgesture: ['Python', 'PyTorch', 'MediaPipe', 'OpenCV', 'HTML', 'JavaScript'],
  agritrust: ['HTML', 'CSS', 'JavaScript'],
  java: ['Java', 'SQL'],
};

export const journey = {
  experience: [
    {
      title: 'AI/ML project contributor',
      org: 'Parul University',
      dates: 'January to July 2025',
      detail:
        'Face recognition attendance system: image preprocessing, the encoding pipeline and MySQL.',
    },
    {
      title: 'Freelance frontend developer',
      org: 'Educational website for a chemistry teacher',
      dates: 'June 2022 to June 2023',
      detail: 'Built alone, from requirements to deployment.',
    },
  ],
  recognition: ['Top 100 in the AIML Industrial-Level Program', 'House Captain'],
  certifications: [
    { name: 'AWS Academy Graduate: Data Engineering', date: 'March 2026' },
    { name: 'AWS Academy Graduate: Cloud Foundations', date: 'February 2026' },
    { name: 'Certiport IT Specialist: JavaScript', date: '2025' },
    { name: 'Certiport IT Specialist: HTML and CSS', date: '2025' },
  ],
  leetcode: {
    solved: 615,
    easy: 255,
    medium: 321,
    hard: 39,
    rating: '1,540',
    asOf: '26 December 2026',
  },
};

export const now: NowItem[] = [
  {
    name: 'HEDS',
    detail: 'Moving toward production.',
    status: 'In development',
    updated: '26 December 2026',
  },
  {
    name: 'AI Interview Intelligence Platform',
    detail: 'Mock interviews, scoring and progress tracking.',
    status: 'In development',
    updated: '26 December 2026',
  },
  {
    name: 'The climb to 1,000 LeetCode problems',
    detail: '615 solved so far.',
    status: '615 of 1,000',
    updated: '26 December 2026',
    progress: { value: 615, max: 1000 },
  },
  {
    name: 'This portfolio',
    detail: 'Two worlds, one planet, rebuilt from scratch.',
    status: 'New build',
    updated: '30 December 2026',
  },
];

export const contact = {
  email: 'ankitsingh10a@gmail.com',
  clientLine: 'Need a website or a backend? Let’s talk.',
  links: [
    { label: 'GitHub', text: 'github.com/AnkitX0', url: 'https://github.com/AnkitX0' },
    {
      label: 'LinkedIn',
      text: 'linkedin.com/in/ankit3k',
      url: 'https://www.linkedin.com/in/ankit3k',
    },
    { label: 'LeetCode', text: 'ankit_3k', url: 'https://leetcode.com/u/ankit_3k/' },
  ],
};

/**
 * To publish a resume: put the PDF in public/ and set `file` to its name, for example
 * 'Ankit-Singh-Resume.pdf'. Every resume button then becomes a direct download.
 * Check the PDF for a phone number first.
 */
export const resume: { file: string | null; missingNote: string; requestSubject: string } = {
  file: `AnkitSingh.pdf`,
  missingNote: 'The PDF isn’t on the site yet. Ask by email for the current version.',
  requestSubject: 'Resume request',
};

export const secret = {
  title: 'You found the way through.',
  message: 'All six regions explored. Thank you for staying to look around.',
};
