import { Button, Typography } from 'polpo/components';
import { useCallback, useEffect, useState } from 'react';

import { api } from './api';
import { Sidebar } from './components/Sidebar';
import { TitleBar } from './components/TitleBar';
import { LibraryPage } from './pages/LibraryPage';
import { SettingsPage } from './pages/SettingsPage';

import type { View } from './status';
import type { EditTarget, Library, SettingsView } from '../../shared/api';

type Load = { status: 'idle' | 'loading' | 'ready' | 'error'; error?: string };

export const App = () => {
  const [settings, setSettings] = useState<SettingsView | null>(null);
  const [library, setLibrary] = useState<Library | null>(null);
  const [load, setLoad] = useState<Load>({ status: 'idle' });
  const [view, setView] = useState<View>({ kind: 'all' });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [search, setSearch] = useState('');

  const configured = Boolean(settings?.sanity.projectId);

  const refresh = useCallback(async () => {
    setLoad({ status: 'loading' });

    try {
      setLibrary(await api.loadLibrary());
      setLoad({ status: 'ready' });
    } catch (e) {
      setLoad({ status: 'error', error: (e as Error).message });
    }
  }, []);

  useEffect(() => {
    void api.getSettings().then(setSettings);
  }, []);

  // Read the library once Sanity is configured, and again when its settings change.
  useEffect(() => {
    if (configured) void refresh();
  }, [configured, refresh, settings?.sanity.projectId, settings?.sanity.dataset, settings?.cloudinary.saved]);

  const save = async (target: EditTarget) => setLibrary(await api.edit(target));

  // The project or category being viewed may disappear after a reload.
  useEffect(() => {
    if (!library || view.kind === 'all' || view.kind === 'unassigned') return;

    const exists =
      view.kind === 'project'
        ? library.projects.some(p => p._id === view.id)
        : library.categories.some(c => c._id === view.id);

    if (!exists) setView({ kind: 'all' });
  }, [library, view]);

  const showSettings = settingsOpen || (settings !== null && !configured);

  let content;

  if (!settings) content = <div className='flex-1' />;
  else if (showSettings) {
    content = (
      <SettingsPage
        settings={settings}
        onSaved={saved => {
          setSettings(saved);
        }}
      />
    );
  } else if (load.status === 'error') {
    content = (
      <main className='flex flex-1 flex-col items-center justify-center gap-3 text-center'>
        <Typography variant='header4' noPadding>
          No se pudo leer el contenido
        </Typography>
        <Typography variant='label' className='max-w-lg text-smoke'>
          {load.error}
        </Typography>
        <div className='flex gap-2'>
          <Button color='primary' variant='outlined' size='small' onClick={() => void refresh()}>
            Reintentar
          </Button>
          <Button color='primary' variant='text' size='small' onClick={() => setSettingsOpen(true)}>
            Revisar configuración
          </Button>
        </div>
      </main>
    );
  } else if (library) {
    content = <LibraryPage library={library} view={view} search={search} onSave={save} />;
  } else {
    content = (
      <main className='flex flex-1 items-center justify-center'>
        <Typography variant='label' className='text-smoke'>
          Leyendo Sanity y Cloudinary…
        </Typography>
      </main>
    );
  }

  return (
    <div className='flex h-full flex-col bg-background text-foreground'>
      <TitleBar
        settings={settings}
        search={search}
        setSearch={setSearch}
        onRefresh={() => void refresh()}
        isRefreshing={load.status === 'loading'}
        settingsOpen={showSettings}
        onToggleSettings={() => setSettingsOpen(open => !open)}
      />
      {library?.warnings.length && !showSettings ? (
        <div className='border-b border-border bg-raised px-6 py-2 t-small text-gold'>{library.warnings.join(' ')}</div>
      ) : null}
      <div className='flex min-h-0 flex-1'>
        {!showSettings && <Sidebar library={library} view={view} setView={setView} />}
        {content}
      </div>
    </div>
  );
};
