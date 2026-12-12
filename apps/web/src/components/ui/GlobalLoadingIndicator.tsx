import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { useLanguage } from '../../context/LanguageContext.js';
import { getActiveRequestCount, subscribeToRequests } from '../../lib/requestActivity.js';
import { LoadingMark } from './LoadingState.js';

export function GlobalLoadingIndicator() {
  const active = useSyncExternalStore(subscribeToRequests, getActiveRequestCount, () => 0);
  const { language } = useLanguage();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(active > 0), active > 0 ? 250 : 350);
    return () => window.clearTimeout(timer);
  }, [active > 0]);

  if (!visible) return null;
  return <div className="pointer-events-none fixed inset-x-0 top-0 z-[100]" role="status" aria-live="polite" aria-label={language === 'de' ? 'Inhalte werden geladen' : 'Loading content'}>
    <div className="h-1 overflow-hidden bg-[#dfd1b9]/70"><div className="dw-loading-progress h-full w-1/3 rounded-r-full bg-gradient-to-r from-[#173b54] via-[#b78b46] to-[#d6ae58]" /></div>
    <div className="fixed bottom-4 right-4 flex items-center gap-2 rounded-full border border-[#e5d8bf] bg-[#fffcf6]/95 px-3 py-2 text-xs font-semibold text-navy shadow-card backdrop-blur-sm sm:absolute sm:bottom-auto sm:right-5 sm:top-3">
      <LoadingMark small />
      <span>{language === 'de' ? 'Wird geladen…' : 'Loading…'}</span>
    </div>
  </div>;
}
