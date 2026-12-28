import { useCallback, useEffect, useState } from 'react';
import type { BootstrapData, StoreSettings } from '../shared/types.ts';
import { AdminPanel } from './components/AdminPanel.tsx';
import { Storefront } from './components/Storefront.tsx';

interface District {
  name: string;
  thanas: string[];
}

type FullBootstrap = BootstrapData & { districts: District[] };

export default function App() {
  const [data, setData] = useState<FullBootstrap | null>(null);
  const [mode, setMode] = useState<'store' | 'admin'>(() =>
    window.location.pathname.startsWith('/admin') ? 'admin' : 'store',
  );
  const [error, setError] = useState('');

  const loadBootstrap = useCallback(async () => {
    try {
      const res = await fetch('/api/bootstrap');
      if (!res.ok) throw new Error('Failed to load store data');
      const json: FullBootstrap = await res.json();
      setData(json);
    } catch {
      setError('Could not connect to the HelloSquare server.');
    }
  }, []);

  useEffect(() => {
    loadBootstrap();
  }, [loadBootstrap]);

  // Apply owner-configurable brand colours live (matching components/brand-style.blade.php)
  useEffect(() => {
    if (!data) return;
    document.documentElement.style.setProperty('--brand', data.settings.brandColor);
    document.documentElement.style.setProperty('--accent', data.settings.accentColor);
  }, [data?.settings.brandColor, data?.settings.accentColor]);

  const handleSettingsUpdated = (settings: StoreSettings) => {
    setData((prev) => (prev ? { ...prev, settings } : prev));
  };

  if (error) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#faf8f3] p-6 text-center">
        <div className="max-w-sm rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
          <h1 className="text-lg font-bold text-stone-900">Connection error</h1>
          <p className="mt-2 text-sm text-stone-600">{error}</p>
          <button
            type="button"
            onClick={loadBootstrap}
            className="mt-4 rounded-lg bg-[#0d5652] px-4 py-2 text-sm font-semibold text-white"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#faf8f3]">
        <div className="flex items-center gap-3 text-sm font-semibold text-[#0d5652]">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-[#0d5652] border-t-transparent" />
          Loading HelloSquare...
        </div>
      </div>
    );
  }

  if (mode === 'admin') {
    return (
      <AdminPanel
        settings={data.settings}
        categories={data.categories}
        landingPages={data.landingPages}
        onSwitchToStore={() => {
          setMode('store');
          window.scrollTo({ top: 0 });
        }}
        onSettingsUpdated={handleSettingsUpdated}
        onRefreshStore={loadBootstrap}
      />
    );
  }

  return (
    <Storefront
      settings={data.settings}
      categories={data.categories}
      banners={data.banners}
      products={data.products}
      reviews={data.reviews}
      landingPages={data.landingPages}
      districts={data.districts}
      onSwitchToAdmin={() => {
        setMode('admin');
        window.scrollTo({ top: 0 });
      }}
      onRefreshStore={loadBootstrap}
    />
  );
}
