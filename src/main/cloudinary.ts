import { v2 as cloudinary } from 'cloudinary';

import { parseCloudinaryUrl, readSecrets } from './settings';

import type { CheckResult } from '../shared/api';

/**
 * Cloudinary, with the same names the site uses (lina-nieto,
 * scripts/cloudinary/config.mjs): originals in lina/photos/<name> as
 * `authenticated` assets, the watermark tile in lina/watermark and the seven
 * named transformations lina_*.
 */
export const PHOTO_FOLDER = 'lina/photos';
export const WATERMARK_ID = 'lina/watermark';
export const TRANSFORMATIONS = [
  'lina_page',
  'lina_tiny',
  'lina_small',
  'lina_thumb',
  'lina_large',
  'lina_full',
  'lina_view',
] as const;

export type TransformationName = (typeof TRANSFORMATIONS)[number];

export const photoPublicId = (file: string) => `${PHOTO_FOLDER}/${file.replace(/\.[^.]+$/, '')}`;

/** Configures the SDK with the saved CLOUDINARY_URL, or returns false when there is none. */
export const configure = async () => {
  const { cloudinaryUrl } = await readSecrets();

  if (!cloudinaryUrl) return false;

  const { cloudName, apiKey, apiSecret } = parseCloudinaryUrl(cloudinaryUrl);

  cloudinary.config({ cloud_name: cloudName, api_key: apiKey, api_secret: apiSecret, secure: true });

  return true;
};

/** Signed delivery URL of a photo in one named transformation. Only valid after `configure`. */
export const signedUrl = (file: string, transformation: TransformationName) =>
  cloudinary.url(photoPublicId(file), {
    type: 'authenticated',
    sign_url: true,
    secure: true,
    transformation: [{ transformation }],
  });

/** Public IDs of every original in lina/photos (authenticated images). */
export const uploadedPhotoIds = async () => {
  const ids = new Set<string>();
  let cursor: string | undefined;

  do {
    const page = await cloudinary.api.resources({
      type: 'authenticated',
      resource_type: 'image',
      prefix: `${PHOTO_FOLDER}/`,
      max_results: 500,
      ...(cursor ? { next_cursor: cursor } : {}),
    });

    for (const resource of page.resources) ids.add(resource.public_id);

    cursor = page.next_cursor;
  } while (cursor);

  return ids;
};

const errorText = (error: unknown) => {
  const e = error as { error?: { message?: string; http_code?: number }; message?: string };

  return e?.error?.message ?? e?.message ?? String(error);
};

/** The checks shown in Configuración → Cuenta de Cloudinary. */
export const checkCloudinary = async (): Promise<CheckResult> => {
  if (!(await configure())) {
    return { ok: false, checks: [{ label: 'CLOUDINARY_URL', ok: false, detail: 'No hay una URL guardada' }] };
  }

  const checks: CheckResult['checks'] = [];
  const started = Date.now();

  try {
    await cloudinary.api.ping();
    checks.push({ label: 'Admin API', ok: true, detail: `${Date.now() - started} ms` });
  } catch (error) {
    checks.push({ label: 'Admin API', ok: false, detail: errorText(error) });

    return { ok: false, checks };
  }

  const [named, watermark, photos, usage] = await Promise.allSettled([
    cloudinary.api.transformations({ named: true, max_results: 500 }),
    cloudinary.api.resource(WATERMARK_ID, { type: 'upload' }),
    uploadedPhotoIds(),
    cloudinary.api.usage(),
  ]);

  if (named.status === 'fulfilled') {
    const names = new Set(named.value.transformations.map((t: { name: string }) => t.name.replace(/^t_/, '')));
    const missing = TRANSFORMATIONS.filter(name => !names.has(name));

    checks.push({
      label: 'Transformaciones con nombre',
      ok: missing.length === 0,
      detail: missing.length
        ? `faltan ${missing.join(', ')}`
        : `${TRANSFORMATIONS.length} de ${TRANSFORMATIONS.length}`,
    });
  } else {
    checks.push({ label: 'Transformaciones con nombre', ok: false, detail: errorText(named.reason) });
  }

  checks.push({
    label: 'Marca de agua',
    ok: watermark.status === 'fulfilled',
    detail: watermark.status === 'fulfilled' ? WATERMARK_ID : 'no está subida (pnpm cloudinary:setup en lina-nieto)',
  });

  checks.push({
    label: 'Fotos subidas',
    ok: photos.status === 'fulfilled',
    detail: photos.status === 'fulfilled' ? `${photos.value.size} en ${PHOTO_FOLDER}` : errorText(photos.reason),
  });

  if (usage.status === 'fulfilled') {
    const credits = usage.value.credits as { usage?: number; limit?: number } | undefined;

    checks.push({
      label: 'Uso del plan',
      ok: true,
      detail: credits?.limit ? `${credits.usage?.toFixed(1)} de ${credits.limit} créditos` : 'sin datos de créditos',
    });
  }

  return { ok: checks.every(c => c.ok), checks };
};
