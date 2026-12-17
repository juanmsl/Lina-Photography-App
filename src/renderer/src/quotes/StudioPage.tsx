import { Button, Input, InputPassword, Select } from 'polpo/components';
import { useEffect, useMemo, useState } from 'react';
import { LuChevronDown, LuFolder } from 'react-icons/lu';

import { STUDIO } from '../../../shared/proposal';
import {
  DEFAULT_PDF_OPTIONS,
  emptyEvent,
  formatQuoteNumber,
  fromTemplate,
  type QuoteView,
  type ServiceRates,
  type StudioSettings,
  type StudioView,
} from '../../../shared/quotes';
import { api } from '../api';
import { Dialog } from '../components/Dialog';

import { Breadcrumb, PageTitle } from './parts';
import { ProposalPreview } from './proposal/ProposalPreview';
import { setStudio } from './useStudio';
import { ToggleRow } from './wizard/PdfStep';

import type { ProposalQuote } from './proposal/ProposalDocument';

const THEMES = { light: 'Cuarto claro', dark: 'Cuarto oscuro' } as const;

type Draft = StudioSettings & { nextNumber: number };

const toDraft = (view: StudioView): Draft => ({
  name: view.name,
  email: view.email,
  whatsapp: view.whatsapp,
  instagram: view.instagram,
  theme: view.theme,
  folder: view.folder,
  whatsappMessage: view.whatsappMessage,
  nextNumber: view.nextNumber,
});

/** `~/Documents/Lina Nieto/Propuestas` → `Documents / Lina Nieto / Propuestas`, the part after the home folder. */
const shortFolder = (path: string) =>
  path
    .replace(/^\/Users\/[^/]+\/?/, '')
    .split('/')
    .filter(Boolean)
    .join(' / ') || path;

/** "Así se ve": the latest quote, or a Boda example while there is none. */
const sampleQuote = (quotes: Array<QuoteView>, services: Array<ServiceRates>, theme: StudioSettings['theme']) => {
  const latest = [...quotes].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];

  if (latest) return { ...latest, pdf: { ...latest.pdf, theme } };

  const boda = services.find(service => service.id === 'boda') ?? services[0] ?? null;
  const sample: ProposalQuote = {
    number: formatQuoteNumber(new Date().getFullYear(), 1),
    ...fromTemplate(
      boda,
      boda?.defaults ?? { contingencyPct: 5, marginPct: 30, depositPct: 50, roundingStep: 100_000, validityDays: 30 },
    ),
    client: {
      people: [
        { firstName: 'Ana', lastName: 'Gómez' },
        { firstName: 'Luis', lastName: 'Pardo' },
      ],
      email: '',
      whatsapp: '',
      source: '',
    },
    event: { ...emptyEvent(), place: 'Hacienda', coverageHours: 10 },
    sentAt: null,
    pdf: { ...DEFAULT_PDF_OPTIONS, theme },
  };

  return sample;
};

type Props = {
  quotes: Array<QuoteView>;
  services: Array<ServiceRates>;
  /** Unsaved changes, so leaving can ask first. */
  onDirty: (dirty: boolean) => void;
};

/**
 * Figma 12 · Datos del PDF: Lina's details in every PDF, the defaults of new quotes (theme, numbering, folder) and
 * the sending (the Resend key for emails, WhatsApp's message). The validity stays per service in Tarifas.
 */
