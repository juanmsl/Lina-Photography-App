import { Badge, Button, Input, InputPassword, Typography } from 'polpo/components';
import { useState, type ReactNode } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import {
  LuCircleAlert,
  LuCheck,
  LuDatabase,
  LuExternalLink,
  LuGlobe,
  LuKey,
  LuLock,
  LuRefreshCw,
} from 'react-icons/lu';

import { api } from '../api';
import { WatermarkCard } from '../components/WatermarkCard';
import { useChangedFields } from '../use-changed-fields';

import type { CheckResult, Library, SettingsInput, SettingsView } from '../../../shared/api';
import type { IconType } from 'react-icons';

type Props = {
  settings: SettingsView;
  onSaved: (settings: SettingsView) => void;
  onLibrary: (library: Library) => void;
  onPublish: () => void;
  isPublishing: boolean;
};

const Card = ({
  icon: Icon,
  title,
  subtitle,
  status,
  children,
}: {
  icon: IconType;
  title: string;
  subtitle: string;
  status?: ReactNode;
  children: ReactNode;
}) => (
  <section className='flex flex-col gap-5 rounded-xl border border-border bg-background-paper p-6'>
    <div className='flex items-start gap-3'>
      <span className='rounded-lg bg-raised p-2 text-gold'>
        <Icon className='size-4' />
      </span>
      <div className='flex flex-1 flex-col gap-0.5'>
        <Typography variant='header4' noPadding className='font-semibold'>
          {title}
        </Typography>
        <Typography variant='small' noPadding className='text-smoke'>
          {subtitle}
        </Typography>
      </div>
      {status}
    </div>
    {children}
  </section>
);

/** The result of "Probar conexión": one line per check. */
const Checks = ({ result }: { result: CheckResult | null }) =>
  result && (
    <ul className='flex flex-col gap-2.5 rounded-lg border border-border bg-background p-4'>
      <li className='eyebrow'>Verificación</li>
      {result.checks.map(check => (
        <li key={check.label} className='flex items-center gap-2'>
          {check.ok ? <LuCheck className='size-3.5 text-moss' /> : <LuCircleAlert className='size-3.5 text-coral' />}
          <span className='flex-1 t-label text-ash'>{check.label}</span>
          <span className='max-w-[60%] truncate text-right font-code t-small text-foreground' title={check.detail}>
            {check.detail}
          </span>
        </li>
      ))}
    </ul>
  );

const useCheck = (run: () => Promise<CheckResult>) => {
  const [result, setResult] = useState<CheckResult | null>(null);
  const [running, setRunning] = useState(false);

  const check = async () => {
    setRunning(true);

    try {
      setResult(await run());
    } catch (e) {
      setResult({ ok: false, checks: [{ label: 'Error', ok: false, detail: (e as Error).message }] });
    } finally {
      setRunning(false);
    }
  };

  return { result, running, check };
};

const Connected = ({ ok, children }: { ok: boolean; children: ReactNode }) => (
  <Badge size='small' radius='full' color={ok ? 'active' : 'default'} className='font-code'>
    {children}
  </Badge>
);

/**
 * "04 · Configuración" in the Figma file. Secrets go straight to the main
 * process, which encrypts them with the Keychain; the form never shows them
 * back, only whether they are saved.
 */
