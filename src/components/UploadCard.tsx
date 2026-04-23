'use client';

import { useRef, useState } from 'react';

interface UploadCardProps {
  onFileSelected: (file: File) => void;
  disabled?: boolean;
}

export default function UploadCard({ onFileSelected, disabled = false }: UploadCardProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [dragError, setDragError] = useState<string | null>(null);

  function handleFile(file: File) {
    if (!file.name.endsWith('.csv')) {
      setDragError('Only .csv files are accepted.');
      return;
    }
    setDragError(null);
    setSelectedFileName(file.name);
    onFileSelected(file);
  }

  function handleClick() {
    if (!disabled) inputRef.current?.click();
  }

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
    e.target.value = '';
  }

  function handleDragOver(e: React.DragEvent) {
    e.preventDefault();
    if (!disabled) setIsDragging(true);
  }

  function handleDragLeave() {
    setIsDragging(false);
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setIsDragging(false);
    if (disabled) return;
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }

  return (
    <div className="w-full max-w-lg mx-auto">
      <div
        onClick={handleClick}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={[
          'relative flex flex-col items-center justify-center gap-3',
          'rounded-2xl border-2 border-dashed px-8 py-14',
          'transition-colors duration-150',
          disabled
            ? 'cursor-not-allowed opacity-50 border-zinc-700'
            : isDragging
            ? 'cursor-copy border-[#6c47ff] bg-[#6c47ff]/5'
            : 'cursor-pointer border-zinc-700 hover:border-zinc-500',
        ].join(' ')}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".csv"
          className="hidden"
          onChange={handleChange}
          disabled={disabled}
        />

        <svg
          xmlns="http://www.w3.org/2000/svg"
          className={`h-10 w-10 ${isDragging ? 'text-[#6c47ff]' : 'text-zinc-500'}`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={1.5}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5"
          />
        </svg>

        <div className="text-center">
          <p className="text-sm font-medium text-zinc-200">
            {isDragging ? 'Drop your CSV file here' : 'Drop CSV here or click to browse'}
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            Accepts Apollo.io profile URLs and LinkedIn URLs
          </p>
        </div>
      </div>

      {dragError && (
        <p className="mt-2 text-center text-xs text-red-400">{dragError}</p>
      )}

      {selectedFileName && !dragError && (
        <p className="mt-2 text-center text-xs text-zinc-500 truncate">
          <span className="text-zinc-400">{selectedFileName}</span>
        </p>
      )}
    </div>
  );
}
