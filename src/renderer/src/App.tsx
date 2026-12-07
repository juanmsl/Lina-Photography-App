import { Button, Typography } from 'polpo/components';
import { useCallback, useEffect, useState } from 'react';

import { api } from './api';
import { DeletePhotoDialog } from './components/DeletePhotoDialog';
import { ProgressPanel } from './components/ProgressPanel';
import { Sidebar } from './components/Sidebar';
import { TitleBar } from './components/TitleBar';
import { InboxPage } from './pages/InboxPage';
import { LibraryPage } from './pages/LibraryPage';
import { SettingsPage } from './pages/SettingsPage';
import { VersionsPage } from './pages/VersionsPage';

import type { View } from './status';
import type { DeleteResult, EditTarget, InboxItem, Library, Photo, SettingsView } from '../../shared/api';

type Load = { status: 'idle' | 'loading' | 'ready' | 'error'; error?: string };

export const App = () => {
  const [settings, setSettings] = useState<SettingsView | null>(null);
  const [library, setLibrary] = useState<Library | null>(null);
  const [inbox, setInbox] = useState<Array<InboxItem>>([]);
  const [load, setLoad] = useState<Load>({ status: 'idle' });
  const [view, setView] = useState<View>({ kind: 'all' });
  const [versionsKey, setVersionsKey] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [publishing, setPublishing] = useState(false);
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null);
  const [toDelete, setToDelete] = useState<Photo | null>(null);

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
    void api.getInbox().then(setInbox);
  }, []);

  // Read the library once Sanity is configured, and again when its settings change.
  useEffect(() => {
    if (configured) void refresh();
  }, [configured, refresh, settings?.sanity.projectId, settings?.sanity.dataset, settings?.cloudinary.saved]);

  // The project or category being viewed may disappear after a reload.
  useEffect(() => {
    if (!library || view.kind === 'all' || view.kind === 'unassigned' || view.kind === 'inbox') return;

    const exists =
      view.kind === 'project'
        ? library.projects.some(p => p._id === view.id)
        : library.categories.some(c => c._id === view.id);

    if (!exists) setView({ kind: 'all' });
  }, [library, view]);

  useEffect(() => {
    if (!notice || notice.error) return undefined;

    const timer = setTimeout(() => setNotice(null), 6000);

    return () => clearTimeout(timer);
  }, [notice]);

  const save = async (target: EditTarget) => setLibrary(await api.edit(target));

  const uploadFile = async (photo: Photo) => {
    const next = await api.uploadFileFor(photo._id);

    if (next) setLibrary(next);
  };

  const deleted = ({ library: next, cloudinaryError }: DeleteResult) => {
    const photo = toDelete;

    setLibrary(next);
    setToDelete(null);
    setVersionsKey(null);
    setNotice(
      cloudinaryError
        ? {
            text: `${photo?.file} se eliminó de Sanity, pero no de Cloudinary (${cloudinaryError}). Bórrala desde la consola de Cloudinary.`,
            error: true,
          }
        : { text: `${photo?.file} eliminada. linanieto.com la deja de mostrar en la próxima publicación.` },
    );
  };

  const importPhotos = async () => {
    setSettingsOpen(false);
    setVersionsKey(null);
    setView({ kind: 'inbox' });

    try {
      const { inbox: next, skipped } = await api.importPhotos();

      setInbox(next);

      if (skipped.length) setNotice({ text: `No se importaron (solo JPG o PNG): ${skipped.join(', ')}`, error: true });
    } catch (e) {
      setNotice({ text: (e as Error).message, error: true });
    }
  };

  const publish = async () => {
    setPublishing(true);

    try {
      const result = await api.publish();

      setSettings(await api.getSettings());
      setNotice({
        text: result.deployed
          ? `Publicado: ${result.signed} fotos firmadas. Vercel está construyendo linanieto.com.`
          : `${result.signed} fotos firmadas en Sanity. Guarda el Deploy Hook de Vercel para publicar el sitio desde aquí.`,
      });
    } catch (e) {
      setNotice({ text: (e as Error).message, error: true });
    } finally {
      setPublishing(false);
    }
  };

  const changeView = (next: View) => {
    setVersionsKey(null);
    setView(next);
  };

  const showSettings = settingsOpen || (settings !== null && !configured);
  const versionsPhoto = versionsKey ? (library?.photos.find(p => p.key === versionsKey) ?? null) : null;

  let content;

  if (!settings) content = <div className='flex-1' />;
  else if (showSettings) {
    content = (
      <SettingsPage
        settings={settings}
        onSaved={setSettings}
        onLibrary={setLibrary}
        onPublish={() => void publish()}
        isPublishing={publishing}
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
  } else if (library && versionsPhoto) {
    content = (
      <VersionsPage
        photo={versionsPhoto}
        onBack={() => setVersionsKey(null)}
        setLibrary={setLibrary}
        onDelete={setToDelete}
      />
    );
  } else if (library && view.kind === 'inbox') {
    content = <InboxPage inbox={inbox} setInbox={setInbox} library={library} setLibrary={setLibrary} />;
  } else if (library) {
    content = (
      <LibraryPage
        library={library}
        view={view}
        search={search}
        onSave={save}
        onOpenVersions={photo => setVersionsKey(photo.key)}
        onUploadFile={uploadFile}
        onDelete={setToDelete}
        onLibrary={setLibrary}
      />
    );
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
        onImport={() => void importPhotos()}
        onPublish={() => void publish()}
        isPublishing={publishing}
      />
      {notice && (
        <div
          role='status'
          className={`flex items-center gap-3 border-b border-border bg-raised px-6 py-2 t-small ${notice.error ? 'text-coral' : 'text-moss'}`}
        >
          <span className='flex-1'>{notice.text}</span>
          <button type='button' onClick={() => setNotice(null)} className='text-ash hover:text-foreground'>
            Cerrar
          </button>
        </div>
      )}
      {library?.warnings.length && !showSettings ? (
        <div className='border-b border-border bg-raised px-6 py-2 t-small text-gold'>{library.warnings.join(' ')}</div>
      ) : null}
      <div className='flex min-h-0 flex-1'>
        {!showSettings && (
          <Sidebar
            library={library}
            inboxCount={inbox.length}
            view={versionsKey ? { kind: 'all' } : view}
            setView={changeView}
          />
        )}
        {content}
      </div>
      <ProgressPanel />
      {library && toDelete && (
        <DeletePhotoDialog
          key={toDelete._id}
          photo={toDelete}
          library={library}
          isOpen
          onClose={() => setToDelete(null)}
          onDeleted={deleted}
        />
      )}
    </div>
  );
};
