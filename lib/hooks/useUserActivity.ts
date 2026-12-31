'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';

export type UserActivityTab = 'notifications' | 'alerts' | 'ai_predicts';

export function useUserActivity(tab: UserActivityTab, lang: string, enabled = true, refreshVersion = 0) {
  const pathname = usePathname();
  const [itemsByTab, setItemsByTab] = useState<Partial<Record<UserActivityTab, any[]>>>({});
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [retryVersion, setRetryVersion] = useState(0);

  useEffect(() => {
    if (!enabled) return;

    let controller: AbortController | undefined;
    const load = async () => {
      controller?.abort();
      const request = new AbortController();
      controller = request;
      setStatus('loading');

      try {
        const params = new URLSearchParams({ tab, lang });
        const response = await fetch(`/api/user-activity?${params}`, {
          cache: 'no-store',
          signal: request.signal,
        });
        if (!response.ok) throw new Error(`Activity request failed (${response.status})`);

        const items = await response.json();
        if (request.signal.aborted) return;
        setItemsByTab(previous => ({ ...previous, [tab]: items }));
        setStatus('ready');
      } catch {
        if (!request.signal.aborted) setStatus('error');
      }
    };

    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') void load();
    };

    void load();
    document.addEventListener('visibilitychange', refreshWhenVisible);
    return () => {
      controller?.abort();
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, [enabled, lang, pathname, refreshVersion, retryVersion, tab]);

  return {
    itemsByTab,
    isLoading: status === 'loading',
    hasError: status === 'error',
    retry: () => setRetryVersion(version => version + 1),
  };
}