export const StudioPage = ({ quotes, services, onDirty }: Props) => {
  const [view, setView] = useState<StudioView | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [key, setKey] = useState('');
  const [keyError, setKeyError] = useState<string | null>(null);
  const [disconnecting, setDisconnecting] = useState(false);

  const apply = (next: StudioView) => {
    setView(next);
    setDraft(toDraft(next));
    setStudio(next);
  };

  useEffect(() => {
    api.getStudio().then(apply, (failure: Error) => setError(failure.message));
  }, []);

  const dirty = Boolean(view && draft && JSON.stringify(toDraft(view)) !== JSON.stringify(draft));

  useEffect(() => onDirty(dirty), [dirty, onDirty]);

  const sample = useMemo(
    () => sampleQuote(quotes, services, draft?.theme ?? 'light'),
    [quotes, services, draft?.theme],
  );

  if (!view || !draft) {
    return (
      <main className='flex min-w-0 flex-1 items-center justify-center px-8'>
        {error && <p className='t-caption text-coral'>{error}</p>}
      </main>
    );
  }

  const set = (patch: Partial<Draft>) => setDraft({ ...draft, ...patch });

  const save = async () => {
    setSaving(true);
    setError(null);

    try {
      apply(await api.saveStudio(draft));
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const chooseFolder = async () => {
    try {
      const folder = await api.chooseStudioFolder();

      if (folder) set({ folder });
    } catch (failure) {
      setError((failure as Error).message);
    }
  };

  const connect = async () => {
    setKeyError(null);

    try {
      const next = await api.connectEmail(key);

      setView(next);
      setStudio(next);
      setConnecting(false);
      setKey('');
    } catch (failure) {
      setKeyError((failure as Error).message);
    }
  };

  const disconnect = async () => {
    try {
      const next = await api.disconnectEmail();

      setView(next);
      setStudio(next);
      setDisconnecting(false);
    } catch (failure) {
      setError((failure as Error).message);
    }
  };

  const numbers = Array.from({ length: Math.min(100, 1000 - view.minNumber) }, (_, i) => view.minNumber + i);
  const numberText = (n: number) => `${view.year}-### · sigue el ${String(n).padStart(3, '0')}`;
  const folderPath = draft.folder || view.folderPath;

  return (
    <>
      <main className='flex min-w-0 flex-1 flex-col gap-[1.125rem] overflow-y-auto px-8 pt-[1.625rem] pb-5'>
        <Breadcrumb items={['Negocio', 'Datos del PDF']} />
        <PageTitle title='Datos del PDF' voice='lo que ve tu cliente'>
          {dirty && (
            <Button
              color='primary'
              variant='text'
              size='small'
              onClick={() => setDraft(toDraft(view))}
              disabled={saving}
            >
              Descartar
            </Button>
          )}
          <Button color='accent' variant='solid' size='small' onClick={() => void save()} disabled={!dirty || saving}>
            {saving ? 'Guardando…' : 'Guardar cambios'}
          </Button>
        </PageTitle>
        {error && <p className='t-caption text-coral'>{error}</p>}
        <span className='eyebrow pt-2'>Tus datos</span>
        <div className='grid grid-cols-2 gap-x-4 gap-y-[1.125rem]'>
          <Input name='studio-name' label='Nombre en el PDF' value={draft.name} setValue={name => set({ name })} />
          <Input
            name='studio-email'
            label='Correo'
            type='email'
            value={draft.email}
            setValue={email => set({ email })}
            placeholder='tu@correo.com'
          />
          <Input
            name='studio-whatsapp'
            label='WhatsApp'
            value={draft.whatsapp}
            setValue={whatsapp => set({ whatsapp })}
            placeholder='+57 300 000 0000'
          />
          <Input
            name='studio-instagram'
            label='Instagram'
            value={draft.instagram}
            setValue={instagram => set({ instagram })}
            placeholder='@usuario'
          />
        </div>
        <span className='eyebrow pt-2'>El PDF</span>
        <div className='grid grid-cols-2 gap-x-4 gap-y-[1.125rem]'>
          <Select
            name='studio-theme'
            label='Tema por defecto'
            options={Object.values(THEMES)}
            value={THEMES[draft.theme]}
            setValue={value => set({ theme: value === THEMES.dark ? 'dark' : 'light' })}
          />
          <Select
            name='studio-number'
            label='Numeración'
            options={numbers.map(numberText)}
            value={numberText(draft.nextNumber)}
            setValue={value => {
              const next = numbers.find(n => numberText(n) === value);

              if (next) set({ nextNumber: next });
            }}
          />
          <div className='form-field col-span-2 flex flex-col'>
            <span className='field-label'>Carpeta de guardado</span>
            <button
              type='button'
              onClick={() => void chooseFolder()}
              title={folderPath}
              className='field-content flex items-center gap-2 text-left t-label text-foreground'
            >
              <LuFolder className='size-3.5 shrink-0 text-smoke' />
              <span className='min-w-0 flex-1 truncate'>{shortFolder(folderPath)}</span>
              <LuChevronDown className='size-3.5 shrink-0 text-smoke' />
            </button>
          </div>
        </div>
        <span className='eyebrow pt-2'>Envío</span>
        <div className='flex flex-col'>
          <div className='flex items-center gap-3 border-y border-border py-2.5'>
            <div className='flex min-w-0 flex-1 flex-col gap-0.5'>
              <span className='t-label font-medium text-foreground'>Enviar desde {STUDIO.fromAddress}</span>
              <span className='font-code t-small text-smoke'>
                {view.emailConnected
                  ? 'Los correos salen con tu dominio y te llega una copia.'
                  : 'Conecta tu cuenta de Resend para enviar la propuesta desde la app.'}
              </span>
            </div>
            {view.emailConnected ? (
              <button
                type='button'
                onClick={() => setDisconnecting(true)}
                title='Desconectar'
                className='flex items-center gap-1.5 rounded-full border border-border py-1 pr-[0.5625rem] pl-2 font-code text-[0.625rem] font-medium tracking-[0.08em] text-ash uppercase'
              >
                <span className='size-1.5 rounded-full bg-moss' />
                Conectado
              </button>
            ) : (
              <Button color='primary' variant='outlined' size='small' onClick={() => setConnecting(true)}>
                Conectar
              </Button>
            )}
          </div>
          <ToggleRow
            name='studio-whatsapp-message'
            label='Mensaje de WhatsApp'
            hint='Abre WhatsApp con el texto listo y el PDF para adjuntar.'
            value={draft.whatsappMessage}
            onChange={whatsappMessage => set({ whatsappMessage })}
          />
        </div>
      </main>
      <aside
        aria-label='Así se ve'
        className='flex w-85 shrink-0 flex-col gap-4 overflow-y-auto border-l border-border bg-background-paper px-5 pt-4 pb-5'
      >
        <span className='eyebrow'>Así se ve</span>
        <div className='flex h-[24.75rem] shrink-0 rounded-lg border border-border bg-background'>
          <ProposalPreview quote={sample} studio={draft} />
        </div>
        <p className='font-code t-small text-smoke'>
          El tema, tus datos y las condiciones por defecto se aplican a cada PDF nuevo.
        </p>
      </aside>
      <Dialog
        id='studio-connect'
        title='Conectar el correo'
        voice='con Resend'
        isOpen={connecting}
        onClose={() => setConnecting(false)}
        error={keyError}
        actions={
          <>
            <Button color='primary' variant='text' size='small' onClick={() => setConnecting(false)}>
              Cancelar
            </Button>
            <Button color='accent' variant='solid' size='small' disabled={!key.trim()} onClick={() => void connect()}>
              Conectar
            </Button>
          </>
        }
      >
        <div className='flex flex-col gap-3'>
          <p className='t-body text-ash'>
            Pega una API key de Resend con permiso para enviar desde linanieto.com. Se guarda cifrada en este Mac y no
            se vuelve a mostrar.
          </p>
          <InputPassword name='resend-key' label='API key' value={key} setValue={setKey} placeholder='re_…' />
        </div>
      </Dialog>
      <Dialog
        id='studio-disconnect'
        title='¿Desconectar el correo?'
        isOpen={disconnecting}
        onClose={() => setDisconnecting(false)}
        actions={
          <>
            <Button color='primary' variant='text' size='small' onClick={() => setDisconnecting(false)}>
              Cancelar
            </Button>
            <Button color='alert' variant='solid' size='small' onClick={() => void disconnect()}>
              Desconectar
            </Button>
          </>
        }
      >
        <p className='t-body text-ash'>
          Se borra la API key de este Mac. Puedes seguir descargando el PDF y enviándolo por WhatsApp.
        </p>
      </Dialog>
    </>
  );
};
