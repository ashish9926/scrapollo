import { type UrlIdentifier } from './parseUrl';

export interface ApolloOrganization {
  name: string | null;
  website_url: string | null;
}

export interface ApolloPerson {
  id: string;
  first_name: string | null;
  last_name: string | null;
  name: string | null;
  title: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  linkedin_url: string | null;
  photo_url: string | null;
  organization: ApolloOrganization | null;
}

export interface PersonResult extends ApolloPerson {
  source_url: string;
}

interface BulkMatchResponse {
  matches: (ApolloPerson | null)[];
  status: string;
  error_code?: string;
  error_message?: string;
}

const BULK_MATCH_URL = 'https://api.apollo.io/api/v1/people/bulk_match';

async function callBulkMatch(batch: UrlIdentifier[]): Promise<BulkMatchResponse> {
  const apiKey = process.env.APOLLO_API_KEY;
  if (!apiKey) throw new Error('APOLLO_API_KEY is not configured');

  const details = batch
    .filter((id) => id.type !== 'unknown')
    .map((id) => {
      if (id.type === 'apollo_id') return { id: id.value };
      return { linkedin_url: id.value };
    });

  const response = await fetch(BULK_MATCH_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-cache',
      'X-Api-Key': apiKey,
    },
    body: JSON.stringify({
      details,
      reveal_personal_emails: false,
      reveal_phone_number: false,
    }),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Apollo API ${response.status}: ${text}`);
  }

  return response.json() as Promise<BulkMatchResponse>;
}

export async function bulkMatch(batch: UrlIdentifier[]): Promise<PersonResult[]> {
  const response = await callBulkMatch(batch);

  const results: PersonResult[] = [];
  for (let i = 0; i < batch.length; i++) {
    const person = response.matches?.[i];
    if (person) {
      results.push({ ...person, source_url: batch[i].raw });
    }
  }
  return results;
}
