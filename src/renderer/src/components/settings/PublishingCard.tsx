import { Button, InputPassword, Switch } from 'polpo/components';
import { cn } from 'polpo/helpers';
import { LuCloudUpload, LuDatabase, LuGlobe } from 'react-icons/lu';

import { Pill } from '../StatusBadge';

import { SettingsCard } from './SettingsCard';
import { sanityStatus } from './sanity-status';

import type { SettingsView } from '../../../../shared/api';

type Props = {
  id: string;
  settings: SettingsView;
  onPublish: () => void;
  isPublishing: boolean;
  /** Scrolls to "Contenido del sitio", where Sanity is set up. */
  onOpenSanity: () => void;
};

const relative = new Intl.RelativeTimeFormat('es-CO', { numeric: 'auto' });

const UNITS: Array<[Intl.RelativeTimeFormatUnit, number]> = [
  ['day', 86_400_000],
  ['hour', 3_600_000],
  ['minute', 60_000],
];

/** "hace 2 horas", "ayer", "hace un momento". */
const ago = (iso: string) => {
  const elapsed = Date.now() - new Date(iso).getTime();
  const unit = UNITS.find(([, ms]) => elapsed >= ms);

  return unit ? relative.format(-Math.floor(elapsed / unit[1]), unit[0]) : 'hace un momento';
};

/**
 * Configuración → Publicación: what "Publicar" does, the Vercel Deploy Hook
 * (write-only) and "Publicar ahora", which runs the same flow as the title bar.
 */
export const PublishingCard = ({ id, settings, onPublish, isPublishing, onOpenSanity }: Props) => {
  const sanity = sanityStatus(settings);
  const { deployHookSaved, lastPublishedAt } = settings.publishing;

  return (
    <SettingsCard
      id={id}
      icon={LuGlobe}
      title='Publicación'
      subtitle='Lo que pasa al tocar “Publicar” en la app.'
      className='min-w-0 flex-1'
    >
      <button
        type='button'
        onClick={onOpenSanity}
        title='Ir a Contenido del sitio'
        className='flex items-center gap-2.5 rounded-lg border border-border bg-background px-3 py-2.5 text-left transition-colors hover:border-ash'
      >
        <LuDatabase className='size-4 shrink-0 text-ash' />
        <span className='flex min-w-0 flex-1 flex-col gap-0.5'>
          <span className='t-caption font-medium text-foreground'>Contenido del sitio</span>
          <span className='truncate font-code t-small text-smoke'>
            Sanity · {settings.sanity.projectId || 'sin proyecto'} / {settings.sanity.dataset || 'production'}
          </span>
        </span>
        <Pill tone={sanity.tone}>{sanity.label}</Pill>
      </button>
      <div className='flex items-start gap-2.5'>
        <div className='flex min-w-0 flex-1 flex-col gap-0.5'>
          <span className='t-label font-medium text-foreground'>Firmar direcciones al publicar</span>
          <span className='t-small text-smoke'>
            La app firma las URLs y las guarda con el contenido. El sitio ya no necesita CLOUDINARY_URL en Vercel.
          </span>
        </div>
        <div title='Siempre activo: publicar siempre firma las direcciones'>
          <Switch
            name='signUrls'
            aria-label='Firmar direcciones al publicar (siempre activo)'
            color='accent'
            size='small'
            value
            setValue={() => undefined}
            readOnly
          />
        </div>
      </div>
      <InputPassword.Controller
        name='deployHookUrl'
        label='Deploy Hook de Vercel (rama main)'
        placeholder={
          deployHookSaved ? 'Guardado. Pega otro para reemplazarlo.' : 'https://api.vercel.com/v1/integrations/deploy/…'
        }
      />
      <p className='t-small text-smoke'>
        Créalo en Vercel → lina-photography-portfolio → Settings → Git → Deploy Hooks. Se guarda cifrado; sin él,
        “Publicar” solo firma las direcciones.
      </p>
      <div className='flex-1' />
      <div className='flex items-center gap-2'>
        <span
          aria-hidden
          className={cn('size-[0.4375rem] shrink-0 rounded-full', lastPublishedAt ? 'bg-moss' : 'bg-smoke')}
        />
        <span
          className='min-w-0 flex-1 font-code t-small text-smoke'
          title={
            lastPublishedAt
              ? new Date(lastPublishedAt).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' })
              : undefined
          }
        >
          {lastPublishedAt ? `Última publicación ${ago(lastPublishedAt)}` : 'Todavía no se ha publicado desde Revelado'}
        </span>
        <Button
          type='button'
          color='accent'
          size='small'
          onClick={onPublish}
          isLoading={isPublishing}
          disabled={!settings.cloudinary.saved || !settings.sanity.tokenSaved}
          title='Firma las direcciones de las fotos en Sanity y pide a Vercel que publique el sitio'
        >
          <LuCloudUpload /> Publicar ahora
        </Button>
      </div>
    </SettingsCard>
  );
};
