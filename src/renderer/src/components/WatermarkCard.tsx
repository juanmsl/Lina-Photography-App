import { Button, ConfirmationModal, Slider, Typography } from 'polpo/components';
import { useEffect, useState } from 'react';
import { LuDroplet, LuRefreshCw } from 'react-icons/lu';

import { api } from '../api';

import type { Library, SettingsView, WatermarkSettings } from '../../../shared/api';

type Props = {
  settings: SettingsView;
  onApplied: (settings: SettingsView, library: Library) => void;
};

/** The preview is a detail of a delivered photo at half its size, so the mark is seen as it really is. */
const PREVIEW_SCALE = 0.5;

const sizeOf = (svg: string) => {
  const match = svg.match(/width="(\d+)" height="(\d+)"/);

  return match ? { width: Number(match[1]), height: Number(match[2]) } : { width: 0, height: 0 };
};

/**
 * Configuración → Marca de agua: the settings of the LN tile with a preview at
 * the scale of a 1600 px photo. Applying uploads the tile, updates the named
 * transformations and regenerates the versions of every photo.
 */
export const WatermarkCard = ({ settings, onApplied }: Props) => {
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
      const library = await api.regenerateAll();

      onApplied(saved, library);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const scale = PREVIEW_SCALE;
  const size = tile ? sizeOf(tile) : null;

  return (
    <section className='flex flex-col gap-5 rounded-xl border border-border bg-background-paper p-6'>
      <div className='flex items-start gap-3'>
        <span className='rounded-lg bg-raised p-2 text-gold'>
          <LuDroplet className='size-4' />
        </span>
        <div className='flex flex-1 flex-col gap-0.5'>
          <Typography variant='header4' noPadding className='font-semibold'>
            Marca de agua
          </Typography>
          <Typography variant='small' noPadding className='text-smoke'>
            El monograma LN en mosaico sobre las fotos “con marca”. Medidas en píxeles de la foto entregada.
          </Typography>
        </div>
      </div>
      <div className='grid grid-cols-[18.75rem_1fr] gap-6'>
        <div
          aria-label='Vista previa de la marca de agua, detalle de una foto al 50 %'
          className='relative aspect-[4/5] overflow-hidden rounded-lg bg-linear-to-br from-gold/70 via-charcoal to-ink'
        >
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
            detalle de una foto al 50 %
          </span>
        </div>
        <div className='flex flex-col gap-4'>
          <Slider
            name='width'
            label={`Ancho del monograma · ${values.width} px`}
            min={10}
            max={200}
            step={1}
            value={values.width}
            setValue={set('width')}
          />
          <Slider
            name='gap'
            label={`Espacio entre marcas · ${values.gap} px`}
            min={20}
            max={800}
            step={10}
            value={values.gap}
            setValue={set('gap')}
          />
          <Slider
            name='angle'
            label={`Ángulo · ${values.angle}°`}
            min={-90}
            max={90}
            step={5}
            value={values.angle}
            setValue={set('angle')}
          />
          <Slider
            name='opacity'
            label={`Opacidad · ${values.opacity} %`}
            min={1}
            max={100}
            step={1}
            value={values.opacity}
            setValue={set('opacity')}
          />
          {error && (
            <Typography variant='small' className='text-coral'>
              {error}
            </Typography>
          )}
          <div className='flex gap-2'>
            <Button
              type='button'
              color='primary'
              size='small'
              disabled={!changed || !settings.cloudinary.saved}
              onClick={() => setConfirming(true)}
            >
              <LuRefreshCw /> Aplicar y regenerar
            </Button>
            <Button
              type='button'
              color='primary'
              variant='text'
              size='small'
              disabled={!changed}
              onClick={() => setValues(settings.watermark)}
            >
              Descartar
            </Button>
          </div>
        </div>
      </div>
      <ConfirmationModal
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
    </section>
  );
};
