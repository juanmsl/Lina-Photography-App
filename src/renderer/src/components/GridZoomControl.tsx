import { Slider } from 'polpo/components';
import { type CSSProperties } from 'react';
import { LuImage } from 'react-icons/lu';

import { GRID_ZOOMS } from '../../../shared/api';
import { useGridZoom } from '../grid-zoom';

/**
 * Figma "Zoom de cuadrícula": a small images icon, a 96 px slider with three steps (pequeño, medio, grande) and a
 * large images icon. ⌘+ / ⌘− do the same (see App). Polpo's Slider draws the rail; its field box is hidden here.
 */
export const GridZoomControl = () => {
  const { zoom, setZoom } = useGridZoom();
  const index = GRID_ZOOMS.indexOf(zoom);
  // The gold part of the track ends under the knob's center (12 px knob on a 96 px track).
  const fill = `calc(6px + ${index / (GRID_ZOOMS.length - 1)} * (100% - 12px))`;

  return (
    <div className='flex items-center gap-2 text-smoke' title='Tamaño de las fotos (⌘+ / ⌘−)'>
      <LuImage className='size-3' aria-hidden />
      <div
        style={{ '--fill': fill } as CSSProperties}
        className='grid-zoom w-24 [&_.field-content]:border-0 [&_.field-content]:bg-transparent [&_.field-content]:p-0 [&_.polpo-input-slider]:grid-cols-1'
      >
        <Slider
          name='grid-zoom'
          onlySlider
          min={0}
          max={GRID_ZOOMS.length - 1}
          step={1}
          value={index}
          setValue={value => setZoom(GRID_ZOOMS[value] ?? 'medium')}
        />
      </div>
      <LuImage className='size-4' aria-hidden />
    </div>
  );
};
