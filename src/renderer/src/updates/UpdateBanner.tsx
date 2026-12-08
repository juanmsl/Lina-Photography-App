import { Button } from 'polpo/components';
import { useState } from 'react';
import { LuDownload, LuRotateCw } from 'react-icons/lu';

import { useUpdates } from './use-updates';

/**
 * The strip under the title bar when a new version of Revelado is ready (or
 * when there is one the app cannot install by itself). "Más tarde" hides it
 * until the next version; a ready update still installs when the app quits.
 */
export const UpdateBanner = () => {
  const { status, install, openRelease } = useUpdates();
  const [hidden, setHidden] = useState<string | null>(null);
  const [installing, setInstalling] = useState(false);
  const state = status?.state;

  if (!state || (state.stage !== 'ready' && state.stage !== 'available') || hidden === state.version) return null;

  const ready = state.stage === 'ready';

  return (
    <div role='status' className='flex items-center gap-3 border-b border-border bg-raised px-6 py-2 t-small'>
      <span className='size-[0.4375rem] shrink-0 rounded-full bg-gold' aria-hidden />
      <span className='min-w-0 flex-1 text-foreground'>
        {ready ? (
          <>
            Revelado <span className='font-code text-gold'>v{state.version}</span> está lista. Se instala al cerrar la
            app, o ahora con “Reiniciar y actualizar”.
          </>
        ) : (
          <>
            Hay una versión nueva, <span className='font-code text-gold'>v{state.version}</span>. {state.reason}
          </>
        )}
      </span>
      <Button type='button' color='primary' variant='text' size='small' onClick={() => setHidden(state.version)}>
        Más tarde
      </Button>
      {ready ? (
        <Button
          type='button'
          color='accent'
          size='small'
          isLoading={installing}
          onClick={() => {
            setInstalling(true);
            void install().finally(() => setInstalling(false));
          }}
        >
          <LuRotateCw /> Reiniciar y actualizar
        </Button>
      ) : (
        <Button type='button' color='primary' size='small' onClick={() => void openRelease()}>
          <LuDownload /> Descargar v{state.version}
        </Button>
      )}
    </div>
  );
};
