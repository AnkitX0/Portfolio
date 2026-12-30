import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { contact, featuredProjects, moreProjects, regions } from '../../src/content';
import { PlainPortfolio } from '../../src/fallback/PlainPortfolio';
import { startView } from '../../src/startView';
import { useStore } from '../../src/store';
import { sectionFor } from '../../src/ui/sections';

afterEach(cleanup);

describe('plain portfolio', () => {
  it('holds all six sections, every project and working contact links', () => {
    render(<PlainPortfolio reason="no-webgl" />);
    for (const r of regions) screen.getByRole('heading', { level: 2, name: r.title });
    for (const p of [...featuredProjects, ...moreProjects])
      expect(screen.getAllByText(p.name).length).toBeGreaterThan(0);
    for (const l of contact.links)
      expect(screen.getByRole('link', { name: `${l.label}: ${l.text}` }).getAttribute('href')).toBe(
        l.url,
      );
    expect(screen.queryByText('Open the 3D version')).toBeNull();
    screen.getByText(/can’t draw the 3D version/);
  });
});

describe('skills', () => {
  it('highlights the projects that use the chosen skill', () => {
    const Skills = sectionFor.skills;
    render(<Skills />);
    const button = screen.getByRole('button', { name: 'PyTorch' });
    fireEvent.click(button);
    expect(button.getAttribute('aria-pressed')).toBe('true');
    const list = screen.getByText('Projects using PyTorch').parentElement!;
    const matches = within(list)
      .getAllByRole('listitem')
      .filter((li) => li.dataset.match);
    expect(matches.map((m) => m.textContent)).toEqual(['HandGesture']);
    expect(useStore.getState().skill).toBe('PyTorch');
    fireEvent.click(button);
    expect(useStore.getState().skill).toBeNull();
  });
});

describe('start view', () => {
  const base = { param: null, reducedMotion: false, webgl: true };
  it('chooses 3D only when the device allows it', () => {
    expect(startView(base).view).toBe('3d');
    expect(startView({ ...base, webgl: false })).toEqual({
      view: 'plain',
      plainReason: 'no-webgl',
    });
    expect(startView({ ...base, reducedMotion: true }).plainReason).toBe('reduced-motion');
    expect(startView({ ...base, reducedMotion: true, param: '3d' }).view).toBe('3d');
    expect(startView({ ...base, param: 'plain' }).view).toBe('plain');
    expect(startView({ param: '3d', reducedMotion: false, webgl: false }).view).toBe('plain');
  });
});

describe('visited regions', () => {
  it('counts each region once', () => {
    const { openRegion } = useStore.getState();
    regions.forEach((r) => openRegion(r.id));
    openRegion('about');
    expect(useStore.getState().visited).toHaveLength(6);
    openRegion(null);
  });
});
