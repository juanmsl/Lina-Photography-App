import { Button, ConfirmationModal, Slider } from 'polpo/components';
import { useEffect, useState } from 'react';
import { LuDroplet, LuRefreshCw } from 'react-icons/lu';

import { api } from '../api';
import { useScrim } from '../theme';

import { ReadOnlyField, SettingsCard } from './settings/SettingsCard';

import type { Library, SettingsView, WatermarkSettings } from '../../../shared/api';

type Props = {
  /** Anchor the settings menu scrolls to. */
  id?: string;
  settings: SettingsView;
  /** To count the photos with and without the mark; optional. */
  library?: Library | null;
  onApplied: (settings: SettingsView, library: Library) => void;
};

/** The preview is a detail of a delivered photo at half its size, so the mark is seen as it really is. */
const PREVIEW_SCALE = 0.5;

const sizeOf = (svg: string) => {
  const match = svg.match(/width="(\d+)" height="(\d+)"/);

  return match ? { width: Number(match[1]), height: Number(match[2]) } : { width: 0, height: 0 };
};

/** Negative numbers with a real minus sign, as in the Figma file ("−30°"). */
const signed = (value: number) => (value < 0 ? `−${Math.abs(value)}` : `${value}`);

type SliderRowProps = {
  name: keyof WatermarkSettings;
  label: string;
  value: number;
  display: string;
  min: number;
  max: number;
  step: number;
  setValue: (value: number) => void;
};

/**
 * A slider as in the Figma file: label and value (Geist Mono) on one line, the
 * rail below. Polpo's Slider draws the rail; its field box and number column
 * are hidden here. The whole row is the input's label.
 */
const SliderRow = ({ name, label, value, display, min, max, step, setValue }: SliderRowProps) => (
  <label className='flex flex-col gap-1.5'>
    <span className='flex items-center gap-1.5'>
      <span className='min-w-0 flex-1 t-caption text-ash'>{label}</span>
      <span className='font-code t-small text-foreground'>{display}</span>
    </span>
    <div className='[&_.field-content]:border-0 [&_.field-content]:bg-transparent [&_.field-content]:p-0 [&_.polpo-input-slider]:grid-cols-1'>
      <Slider name={name} onlySlider min={min} max={max} step={step} value={value} setValue={setValue} />
    </div>
  </label>
);

/**
 * Configuración → Marca de agua: the settings of the LN tile with a preview at
 * the scale of a 1600 px photo. Applying uploads the tile, updates the named
 * transformations and regenerates the versions of every photo, after a
 * confirmation.
 */
export const WatermarkCard = ({ id = 'marca-de-agua', settings, library, onApplied }: Props) => {
  const scrim = useScrim();
  const [values, setValues] = useState<WatermarkSettings>(settings.watermark);
  const [tile, setTile] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const changed = (Object.keys(values) as Array<keyof WatermarkSettings>).some(
    k => values[k] !== settings.watermark[k],
  );

  useEffect(() => {
    let current = true;

    void api.watermarkTile(values).then(svg => current && setTile(svg));

    return () => {
      current = false;
    };
  }, [values]);

  const set = (key: keyof WatermarkSettings) => (value: number) => setValues(v => ({ ...v, [key]: value }));

  const apply = async () => {
    setError(null);

    try {
      const saved = await api.applyWatermark(values);
      const next = await api.regenerateAll();

      onApplied(saved, next);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const scale = PREVIEW_SCALE;
  const size = tile ? sizeOf(tile) : null;
  const marked = library?.photos.filter(p => p.watermark).length ?? 0;
  const unmarked = library ? library.photos.length - marked : 0;

  return (
    <SettingsCard
      id={id}
      icon={LuDroplet}
      title='Marca de agua'
      subtitle='Se aplica a las fotos “con marca”. Cámbiala aquí y regenera.'
      className='min-w-0 flex-1'
    >
      <div className='flex items-start gap-[1.125rem]'>
        <div
          aria-label='Vista previa de la marca de agua, detalle de una foto al 50 %'
          className='relative h-[13.125rem] w-[10.625rem] shrink-0 overflow-hidden rounded-lg bg-photo-ink'
        >
          <div className='absolute inset-0 bg-linear-160 from-photo-gold/80 to-photo-gold/15 to-77%' />
          {tile && size && (
            <div
              className='absolute inset-0'
              style={{
                backgroundImage: `url("data:image/svg+xml;utf8,${encodeURIComponent(tile)}")`,
                backgroundSize: `${size.width * scale}px ${size.height * scale}px`,
                opacity: values.opacity / 100,
              }}
            />
          )}
          <span className='absolute bottom-2 left-2 rounded-full bg-ink/80 px-2 py-0.5 font-code text-[0.625rem] text-ash'>
            detalle al 50 %
          </span>
        </div>
        <div className='flex min-w-0 flex-1 flex-col gap-3'>
          <ReadOnlyField label='Marca' value='Monograma LN · blanco' />
          <SliderRow
            name='opacity'
            label='Opacidad'
            display={`${values.opacity} %`}
            min={1}
            max={100}
            step={1}
            value={values.opacity}
            setValue={set('opacity')}
          />
          <SliderRow
            name='angle'
            label='Ángulo del mosaico'
            display={`${signed(values.angle)}°`}
            min={-90}
            max={90}
            step={5}
            value={values.angle}
            setValue={set('angle')}
          />
          <SliderRow
            name='width'
            label='Ancho del monograma'
            display={`${values.width} px`}
            min={10}
            max={200}
            step={1}
            value={values.width}
            setValue={set('width')}
          />
          <SliderRow
            name='gap'
            label='Espacio entre marcas'
            display={`${values.gap} px`}
            min={20}
            max={800}
            step={10}
            value={values.gap}
            setValue={set('gap')}
          />
        </div>
      </div>
      {error && <p className='t-small text-coral'>{error}</p>}
      <div className='flex-1' />
      <div className='flex items-center gap-2'>
        <span className='min-w-0 flex-1 font-code t-small text-smoke'>
          {library
            ? `${marked} ${marked === 1 ? 'foto' : 'fotos'} con marca · ${unmarked} sin marca`
            : 'Medidas en píxeles de la foto entregada'}
        </span>
        {changed && (
          <Button
            type='button'
            color='primary'
            variant='text'
            size='small'
            onClick={() => setValues(settings.watermark)}
          >
            Descartar
          </Button>
        )}
        <Button
          type='button'
          color='primary'
          variant='outlined'
          size='small'
          disabled={!changed || !settings.cloudinary.saved}
          onClick={() => setConfirming(true)}
        >
          <LuRefreshCw /> Guardar y regenerar
        </Button>
      </div>
      <ConfirmationModal
        {...scrim}
        isOpen={confirming}
        onClose={() => setConfirming(false)}
        title='¿Aplicar la nueva marca de agua?'
        acceptText='Aplicar y regenerar'
        rejectText='Cancelar'
        onAccept={apply}
      >
        Se sube la marca nueva, se actualizan las transformaciones y se regeneran las versiones de todas las fotos en
        Cloudinary. Gasta créditos del plan y el sitio la muestra en la siguiente publicación.
      </ConfirmationModal>
    </SettingsCard>
  );
};
