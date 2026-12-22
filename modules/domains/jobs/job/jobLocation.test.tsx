import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { jobLocationLine, jobLocations, parseJobLocations } from './jobLocation';
import { JobWorkModeBadge } from './JobWorkModeBadge';

describe('job locations', () => {
  it('splits one place per line or ";", trims, keeps each once (Turkish I folded)', () => {
    expect(parseJobLocations(' İzmir,  Türkiye \r\n\nBerlin, Germany;izmir, türkiye')).toEqual(['İzmir, Türkiye', 'Berlin, Germany']);
    expect(parseJobLocations(' \n ; ')).toEqual([]);
    expect(parseJobLocations(Array.from({ length: 15 }, (_, i) => `${i}`).join('\n'))).toHaveLength(10);
  });

  it('uses locations when given, else location', () => {
    expect(jobLocations({ location: 'Ankara', locations: ['İzmir', 'Berlin'] })).toEqual(['İzmir', 'Berlin']);
    expect(jobLocations({ location: 'Ankara', locations: [] })).toEqual(['Ankara']);
    expect(jobLocations({})).toEqual([]);
  });

  it('adds remote to the line for a job that may also be done remotely', () => {
    expect(jobLocationLine({ locations: ['İzmir, Türkiye'], remoteToo: true, workMode: 'ONSITE' })).toBe('İzmir, Türkiye · Remote');
    expect(jobLocationLine({ locations: ['İzmir', 'Berlin'], workMode: 'ONSITE' })).toBe('İzmir · Berlin');
    expect(jobLocationLine({ locations: [], remoteToo: true, workMode: 'HYBRID' })).toBe('Remote');
    expect(jobLocationLine({ location: 'Remote (Worldwide)', remoteToo: true, workMode: 'REMOTE' })).toBe('Remote (Worldwide)');
  });

  it('says "On-site or remote" on the work mode badge', () => {
    render(<JobWorkModeBadge workMode="ONSITE" remoteToo />);
    expect(screen.getByText('On-site or remote')).toBeTruthy();
  });

  it('keeps a remote job\'s badge as it is', () => {
    render(<JobWorkModeBadge workMode="REMOTE" remoteToo />);
    expect(screen.getByText('Remote')).toBeTruthy();
  });
});
