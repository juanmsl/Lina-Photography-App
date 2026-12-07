import { Button, Input, Typography } from 'polpo/components';
import { cn } from 'polpo/helpers';
import { LuGlobe, LuPlus, LuRefreshCw, LuSearch, LuSettings } from 'react-icons/lu';

import type { SettingsView } from '../../../shared/api';

type Props = {
  settings: SettingsView | null;
  search: string;
  setSearch: (value: string) => void;
  onRefresh: () => void;
  isRefreshing: boolean;
  settingsOpen: boolean;
  onToggleSettings: () => void;
  onImport: () => void;
  onPublish: () => void;
  isPublishing: boolean;
};

/**
 * The window's title bar: it drags the window and leaves room on the left for
 * the macOS traffic lights (titleBarStyle "hiddenInset"). Its controls opt out
 * of the drag region.
 */
export const TitleBar = ({
  settings,
  search,
  setSearch,
  onRefresh,
  isRefreshing,
  settingsOpen,
  onToggleSettings,
  onImport,
  onPublish,
  isPublishing,
}: Props) => {
  const connected = Boolean(settings?.cloudinary.saved && settings.sanity.projectId);

  return (
    <header className='app-drag flex h-12 shrink-0 items-center gap-4 border-b border-border bg-background-paper pr-4 pl-24'>
      <div className='flex items-baseline gap-2'>
        <Typography variant='header4' noPadding className='font-title font-extrabold'>
          Revelado
        </Typography>
        <Typography variant='body' noPadding className='font-serif text-[1.05rem] text-ash italic'>
          portafolio de Lina
        </Typography>
      </div>
      <div className='flex-1' />
      <div className='app-no-drag title-search w-80'>
        <Input
          name='search'
          type='search'
          value={search}
          setValue={setSearch}
          placeholder='Buscar por título, archivo o lugar…'
          leftIcon={LuSearch}
          disabled={settingsOpen}
        />
      </div>
      <div className='flex-1' />
      <div className='flex items-center gap-2 rounded-full border border-border px-3 py-1 font-code t-small text-ash'>
        <span className={cn('size-1.5 rounded-full', connected ? 'bg-moss' : 'bg-smoke')} />
        {settings?.cloudinary.hint?.split(' · ')[0] ?? 'sin conectar'}
      </div>
      <div className='app-no-drag flex items-center gap-2'>
        <Button color='primary' variant='outlined' size='small' onClick={onImport} disabled={settingsOpen}>
          <LuPlus /> Importar fotos
        </Button>
        <Button
          color='accent'
          size='small'
          onClick={onPublish}
          isLoading={isPublishing}
          disabled={!connected}
          title='Firma las direcciones de las fotos en Sanity y pide a Vercel que publique el sitio'
        >
          <LuGlobe /> Publicar
        </Button>
        <Button
          color='primary'
          variant='outlined'
          size='small'
          forIcon
          aria-label='Volver a leer Sanity y Cloudinary'
          title='Volver a leer Sanity y Cloudinary'
          onClick={onRefresh}
          isLoading={isRefreshing}
          disabled={settingsOpen}
        >
          <LuRefreshCw />
        </Button>
        <Button
          variant={settingsOpen ? 'solid' : 'outlined'}
          color={settingsOpen ? 'accent' : 'primary'}
          size='small'
          forIcon
          aria-label='Configuración'
          title='Configuración'
          aria-pressed={settingsOpen}
          onClick={onToggleSettings}
        >
          <LuSettings />
        </Button>
      </div>
    </header>
  );
};