export const SettingsPage = ({ settings, onSaved, onLibrary, onPublish, isPublishing }: Props) => {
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
  const cloudinary = useCheck(api.checkCloudinary);
  const sanity = useCheck(api.checkSanity);
  const { isSubmitting } = methods.formState;
  const { isDirty } = useChangedFields(methods);

  const save = methods.handleSubmit(async values => {
    setError(null);

    try {
      const saved = await api.saveSettings(values);

      onSaved(saved);
      methods.reset({ ...values, cloudinaryUrl: '', sanityToken: '', deployHookUrl: '' });

      if (values.cloudinaryUrl) void cloudinary.check();

      if (values.sanityProjectId || values.sanityToken) void sanity.check();
    } catch (e) {
      setError((e as Error).message);
    }
  });

  const forget = async () => onSaved(await api.forgetCloudinary());

  return (
    <main className='flex min-w-0 flex-1 flex-col gap-5 overflow-y-auto px-8 pt-6 pb-10'>
      <div className='flex items-baseline gap-3'>
        <Typography variant='header1' noPadding className='font-title'>
          Configuración
        </Typography>
        <Typography variant='header3' noPadding className='font-serif text-[1.75rem] text-gold italic'>
          cuentas y contenido
        </Typography>
      </div>
      {!settings.encryptionAvailable && (
        <Typography variant='label' className='rounded-lg border border-coral/40 p-3 text-coral'>
          Este computador no permite guardar secretos de forma segura: no se puede guardar la URL ni el token.
        </Typography>
      )}
      <FormProvider {...methods}>
        <form onSubmit={save} className='flex max-w-5xl flex-col gap-5'>
          <Card
            icon={LuKey}
            title='Cuenta de Cloudinary'
            subtitle='Revelado usa la Admin API para subir las fotos, generar y firmar sus versiones.'
            status={
              <Connected ok={settings.cloudinary.saved}>
                {settings.cloudinary.saved ? 'Guardada' : 'Sin configurar'}
              </Connected>
            }
          >
            <div className='grid grid-cols-[1fr_24rem] gap-6'>
              <div className='flex flex-col gap-3'>
                <InputPassword.Controller
                  name='cloudinaryUrl'
                  label='CLOUDINARY_URL'
                  placeholder={
                    settings.cloudinary.saved
                      ? 'Guardada. Pega otra para reemplazarla.'
                      : 'cloudinary://<api_key>:<api_secret>@<cloud_name>'
                  }
                />
                {settings.cloudinary.hint && (
                  <Typography variant='small' noPadding className='flex items-center gap-1.5 font-code text-ash'>
                    <LuLock className='size-3 text-moss' /> {settings.cloudinary.hint} · cifrada con el Llavero de macOS
                  </Typography>
                )}
                <Typography variant='small' noPadding className='text-smoke'>
                  Cópiala en Cloudinary → Settings → API Keys (“API environment variable”). Mejor aún: crea una clave
                  solo para Revelado, así puedes revocarla sin afectar los sitios.
                </Typography>
                <div className='flex gap-2'>
                  <Button
                    color='primary'
                    type='button'
                    variant='outlined'
                    size='small'
                    onClick={cloudinary.check}
                    isLoading={cloudinary.running}
                    disabled={!settings.cloudinary.saved}
                  >
                    <LuRefreshCw /> Probar conexión
                  </Button>
                  {settings.cloudinary.saved && (
                    <Button type='button' variant='text' color='alert' size='small' onClick={forget}>
                      Olvidar URL
                    </Button>
                  )}
                </div>
              </div>
              <Checks result={cloudinary.result} />
            </div>
          </Card>
          <Card
            icon={LuDatabase}
            title='Contenido del sitio (Sanity)'
            subtitle='Categorías, proyectos y datos de las fotos. linanieto.com los lee al compilar.'
            status={
              <Connected ok={Boolean(settings.sanity.projectId && settings.sanity.tokenSaved)}>
                {settings.sanity.projectId
                  ? settings.sanity.tokenSaved
                    ? 'Conectado'
                    : 'Solo lectura'
                  : 'Sin configurar'}
              </Connected>
            }
          >
            <div className='grid grid-cols-[1fr_24rem] gap-6'>
              <div className='flex flex-col gap-3'>
                <div className='grid grid-cols-[1fr_12rem] gap-3'>
                  <Input.Controller name='sanityProjectId' label='ID del proyecto' placeholder='abc123de' />
                  <Input.Controller name='sanityDataset' label='Dataset' placeholder='production' />
                </div>
                <InputPassword.Controller
                  name='sanityToken'
                  label='Token con permiso de Editor'
                  placeholder={settings.sanity.tokenSaved ? 'Guardado. Pega otro para reemplazarlo.' : 'sk…'}
                />
                <Typography variant='small' noPadding className='text-smoke'>
                  El mismo valor de SANITY_PROJECT_ID que usa lina-nieto. El token se crea en sanity.io/manage → API →
                  Tokens y se guarda cifrado; sin él la app solo puede leer.
                </Typography>
                <div className='flex gap-2'>
                  <Button
                    color='primary'
                    type='button'
                    variant='outlined'
                    size='small'
                    onClick={sanity.check}
                    isLoading={sanity.running}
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
              <Checks result={sanity.result} />
            </div>
          </Card>
          <Card
            icon={LuGlobe}
            title='Publicación'
            subtitle='Lo que pasa al tocar “Publicar”: la app firma las direcciones de las fotos en Sanity y Vercel vuelve a construir el sitio.'
            status={
              <Connected ok={settings.publishing.deployHookSaved}>
                {settings.publishing.deployHookSaved ? 'Deploy Hook guardado' : 'Sin Deploy Hook'}
              </Connected>
            }
          >
            <div className='grid grid-cols-[1fr_24rem] gap-6'>
              <div className='flex flex-col gap-3'>
                <InputPassword.Controller
                  name='deployHookUrl'
                  label='Deploy Hook de Vercel (rama main)'
                  placeholder={
                    settings.publishing.deployHookSaved
                      ? 'Guardado. Pega otro para reemplazarlo.'
                      : 'https://api.vercel.com/v1/integrations/deploy/…'
                  }
                />
                <Typography variant='small' noPadding className='text-smoke'>
                  Créalo en Vercel → lina-photography-portfolio → Settings → Git → Deploy Hooks. Quien tenga esa URL
                  puede publicar el sitio, por eso se guarda cifrada. Sin él, “Publicar” solo firma las direcciones.
                </Typography>
              </div>
              <div className='flex flex-col gap-3 rounded-lg border border-border bg-background p-4'>
                <span className='eyebrow'>Última publicación</span>
                <Typography variant='label' noPadding className='font-code'>
                  {settings.publishing.lastPublishedAt
                    ? new Date(settings.publishing.lastPublishedAt).toLocaleString('es-CO', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })
                    : 'Nunca'}
                </Typography>
                <Button
                  type='button'
                  color='accent'
                  size='small'
                  onClick={onPublish}
                  isLoading={isPublishing}
                  disabled={!settings.cloudinary.saved || !settings.sanity.tokenSaved}
                >
                  <LuGlobe /> Publicar ahora
                </Button>
              </div>
            </div>
          </Card>
          {error && (
            <Typography variant='label' className='text-alert-500'>
              {error}
            </Typography>
          )}
          <div className='flex gap-2'>
            <Button type='submit' color='primary' disabled={!isDirty} isLoading={isSubmitting}>
              Guardar configuración
            </Button>
            <Button color='primary' type='button' variant='text' disabled={!isDirty} onClick={() => methods.reset()}>
              Descartar cambios
            </Button>
          </div>
        </form>
      </FormProvider>
      <div className='max-w-5xl'>
        <WatermarkCard
          settings={settings}
          onApplied={(saved, library) => {
            onSaved(saved);
            onLibrary(library);
          }}
        />
      </div>
    </main>
  );
};
