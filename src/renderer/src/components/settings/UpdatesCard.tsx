import { Button, Switch } from 'polpo/components';
import { LuDownload, LuRefreshCw, LuRotateCw } from 'react-icons/lu';

import { useUpdates } from '../../updates/use-updates';
import { Pill, type Tone } from '../StatusBadge';

import { SettingsCard } from './SettingsCard';

import type { UpdateState } from '../../../../shared/api';

const time = (iso: string) => new Date(iso).toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' });

/** The pill and the line under it for each stage of the updater. */
const describe = (state: UpdateState): { tone: Tone; label: string; detail: string } => {
  switch (state.stage) {
    case 'checking':
      return { tone: 'busy', label: 'Buscando', detail: 'Buscando una versión nueva en GitHub…' };
    case 'current':
      return {
        tone: 'ok',
        label: 'Al día',
        detail: `Es la versión más reciente. Revisado a las ${time(state.checkedAt)}.`,
      };
    case 'downloading':
      return {
        tone: 'busy',
        label: `${Math.round(state.progress * 100)} %`,
        detail: `Descargando v${state.version}…`,
      };
    case 'ready':
      return {
        tone: 'changed',
        label: `v${state.version} lista`,
        detail: 'Descargada y verificada. Se instala al cerrar la app, o ahora con “Reiniciar y actualizar”.',
      };
    case 'available':
      return { tone: 'changed', label: `v${state.version}`, detail: state.reason };
    case 'error':
      return { tone: 'alert', label: 'Error', detail: `No se pudo actualizar: ${state.message}` };
    default:
      return { tone: 'muted', label: 'Sin revisar', detail: 'Todavía no se ha buscado una versión nueva.' };
  }
};

/**
 * Configuración → Actualizaciones: the installed version, "Buscar
 * actualizaciones automáticamente" and the state of the last check. New
 * versions come from the releases of the app's GitHub repository.
 */
export const UpdatesCard = ({ id }: { id: string }) => {
  const { status, check, setAuto, install, openRelease } = useUpdates();

  if (!status) return null;

  const { state } = status;
  const { tone, label, detail } = describe(state);
  const busy = state.stage === 'checking' || state.stage === 'downloading';

  return (
    <SettingsCard
      id={id}
      icon={LuRefreshCw}
      title='Actualizaciones'
      subtitle='Versiones nuevas de Revelado, desde sus releases en GitHub.'
      status={<Pill tone={tone}>{label}</Pill>}
    >
      <div className='flex items-start gap-2.5'>
        <div className='flex min-w-0 flex-1 flex-col gap-0.5'>
          <span className='t-label font-medium text-foreground'>Buscar actualizaciones automáticamente</span>
          <span className='t-small text-smoke'>
            Al abrir la app y cada 6 horas. Si hay una versión nueva la descarga, revisa que sea Revelado y la instala
            al cerrar la app.
          </span>
        </div>
        <Switch
          name='autoUpdate'
          aria-label='Buscar actualizaciones automáticamente'
          color='accent'
          size='small'
          value={status.auto}
          setValue={value => void setAuto(Boolean(value))}
        />
      </div>
      <div className='flex items-center gap-3'>
        <span className='shrink-0 font-code t-small text-ash'>Instalada v{status.currentVersion}</span>
        <span className={`min-w-0 flex-1 t-small ${state.stage === 'error' ? 'text-coral' : 'text-smoke'}`}>
          {detail}
        </span>
        {state.stage === 'ready' && (
          <Button type='button' color='accent' size='small' onClick={() => void install()}>
            <LuRotateCw /> Reiniciar y actualizar
          </Button>
        )}
        {state.stage === 'available' && (
          <Button type='button' color='primary' variant='outlined' size='small' onClick={() => void openRelease()}>
            <LuDownload /> Descargar v{state.version}
          </Button>
        )}
        {state.stage !== 'ready' && (
          <Button type='button' color='primary' size='small' isLoading={busy} onClick={() => void check()}>
            Buscar ahora
          </Button>
        )}
      </div>
    </SettingsCard>
  );
};
