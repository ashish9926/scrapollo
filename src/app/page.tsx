'use client';

import { useState } from 'react';
import Papa from 'papaparse';
import UploadCard from '@/components/UploadCard';
import { detectUrlColumns } from '@/lib/parseUrl';
import type { PersonResult } from '@/lib/apolloClient';

type Status = 'idle' | 'parsing' | 'processing' | 'done' | 'error';

interface Progress {
  current: number;
  total: number;
}

interface ScrapeResponse {
  results: PersonResult[];
  skipped: number;
  errors: number;
}

const CHUNK_SIZE = 50;

function downloadCsv(results: PersonResult[]) {
  const rows = results.map((r) => ({
    first_name: r.first_name ?? '',
    last_name: r.last_name ?? '',
    title: r.title ?? '',
    organization_name: r.organization?.name ?? '',
    city: r.city ?? '',
    state: r.state ?? '',
    country: r.country ?? '',
    linkedin_url: r.linkedin_url ?? '',
    source_url: r.source_url,
  }));

  const csv = Papa.unparse(rows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'scrapollo-results.csv';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export default function Home() {
  const [status, setStatus] = useState<Status>('idle');
  const [progress, setProgress] = useState<Progress>({ current: 0, total: 0 });
  const [results, setResults] = useState<PersonResult[]>([]);
  const [totalSkipped, setTotalSkipped] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleFileSelected(file: File) {
    setStatus('parsing');
    setResults([]);
    setErrorMessage(null);
    setTotalSkipped(0);

    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: async (parsed) => {
        const urlColumns = detectUrlColumns(parsed.data);

        if (urlColumns.length === 0) {
          setErrorMessage(
            'No Apollo.io or LinkedIn URLs found in the CSV. Make sure your file has a column with profile URLs.'
          );
          setStatus('error');
          return;
        }

        const urlSet = new Set<string>();
        for (const row of parsed.data) {
          for (const col of urlColumns) {
            const val = (row[col] ?? '').trim();
            if (val) urlSet.add(val);
          }
        }

        const urls = [...urlSet];

        if (urls.length === 0) {
          setErrorMessage('No profile URLs found in the detected columns.');
          setStatus('error');
          return;
        }

        if (urls.length > 500) {
          setErrorMessage(
            `Too many URLs (${urls.length}). Maximum 500 per run. Please split your CSV into smaller files.`
          );
          setStatus('error');
          return;
        }

        setStatus('processing');
        setProgress({ current: 0, total: urls.length });

        const allResults: PersonResult[] = [];
        let skippedTotal = 0;

        const chunks: string[][] = [];
        for (let i = 0; i < urls.length; i += CHUNK_SIZE) {
          chunks.push(urls.slice(i, i + CHUNK_SIZE));
        }

        for (const chunk of chunks) {
          try {
            const res = await fetch('/api/scrape', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ urls: chunk }),
            });

            if (!res.ok) {
              const err = await res.json().catch(() => ({ error: 'Unknown error' }));
              throw new Error((err as { error: string }).error ?? `HTTP ${res.status}`);
            }

            const data: ScrapeResponse = await res.json();
            allResults.push(...data.results);
            skippedTotal += data.skipped;
          } catch (err) {
            setErrorMessage(err instanceof Error ? err.message : 'An unexpected error occurred.');
            setStatus('error');
            return;
          }

          setProgress((p) => ({ ...p, current: p.current + chunk.length }));
        }

        setResults(allResults);
        setTotalSkipped(skippedTotal);
        setStatus('done');
      },
      error: (err) => {
        setErrorMessage(`Failed to parse CSV: ${err.message}`);
        setStatus('error');
      },
    });
  }

  function handleReset() {
    setStatus('idle');
    setResults([]);
    setErrorMessage(null);
    setTotalSkipped(0);
    setProgress({ current: 0, total: 0 });
  }

  const progressPct =
    progress.total > 0 ? Math.round((progress.current / progress.total) * 100) : 0;

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="border-b border-zinc-800 bg-zinc-900">
        <div className="max-w-2xl mx-auto px-6 py-4 flex items-center gap-3">
          <span className="text-sm font-mono font-bold tracking-widest text-[#6c47ff] uppercase">
            Scrapollo
          </span>
          <span className="text-zinc-600 text-xs">|</span>
          <span className="text-zinc-500 text-xs">Apollo.io contact extractor — no email credits</span>
        </div>
      </header>

      {/* Main */}
      <main className="flex-1 flex flex-col items-center justify-center px-6 py-16">
        <div className="w-full max-w-lg space-y-8">

          {/* Upload state */}
          {(status === 'idle' || status === 'parsing') && (
            <>
              <div className="text-center space-y-1">
                <h1 className="text-xl font-semibold text-zinc-100">Extract contact data</h1>
                <p className="text-sm text-zinc-500">
                  Upload a CSV with Apollo.io or LinkedIn profile URLs.
                  <br />
                  Public data is returned — emails are never revealed.
                </p>
              </div>
              <UploadCard
                onFileSelected={handleFileSelected}
                disabled={status === 'parsing'}
              />
              {status === 'parsing' && (
                <p className="text-center text-xs text-zinc-500 animate-pulse">Parsing CSV…</p>
              )}
            </>
          )}

          {/* Processing state */}
          {status === 'processing' && (
            <div className="space-y-4">
              <div className="text-center space-y-1">
                <h1 className="text-xl font-semibold text-zinc-100">Processing profiles</h1>
                <p className="text-sm text-zinc-500">
                  Looking up {progress.total} profile{progress.total !== 1 ? 's' : ''} via Apollo…
                </p>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-xs text-zinc-500">
                  <span>
                    {progress.current} / {progress.total}
                  </span>
                  <span>{progressPct}%</span>
                </div>
                <div className="h-2 rounded-full bg-zinc-800 overflow-hidden">
                  <div
                    className="h-full bg-[#6c47ff] rounded-full transition-all duration-300"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Done state */}
          {status === 'done' && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-zinc-800 bg-zinc-900 px-8 py-8 text-center space-y-2">
                <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-[#6c47ff]/10 mb-2">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="h-5 w-5 text-[#6c47ff]"
                    viewBox="0 0 20 20"
                    fill="currentColor"
                  >
                    <path
                      fillRule="evenodd"
                      d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                      clipRule="evenodd"
                    />
                  </svg>
                </div>
                <p className="text-2xl font-semibold text-zinc-100">{results.length}</p>
                <p className="text-sm text-zinc-400">
                  match{results.length !== 1 ? 'es' : ''} found
                  {totalSkipped > 0 && (
                    <span className="text-zinc-600"> · {totalSkipped} URL{totalSkipped !== 1 ? 's' : ''} skipped</span>
                  )}
                </p>
              </div>

              <div className="flex flex-col gap-3">
                <button
                  onClick={() => downloadCsv(results)}
                  disabled={results.length === 0}
                  className="w-full py-3 rounded-xl bg-[#6c47ff] hover:bg-[#5535e0] disabled:opacity-40 disabled:cursor-not-allowed text-sm font-medium text-white transition-colors"
                >
                  Download CSV
                </button>
                <button
                  onClick={handleReset}
                  className="w-full py-3 rounded-xl border border-zinc-700 hover:border-zinc-500 text-sm text-zinc-400 hover:text-zinc-200 transition-colors"
                >
                  Process another file
                </button>
              </div>
            </div>
          )}

          {/* Error state */}
          {status === 'error' && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-red-900/50 bg-red-950/20 px-8 py-8 text-center space-y-2">
                <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-red-900/30 mb-2">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="h-5 w-5 text-red-400"
                    viewBox="0 0 20 20"
                    fill="currentColor"
                  >
                    <path
                      fillRule="evenodd"
                      d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z"
                      clipRule="evenodd"
                    />
                  </svg>
                </div>
                <p className="text-sm text-red-300">{errorMessage}</p>
              </div>

              <button
                onClick={handleReset}
                className="w-full py-3 rounded-xl border border-zinc-700 hover:border-zinc-500 text-sm text-zinc-400 hover:text-zinc-200 transition-colors"
              >
                Try again
              </button>
            </div>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-zinc-900 py-4">
        <p className="text-center text-xs text-zinc-700">
          No emails are ever revealed. API key stays server-side.
        </p>
      </footer>
    </div>
  );
}
