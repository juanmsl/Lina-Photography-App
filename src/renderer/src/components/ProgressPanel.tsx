import { Typography } from 'polpo/components';
import { cn } from 'polpo/helpers';
import { useEffect, useState } from 'react';
import { LuCheck, LuCircleAlert, LuLoaderCircle, LuX } from 'react-icons/lu';

import { api } from '../api';

import type { Progress } from '../../../shared/api';

const TITLES: Record<Progress['task'], string> = {
  upload: 'Subiendo a Cloudinary',
  watermark: 'Marca de agua',
  regenerate: 'Regenerando versiones',
  publish: 'Publicando',
  delete: 'Eliminando foto',
};

type Entry = Progress & { at: number };

/**
 * Floating panel with the progress of long tasks (uploads, watermark,
 * regeneration, publishing), fed by the main process. It hides a few seconds
 * after everything finished; errors stay until closed.
 */
export const ProgressPanel = () => {
  const [entries, setEntries] = useState<Array<Entry>>([]);

  useEffect(
    () =>
      api.onProgress(progress =>
        setEntries(list => {
          const key = `${progress.task}:${progress.id ?? ''}`;

          return [...list.filter(e => `${e.task}:${e.id ?? ''}` !== key), { ...progress, at: Date.now() }].slice(-8);
        }),
      ),
    [],
  );

  const running = entries.some(e => e.stage === 'running');
  const failed = entries.some(e => e.stage === 'error');

  useEffect(() => {
    if (running || failed || entries.length === 0) return undefined;

    const timer = setTimeout(() => setEntries([]), 5000);

    return () => clearTimeout(timer);
  }, [entries, running, failed]);

  if (entries.length === 0) return null;

  const task = entries.at(-1)!.task;

  return (
    <div
      role='status'
      className='fixed bottom-6 left-[17.5rem] z-50 flex w-[26rem] flex-col overflow-hidden rounded-xl border border-border bg-raised shadow-2xl shadow-black/60'
    >
      <div className='flex items-center gap-2 px-4 py-3'>
        {running ? (
          <LuLoaderCircle className='size-4 animate-spin text-gold' />
        ) : failed ? (
          <LuCircleAlert className='size-4 text-coral' />
        ) : (
          <LuCheck className='size-4 text-moss' />
        )}
        <Typography variant='label' noPadding className='flex-1 font-semibold'>
          {TITLES[task]}
        </Typography>
        {!running && (
          <button
            type='button'
            aria-label='Cerrar'
            onClick={() => setEntries([])}
            className='text-ash hover:text-foreground'
          >
            <LuX className='size-4' />
          </button>
        )}
      </div>
      <ul className='flex max-h-64 flex-col overflow-y-auto border-t border-border'>
        {entries.map(entry => (
          <li
            key={`${entry.task}:${entry.id ?? ''}`}
            className='flex items-start gap-2 border-b border-border/60 px-4 py-2.5 last:border-0'
          >
            <span
              className={cn(
                'mt-1.5 size-1.5 shrink-0 rounded-full',
                entry.stage === 'running' ? 'bg-prussian' : entry.stage === 'done' ? 'bg-moss' : 'bg-coral',
              )}
            />
            <span className={cn('t-small', entry.stage === 'error' ? 'text-coral' : 'text-ash')}>{entry.message}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};
