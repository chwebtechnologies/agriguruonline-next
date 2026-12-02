import { createHash } from 'node:crypto';
import { unstable_cache } from 'next/cache';
import { MediaCoverageError, readCoverageRows } from './sheets';
import { publicHttpsUrl } from './urls';

export type MediaEntry = {
  url: string;
  title?: string;
  publisher?: string;
  type?: string;
  date?: string;
  description?: string;
  orientation?: 'landscape' | 'portrait';
  sequence?: number;
  thumbnailUrl?: string;
};

function normalizeEntries(entries: MediaEntry[]): MediaEntry[] {
  const byUrl = new Map<string, MediaEntry>();
  for (const entry of entries) {
    const url = publicHttpsUrl(entry.url)?.href;
    if (url && !byUrl.has(url)) byUrl.set(url, { ...entry, url });
  }
  return [...byUrl.values()];
}

function normalizeDate(value: unknown): string | undefined {
  if (typeof value === 'number' && value >= 1 && value < 2_958_466) {
    // Google Sheets stores dates as days since December 30, 1899.
    return new Date(Date.UTC(1899, 11, 30) + Math.floor(value) * 86_400_000)
      .toISOString().slice(0, 10);
  }
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return;
  const date = new Date(value);
  if (!Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value) return value;
}

function parseCoverageRows(values: unknown[][]): MediaEntry[] {
  const [headers = [], ...rows] = values;
  const columns = new Map(headers.map((header, index) => [String(header).trim().toLowerCase(), index]));
  if (!columns.has('url') || !columns.has('published')) {
    throw new MediaCoverageError('Google Sheet needs URL and Published column headers.');
  }

  return normalizeEntries(rows.flatMap((row): MediaEntry[] => {
    const cell = (label: string) => row[columns.get(label) ?? -1];
    const string = (label: string) => {
      const value = cell(label);
      return typeof value === 'string' ? value.trim() || undefined : undefined;
    };
    const published = cell('published');
    const url = string('url');
    if (!url || (published !== true && string('published')?.toUpperCase() !== 'TRUE')) return [];

    const orientation = string('orientation')?.toLowerCase();
    const rawSequence = cell('sequence');
    const sequence = typeof rawSequence === 'number' ? rawSequence : Number(string('sequence'));
    const thumbnail = string('thumbnail url');
    return [{
      url,
      title: string('title'),
      publisher: string('publisher'),
      type: string('type'),
      date: normalizeDate(cell('date')),
      description: string('description'),
      orientation: orientation === 'portrait' || orientation === 'landscape' ? orientation : undefined,
      sequence: Number.isSafeInteger(sequence) ? sequence : undefined,
      thumbnailUrl: thumbnail ? publicHttpsUrl(thumbnail)?.href : undefined,
    }];
  }));
}

const readCachedEntries = unstable_cache(
  async (id: string, tab: string) => parseCoverageRows(await readCoverageRows(id, tab)),
  ['media-coverage-sheet-v2'],
  { revalidate: 5 },
);

export async function getMediaEntries(): Promise<MediaEntry[]> {
  const id = process.env.MEDIA_COVERAGE_SHEET_ID?.trim();
  if (!id) throw new MediaCoverageError('MEDIA_COVERAGE_SHEET_ID is missing.');
  const tab = process.env.MEDIA_COVERAGE_SHEET_TAB?.trim() || 'Media Coverage';
  return readCachedEntries(id, tab);
}

export function thumbnailId({ url, thumbnailUrl }: MediaEntry): string {
  return createHash('sha256').update(JSON.stringify([url, thumbnailUrl])).digest('hex').slice(0, 32);
}
