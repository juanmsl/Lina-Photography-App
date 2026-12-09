import { Button, ConfirmationModal, InputPassword } from 'polpo/components';
import { useState } from 'react';
import { useFormContext } from 'react-hook-form';
import { LuKey, LuLock, LuRefreshCw, LuSun, LuX } from 'react-icons/lu';

import { useScrim } from '../../theme';
import { Pill } from '../StatusBadge';

import { ReadOnlyField, SettingsCard } from './SettingsCard';
import { VerificationPanel } from './VerificationPanel';

import type { CheckState } from './use-check';
import type { PlanUsage, SettingsInput, SettingsView } from '../../../../shared/api';

type Props = {
  id: string;
  settings: SettingsView;
  check: CheckState;
  usage: PlanUsage | null;
  onForget: () => Promise<void>;
};

const number = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 1 });

/**
 * The saved URL as a mask built from the hint the main process sends (cloud
 * name and the last digits of the API key). The secret never reaches the window.
 */
const masked = (hint: string | null) => {
  const match = hint?.match(/^(.+) · clave terminada en (\w+)$/);

  return match ? `cloudinary://••••••••${match[2]}:••••••••••••@${match[1]}` : (hint ?? 'Guardada');
};

const usageDetail = (usage: PlanUsage) =>
  usage.credits
    ? `${number.format(usage.credits.used)} de ${number.format(usage.credits.limit)} créditos`
    : `${number.format(usage.resources)} archivos · ${number.format(usage.derived)} versiones`;

/** Configuración → Cuenta de Cloudinary, with the results of "Probar conexión" on the right. */
export const CloudinaryCard = ({ id, settings, check, usage, onForget }: Props) => {
  const { setValue } = useFormContext<Required<SettingsInput>>();
  const scrim = useScrim();
  const [replacing, setReplacing] = useState(false);
  const [forgetting, setForgetting] = useState(false);
  const { saved, hint } = settings.cloudinary;
  const editing = !saved || replacing;
  const failed = check.result !== null && !check.result.ok;

  const stopReplacing = () => {
    setValue('cloudinaryUrl', '');
    setReplacing(false);
  };

  return (
    <SettingsCard
      id={id}
      icon={LuKey}
      title='Cuenta de Cloudinary'
      subtitle='Revelado usa la Admin API para subir fotos, crear versiones y firmar direcciones.'
      className='gap-4'
      status={
        saved ? (
          <Pill tone={failed ? 'alert' : 'ok'}>{failed ? 'Con problemas' : 'Conectada'}</Pill>
        ) : (
          <Pill tone='muted'>Sin configurar</Pill>
        )
      }
    >
      <div className='grid grid-cols-[minmax(0,1fr)_23.75rem] items-start gap-7'>
        <div className='flex min-w-0 flex-col gap-3'>
          {editing ? (
            <InputPassword.Controller
              name='cloudinaryUrl'
              label='CLOUDINARY_URL'
              autoFocus={replacing}
              placeholder={
                saved
                  ? 'Pega la nueva URL para reemplazar la guardada'
                  : 'cloudinary://<api_key>:<api_secret>@<cloud_name>'
              }
            />
          ) : (
            <ReadOnlyField label='CLOUDINARY_URL' value={masked(hint)} />
          )}
          {saved && (
            <span className='flex items-center gap-1.5 font-code t-small text-ash'>
              <LuLock className='size-[0.8125rem] text-moss' /> Guardada en el Llavero de macOS · la app nunca la
              muestra completa
            </span>
          )}
          <p className='t-caption text-smoke'>
            Pega la variable de entorno de la API (Cloudinary → Settings → API Keys). Mejor aún: crea una clave solo
            para Revelado, así puedes revocarla sin afectar los sitios.
          </p>
          <div className='flex flex-wrap items-center gap-2'>
            <Button
              color='primary'
              type='button'
              variant='outlined'
              size='small'
              onClick={() => void check.check()}
              isLoading={check.running}
              disabled={!saved}
            >
              <LuRefreshCw /> Probar conexión
            </Button>
            {saved && (
              <Button
                color='primary'
                type='button'
                variant='outlined'
                size='small'
                onClick={() => (replacing ? stopReplacing() : setReplacing(true))}
              >
                {replacing ? (
                  'Cancelar reemplazo'
                ) : (
                  <>
                    <LuKey /> Reemplazar URL
                  </>
                )}
              </Button>
            )}
            {saved && (
              <Button type='button' variant='text' color='alert' size='small' onClick={() => setForgetting(true)}>
                <LuX /> Desconectar
              </Button>
            )}
          </div>
        </div>
        <VerificationPanel
          check={check}
          idle={saved ? 'Toca “Probar conexión” para revisar la cuenta.' : 'Guarda la URL para revisar la cuenta.'}
          hide={usage ? ['Uso del plan'] : []}
          extra={usage ? [{ label: 'Uso del plan', detail: usageDetail(usage), icon: LuSun }] : []}
        />
      </div>
      <ConfirmationModal
        {...scrim}
        isOpen={forgetting}
        onClose={() => setForgetting(false)}
        title='¿Desconectar Cloudinary?'
        acceptText='Desconectar'
        rejectText='Cancelar'
        onAccept={async () => {
          await onForget();
          setReplacing(false);
        }}
      >
        Se borra la CLOUDINARY_URL del Llavero. Las fotos y versiones siguen en Cloudinary, pero Revelado no podrá
        subir, regenerar ni publicar hasta que pegues una URL de nuevo.
      </ConfirmationModal>
    </SettingsCard>
  );
};
