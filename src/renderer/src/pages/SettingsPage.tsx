import { Button, Typography } from 'polpo/components';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { LuDatabase, LuDroplet, LuGlobe, LuKey, LuRefreshCw } from 'react-icons/lu';

import { api } from '../api';
import { WatermarkCard } from '../components/WatermarkCard';
import { CloudinaryCard } from '../components/settings/CloudinaryCard';
import { PublishingCard } from '../components/settings/PublishingCard';
import { SanityCard } from '../components/settings/SanityCard';
import { SettingsNav, type SettingsSection } from '../components/settings/SettingsNav';
import { UpdatesCard } from '../components/settings/UpdatesCard';
import { useCheck } from '../components/settings/use-check';
import { useChangedFields } from '../use-changed-fields';

import type { Library, PlanUsage, SettingsInput, SettingsView } from '../../../shared/api';

type Props = {
  settings: SettingsView;
  onSaved: (settings: SettingsView) => void;
  onLibrary: (library: Library) => void;
  /** The same publish flow as the title bar's "Publicar". */
  onPublish: () => void;
  isPublishing: boolean;
  /** "Volver a la biblioteca" in the settings menu; the link is hidden without it. */
  onBack?: () => void;
  /** To count the photos with and without the watermark; optional. */
  library?: Library | null;
};

/**
 * The settings menu. "Versiones" and "Preferencias" of the Figma file have no
 * settings yet, so they are left out; "Actualizaciones" is not in Figma.
 */
const SECTIONS: Array<SettingsSection> = [
  { id: 'cloudinary', label: 'Cuenta de Cloudinary', icon: LuKey },
  { id: 'marca-de-agua', label: 'Marca de agua', icon: LuDroplet },
  { id: 'contenido', label: 'Contenido del sitio', icon: LuDatabase },
  { id: 'publicacion', label: 'Publicación', icon: LuGlobe },
  { id: 'actualizaciones', label: 'Actualizaciones', icon: LuRefreshCw },
];

/** Distance from the top of the scroll area at which a card counts as the current one. */
const SPY_OFFSET = 48;

/**
 * Keeps the menu in step with the card in view. Cards that share a row have
 * the same top, so a click decides between them; while a click scrolls, the
 * spy waits for it to end.
 */
const useScrollSpy = (ids: Array<string>) => {
  const scrollRef = useRef<HTMLFormElement>(null);
  const clicked = useRef<string | null>(null);
  const scrolling = useRef(false);
  const [active, setActive] = useState(ids[0]);

  const update = useCallback(() => {
    const root = scrollRef.current;

    if (!root || scrolling.current) return;

    const rootTop = root.getBoundingClientRect().top;
    const tops = ids
      .map(id => ({ id, top: document.getElementById(id)?.getBoundingClientRect().top ?? Infinity }))
      .map(({ id, top }) => ({ id, top: top - rootTop }));
    const atBottom = root.scrollTop + root.clientHeight >= root.scrollHeight - 2;
    const passed = tops.filter(t => t.top <= SPY_OFFSET);
    const reached = atBottom ? tops.filter(t => t.top < root.clientHeight) : passed;

    if (!reached.length) return setActive(ids[0]);

    const last = Math.max(...reached.map(t => t.top));
    const tied = reached.filter(t => Math.abs(t.top - last) < 2).map(t => t.id);
    const pick = atBottom && clicked.current && reached.some(t => t.id === clicked.current) ? clicked.current : null;

    setActive(pick ?? (clicked.current && tied.includes(clicked.current) ? clicked.current : tied[0]));
  }, [ids]);

  useEffect(() => {
    const root = scrollRef.current;

    if (!root) return undefined;

    const ended = () => {
      scrolling.current = false;
      update();
    };

    root.addEventListener('scroll', update, { passive: true });
    root.addEventListener('scrollend', ended);

    return () => {
      root.removeEventListener('scroll', update);
      root.removeEventListener('scrollend', ended);
    };
  }, [update]);

  const go = (id: string) => {
    const root = scrollRef.current;
    const target = document.getElementById(id);

    clicked.current = id;
    setActive(id);

    if (!root || !target) return;

    const top = target.getBoundingClientRect().top - root.getBoundingClientRect().top + root.scrollTop - 24;
    const destination = Math.max(0, Math.min(top, root.scrollHeight - root.clientHeight));

    if (Math.abs(destination - root.scrollTop) < 1) return;

    scrolling.current = true;
    root.scrollTo({ top: destination, behavior: 'smooth' });
  };

  return { scrollRef, active, go };
};

const SECTION_IDS = SECTIONS.map(s => s.id);

