import { LuCamera } from 'react-icons/lu';

import type { Coordinate, ShotData } from '../../../shared/api';

const place = (c: Coordinate) => `${c.degrees}° ${String(c.minutes).padStart(2, '0')}′ ${c.hemisphere}`;

/** The facts of a shot that the site shows next to the photo, from its EXIF. */
export const shotFacts = ({ camera, latitude, longitude, altitude }: ShotData): Array<[string, string]> =>
  [
    ['ISO', camera?.iso !== undefined ? String(camera.iso) : null],
    ['Exposición', camera?.exposure ? `${camera.exposure} s` : null],
    ['Apertura', camera?.aperture !== undefined ? `f/${String(camera.aperture).replace('.', ',')}` : null],
    ['Distancia focal', camera?.focalLength !== undefined ? `${camera.focalLength} mm` : null],
    ['Posición', latitude && longitude ? `${place(latitude)} · ${place(longitude)}` : null],
    ['Altitud', altitude ?? null],
  ].filter((fact): fact is [string, string] => fact[1] !== null);

/** "Datos de toma": what the camera saved about the shot, or a note when it saved nothing. */
export const ShotFacts = ({ shot, empty }: { shot: ShotData; empty: string }) => {
  const facts = shotFacts(shot);

  return (
    <section className='flex flex-col gap-3'>
      <span className='eyebrow'>Datos de toma</span>
      {facts.length ? (
        <div className='flex flex-col gap-2'>
          {facts.map(([label, value]) => (
            <div key={label} className='flex items-baseline justify-between gap-3'>
              <span className='t-label text-ash'>{label}</span>
              <span className='truncate font-code t-small text-foreground'>{value}</span>
            </div>
          ))}
        </div>
      ) : (
        <span className='flex items-center gap-1.5 t-small text-smoke'>
          <LuCamera className='size-3' /> {empty}
        </span>
      )}
    </section>
  );
};
