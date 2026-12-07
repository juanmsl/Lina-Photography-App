import { Button, Input, InputPassword } from 'polpo/components';
import { LuDatabase, LuExternalLink, LuRefreshCw } from 'react-icons/lu';

import { api } from '../../api';
import { Pill } from '../StatusBadge';

import { SettingsCard } from './SettingsCard';
import { VerificationPanel } from './VerificationPanel';
import { sanityStatus } from './sanity-status';

import type { CheckState } from './use-check';
import type { SettingsView } from '../../../../shared/api';

type Props = { id: string; settings: SettingsView; check: CheckState };

/** Configuración → Contenido del sitio: the Sanity project and its Editor token (write-only). */
export const SanityCard = ({ id, settings, check }: Props) => {
  const status = sanityStatus(settings);

  return (
    <SettingsCard
      id={id}
      icon={LuDatabase}
      title='Contenido del sitio'
      subtitle='Sanity guarda categorías, proyectos y datos de las fotos. linanieto.com los lee al compilar.'
      status={<Pill tone={status.tone}>{status.label}</Pill>}
    >
      <div className='grid grid-cols-[minmax(0,1fr)_23.75rem] items-start gap-7'>
        <div className='flex min-w-0 flex-col gap-3'>
          <div className='grid grid-cols-[minmax(0,1fr)_12rem] gap-3'>
            <Input.Controller name='sanityProjectId' label='ID del proyecto' placeholder='abc123de' />
            <Input.Controller name='sanityDataset' label='Dataset' placeholder='production' />
          </div>
          <InputPassword.Controller
            name='sanityToken'
            label='Token con permiso de Editor'
            placeholder={settings.sanity.tokenSaved ? 'Guardado. Pega otro para reemplazarlo.' : 'sk…'}
          />
          <p className='t-caption text-smoke'>
            El mismo valor de SANITY_PROJECT_ID que usa lina-nieto. El token se crea en sanity.io/manage → API → Tokens
            y se guarda cifrado; sin él la app solo puede leer.
          </p>
          <div className='flex flex-wrap gap-2'>
            <Button
              color='primary'
              type='button'
              variant='outlined'
              size='small'
              onClick={() => void check.check()}
              isLoading={check.running}
              disabled={!settings.sanity.projectId}
            >
              <LuRefreshCw /> Probar conexión
            </Button>
            <Button
              color='primary'
              type='button'
              variant='text'
              size='small'
              onClick={() => void api.openExternal('https://www.sanity.io/manage')}
            >
              <LuExternalLink /> Abrir Sanity
            </Button>
          </div>
        </div>
        <VerificationPanel
          check={check}
          idle={
            settings.sanity.projectId
              ? 'Toca “Probar conexión” para revisar el contenido.'
              : 'Guarda el ID del proyecto para revisar el contenido.'
          }
        />
      </div>
    </SettingsCard>
  );
};