/**
 * "04 · Configuración" in the Figma file. Secrets go straight to the main
 * process, which encrypts them with the Keychain; the form never shows them
 * back, only whether they are saved.
 */
export const SettingsPage = ({ settings, onSaved, onLibrary, onPublish, isPublishing, onBack, library }: Props) => {
  const methods = useForm<Required<SettingsInput>>({
    defaultValues: {
      cloudinaryUrl: '',
      sanityProjectId: settings.sanity.projectId,
      sanityDataset: settings.sanity.dataset,
      sanityToken: '',
      deployHookUrl: '',
    },
  });
  const [error, setError] = useState<string | null>(null);
  const [usage, setUsage] = useState<PlanUsage | null>(null);
  const cloudinary = useCheck(api.checkCloudinary);
  const sanity = useCheck(api.checkSanity);
  const { isSubmitting } = methods.formState;
  const { isDirty } = useChangedFields(methods);
  const { scrollRef, active, go } = useScrollSpy(SECTION_IDS);
  const cloudinarySaved = settings.cloudinary.saved;
  const checkCloudinary = cloudinary.check;

  // Fill "Verificación" and "Uso del plan" when the page opens (both only read Cloudinary).
  useEffect(() => {
    if (!cloudinarySaved) {
      setUsage(null);

      return;
    }

    void checkCloudinary();
    void api
      .getUsage()
      .then(setUsage)
      .catch(() => setUsage(null));
  }, [cloudinarySaved, checkCloudinary]);

  const save = methods.handleSubmit(async values => {
    setError(null);

    try {
      const saved = await api.saveSettings(values);

      onSaved(saved);
      methods.reset({ ...values, cloudinaryUrl: '', sanityToken: '', deployHookUrl: '' });

      if (values.cloudinaryUrl) {
        void cloudinary.check();
        void api
          .getUsage()
          .then(setUsage)
          .catch(() => setUsage(null));
      }

      if (values.sanityProjectId || values.sanityToken) void sanity.check();
    } catch (e) {
      setError((e as Error).message);
    }
  });

  const forget = async () => onSaved(await api.forgetCloudinary());

  return (
    <div className='flex min-w-0 flex-1'>
      <SettingsNav
        sections={SECTIONS}
        active={active}
        onSelect={go}
        onBack={settings.sanity.projectId ? onBack : undefined}
      />
      <FormProvider {...methods}>
        <form
          ref={scrollRef}
          onSubmit={save}
          className='flex min-w-0 flex-1 flex-col gap-4 overflow-y-auto px-8 pt-6 pb-8'
        >
          <div className='flex flex-wrap items-baseline gap-3'>
            <Typography
              variant='header1'
              noPadding
              className='font-title tracking-[-0.02em]'
              style={{ fontSize: '2rem' }}
            >
              Configuración
            </Typography>
            <Typography
              variant='header3'
              noPadding
              className='font-serif text-gold italic'
              style={{ fontSize: '1.75rem' }}
            >
              cuenta, marca y publicación
            </Typography>
          </div>
          {!settings.encryptionAvailable && (
            <p className='rounded-lg border border-coral/40 p-3 t-label text-coral'>
              Este computador no permite guardar secretos de forma segura: no se puede guardar la URL ni el token.
            </p>
          )}
          <CloudinaryCard
            key={settings.cloudinary.hint ?? 'none'}
            id='cloudinary'
            settings={settings}
            check={cloudinary}
            usage={usage}
            onForget={forget}
          />
          <div className='flex items-stretch gap-4'>
            <WatermarkCard
              id='marca-de-agua'
              settings={settings}
              library={library}
              onApplied={(saved, next) => {
                onSaved(saved);
                onLibrary(next);
              }}
            />
            <PublishingCard
              id='publicacion'
              settings={settings}
              onPublish={onPublish}
              isPublishing={isPublishing}
              onOpenSanity={() => go('contenido')}
            />
          </div>
          <SanityCard id='contenido' settings={settings} check={sanity} />
          <UpdatesCard id='actualizaciones' />
          {(isDirty || error) && (
            <div className='sticky bottom-0 flex items-center gap-3 rounded-[0.625rem] border border-border bg-raised px-4 py-3 shadow-[0_-8px_24px_var(--color-ink)]'>
              <span className='min-w-0 flex-1 t-caption text-ash'>
                {error ? <span className='text-coral'>{error}</span> : 'Hay cambios sin guardar.'}
              </span>
              <Button color='primary' type='button' variant='text' size='small' onClick={() => methods.reset()}>
                Descartar cambios
              </Button>
              <Button type='submit' color='primary' size='small' disabled={!isDirty} isLoading={isSubmitting}>
                Guardar configuración
              </Button>
            </div>
          )}
        </form>
      </FormProvider>
    </div>
  );
};
