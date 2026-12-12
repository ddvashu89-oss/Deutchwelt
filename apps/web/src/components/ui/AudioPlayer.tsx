import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, Download, RefreshCw } from 'lucide-react';

interface AudioPlayerProps {
  src: string;
  className?: string;
}

function normalizeAudioBlobType(type: string, src: string): string {
  const base = (type || '').split(';')[0].trim().toLowerCase();
  if (base === 'video/webm') return 'audio/webm';
  if (base === 'video/mp4') return 'audio/mp4';
  if (base.startsWith('audio/')) return base;
  if (src.includes('.mp4') || src.includes('.m4a')) return 'audio/mp4';
  if (src.includes('.ogg')) return 'audio/ogg';
  if (src.includes('.wav')) return 'audio/wav';
  if (src.includes('.mp3')) return 'audio/mpeg';
  return 'audio/webm';
}

export function AudioPlayer({ src, className = 'w-full h-9' }: AudioPlayerProps) {
  const [activeSrc, setActiveSrc] = useState(src);
  const [loadingFallback, setLoadingFallback] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const triedBlobFallbackRef = useRef(false);
  const blobUrlRef = useRef<string | null>(null);

  const revokeBlobUrl = () => {
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = null;
    }
  };

  useEffect(() => {
    revokeBlobUrl();
    triedBlobFallbackRef.current = false;
    setActiveSrc(src);
    setErrorMessage(null);
    setLoadingFallback(false);
    return () => revokeBlobUrl();
  }, [src]);

  const fetchAsBlob = async () => {
    setLoadingFallback(true);
    setErrorMessage(null);
    try {
      const response = await fetch(src, { credentials: 'include' });
      if (!response.ok) {
        let message = `Audio could not be loaded (HTTP ${response.status}).`;
        try {
          const data = await response.json();
          if (typeof data?.error === 'string' && data.error) message = data.error;
        } catch {
          // Response body was not JSON.
        }
        throw new Error(message);
      }
      const rawBlob = await response.blob();
      if (!rawBlob.size) {
        throw new Error('The uploaded audio file is empty.');
      }
      const normalizedType = normalizeAudioBlobType(rawBlob.type || response.headers.get('content-type') || '', src);
      const audioBlob = rawBlob.type === normalizedType ? rawBlob : new Blob([rawBlob], { type: normalizedType });
      revokeBlobUrl();
      const objectUrl = URL.createObjectURL(audioBlob);
      blobUrlRef.current = objectUrl;
      setActiveSrc(objectUrl);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Unable to play this audio recording in your browser.');
    } finally {
      setLoadingFallback(false);
    }
  };

  const handleAudioError = () => {
    if (!triedBlobFallbackRef.current && !src.startsWith('blob:') && !src.startsWith('data:')) {
      triedBlobFallbackRef.current = true;
      void fetchAsBlob();
      return;
    }
    setErrorMessage('Audio format could not be played directly in this browser. Try downloading the recording.');
  };

  const handleRetry = () => {
    triedBlobFallbackRef.current = true;
    void fetchAsBlob();
  };

  return (
    <div className="w-full space-y-2">
      <div className="flex items-center gap-2">
        <audio
          key={activeSrc}
          src={activeSrc}
          controls
          preload="metadata"
          onError={handleAudioError}
          className={className}
        />
        {!src.startsWith('blob:') && (
          <a
            href={src}
            download
            target="_blank"
            rel="noreferrer"
            title="Download audio"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-500 transition-colors hover:border-navy hover:text-navy"
          >
            <Download className="h-3.5 w-3.5" />
          </a>
        )}
      </div>
      {loadingFallback && (
        <p className="text-[11px] text-dark-muted">Loading audio recording...</p>
      )}
      {errorMessage && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
          <span className="flex items-center gap-1.5">
            <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-700" />
            <span>{errorMessage}</span>
          </span>
          <button
            type="button"
            onClick={handleRetry}
            className="inline-flex items-center gap-1 font-bold text-navy hover:underline"
          >
            <RefreshCw className="h-3 w-3" /> Retry
          </button>
        </div>
      )}
    </div>
  );
}
