import { readFile } from 'node:fs/promises';

import exifr from 'exifr';

import type { Camera, Coordinate, ShotData } from '../shared/api';

type Raw = {
  ISO?: number | Array<number>;
  ExposureTime?: number;
  FNumber?: number;
  FocalLength?: number;
  GPSLatitude?: Array<number>;
  GPSLatitudeRef?: string;
  GPSLongitude?: Array<number>;
  GPSLongitudeRef?: string;
  GPSAltitude?: number;
  GPSAltitudeRef?: number | Uint8Array;
};

const TAGS = [
  'ISO',
  'ExposureTime',
  'FNumber',
  'FocalLength',
  'GPSLatitude',
  'GPSLatitudeRef',
  'GPSLongitude',
  'GPSLongitudeRef',
  'GPSAltitude',
  'GPSAltitudeRef',
];

const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0;

/** 0.004 → "1/250", 0.5 → "1/2", 1 → "1", 2.5 → "2.5" (seconds, as the site shows it). */
const exposureText = (seconds: number) =>
  seconds >= 1 ? String(Math.round(seconds * 10) / 10) : `1/${Math.round(1 / seconds)}`;

/**
 * [degrees, minutes, seconds] and its reference ("N", "S", "E", "W") → the
 * site's { degrees, minutes, hemisphere }, minutes rounded, hemisphere in
 * Spanish (N/S, E/O).
 */
const coordinate = (dms: Array<number> | undefined, ref: string | undefined, axis: 'lat' | 'lng') => {
  if (!dms?.length || dms.some(n => typeof n !== 'number' || !Number.isFinite(n))) return undefined;

  const decimal = Math.abs(dms[0] + (dms[1] ?? 0) / 60 + (dms[2] ?? 0) / 3600);
  let degrees = Math.floor(decimal);
  let minutes = Math.round((decimal - degrees) * 60);

  if (minutes === 60) {
    degrees += 1;
    minutes = 0;
  }

  const r = (ref ?? '').toUpperCase();
  const hemisphere = axis === 'lat' ? (r === 'S' ? 'S' : 'N') : r === 'W' ? 'O' : 'E';

  return { degrees, minutes, hemisphere } satisfies Coordinate;
};

/**
 * The shot data the site shows for a photo, read from the original file's EXIF
 * (before the web copy, which has none): ISO, exposure, aperture and focal
 * length, and the GPS position and altitude when the camera saved them.
 * Missing or unreadable values are left out; a file without EXIF gives {}.
 */
export const readShotData = async (path: string): Promise<ShotData> => {
  let raw: Raw | undefined;

  try {
    // exifr gets the bytes: bundled, it cannot load node:fs by itself.
    raw = (await exifr.parse(await readFile(path), { pick: TAGS, reviveValues: true, translateValues: false })) as
      Raw | undefined;
  } catch {
    return {};
  }

  if (!raw) return {};

  const iso = Array.isArray(raw.ISO) ? raw.ISO[0] : raw.ISO;
  const camera: Camera = {
    ...(finite(iso) && { iso: Math.round(iso) }),
    ...(finite(raw.ExposureTime) && { exposure: exposureText(raw.ExposureTime) }),
    ...(finite(raw.FNumber) && { aperture: Math.round(raw.FNumber * 10) / 10 }),
    ...(finite(raw.FocalLength) && { focalLength: Math.round(raw.FocalLength) }),
  };
  const latitude = coordinate(raw.GPSLatitude, raw.GPSLatitudeRef, 'lat');
  const longitude = coordinate(raw.GPSLongitude, raw.GPSLongitudeRef, 'lng');
  const belowSea = Number(raw.GPSAltitudeRef instanceof Uint8Array ? raw.GPSAltitudeRef[0] : raw.GPSAltitudeRef) === 1;
  const altitude =
    typeof raw.GPSAltitude === 'number' && Number.isFinite(raw.GPSAltitude)
      ? `${Math.round(raw.GPSAltitude) * (belowSea ? -1 : 1)}m`
      : undefined;

  return {
    ...(Object.keys(camera).length && { camera }),
    ...(latitude && longitude && { latitude, longitude }),
    ...(altitude && { altitude }),
  };
};
