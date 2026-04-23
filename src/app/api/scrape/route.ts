import { NextResponse } from 'next/server';
import { extractIdentifier } from '@/lib/parseUrl';
import { bulkMatch, type PersonResult } from '@/lib/apolloClient';

interface ScrapeRequest {
  urls: string[];
}

interface ScrapeResponse {
  results: PersonResult[];
  skipped: number;
  errors: number;
}

const BATCH_SIZE = 10;
const RATE_LIMIT_MS = 300;

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  if (!body || typeof body !== 'object' || !Array.isArray((body as ScrapeRequest).urls)) {
    return NextResponse.json({ error: '`urls` must be an array' }, { status: 400 });
  }

  const { urls } = body as ScrapeRequest;

  if (urls.length === 0) {
    return NextResponse.json({ results: [], skipped: 0, errors: 0 } satisfies ScrapeResponse);
  }

  if (urls.length > 500) {
    return NextResponse.json({ error: 'Maximum 500 URLs per request' }, { status: 400 });
  }

  if (!urls.every((u) => typeof u === 'string')) {
    return NextResponse.json({ error: 'All items in `urls` must be strings' }, { status: 400 });
  }

  const identifiers = urls.map(extractIdentifier);
  const valid = identifiers.filter((id) => id.type !== 'unknown');
  const skipped = identifiers.length - valid.length;

  const results: PersonResult[] = [];
  let errors = 0;

  for (let i = 0; i < valid.length; i += BATCH_SIZE) {
    const batch = valid.slice(i, i + BATCH_SIZE);

    try {
      const matched = await bulkMatch(batch);
      results.push(...matched);
    } catch (err) {
      console.error(`Apollo batch ${i}–${i + BATCH_SIZE} failed:`, err);
      errors++;
    }

    if (i + BATCH_SIZE < valid.length) {
      await sleep(RATE_LIMIT_MS);
    }
  }

  return NextResponse.json({ results, skipped, errors } satisfies ScrapeResponse);
}
