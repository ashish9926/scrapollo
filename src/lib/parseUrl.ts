export type UrlIdentifier =
  | { type: 'apollo_id'; value: string; raw: string }
  | { type: 'linkedin_url'; value: string; raw: string }
  | { type: 'unknown'; value: string; raw: string };

const APOLLO_PERSON_RE = /app\.apollo\.io\/#\/people\/([a-f0-9]{24})/i;
const LINKEDIN_RE = /linkedin\.com\/in\/([^/?#\s]+)/i;

export function extractIdentifier(url: string): UrlIdentifier {
  const trimmed = url.trim();

  const apolloMatch = APOLLO_PERSON_RE.exec(trimmed);
  if (apolloMatch) {
    return { type: 'apollo_id', value: apolloMatch[1], raw: trimmed };
  }

  const linkedinMatch = LINKEDIN_RE.exec(trimmed);
  if (linkedinMatch) {
    const normalized = `https://www.linkedin.com/in/${linkedinMatch[1]}`;
    return { type: 'linkedin_url', value: normalized, raw: trimmed };
  }

  return { type: 'unknown', value: trimmed, raw: trimmed };
}

export function detectUrlColumns(rows: Record<string, string>[]): string[] {
  if (rows.length === 0) return [];

  const sampleSize = Math.min(5, rows.length);
  const sample = rows.slice(0, sampleSize);
  const columnNames = Object.keys(sample[0]);

  return columnNames.filter((col) =>
    sample.some((row) => /(apollo\.io|linkedin\.com)/i.test((row[col] ?? '').trim()))
  );
}
