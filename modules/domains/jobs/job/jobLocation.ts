import type { JobWorkMode } from '../types';

/**
 * A job's places: one per line (or separated by ";"), trimmed, each once (case and Turkish dotted/dotless I ignored:
 * "İzmir" = "izmir"), at most 10. Kept identical to kui-wordpress-saas plugin/kui-jobs (Jobs::parse_locations).
 */
export function parseJobLocations(text: string): string[] {
  const fold = (v: string) => v.replace(/[İIı]/g, 'i').toLowerCase();
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of text.split(/[\r\n;]+/)) {
    const l = raw.replace(/\s+/g, ' ').trim().slice(0, 120);
    if (l && !seen.has(fold(l))) {
      seen.add(fold(l));
      out.push(l);
    }
  }
  return out.slice(0, 10);
}

type JobPlaces = { location?: string | null; locations?: string[] | null; remoteToo?: boolean | null; workMode?: JobWorkMode };

/** The places to show: `locations` when given, else `location`. */
export function jobLocations(job: JobPlaces): string[] {
  return job.locations && job.locations.length > 0 ? parseJobLocations(job.locations.join('\n')) : job.location ? parseJobLocations(job.location) : [];
}

/** Whether the job may also be done remotely besides its places (never for a REMOTE job: that is remote already). */
export function jobRemoteToo(job: JobPlaces): boolean {
  return !!job.remoteToo && job.workMode !== 'REMOTE';
}

/** The location line: the places joined by " · ", then the word for remote when the job may also be done remotely. */
export function jobLocationLine(job: JobPlaces, remoteLabel = 'Remote'): string {
  const places = jobLocations(job);
  return (jobRemoteToo(job) ? [...places, remoteLabel] : places).join(' · ');
}
