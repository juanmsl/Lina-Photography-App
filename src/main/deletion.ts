import { configure, deletePhotoFiles, errorText } from './cloudinary';
import { loadLibrary } from './library';
import { mutate, query } from './sanity';

import type { DeleteResult, Progress } from '../shared/api';

export type Row = { _key: string; refs?: Array<string> | null };

export type Referrer = {
  _id: string;
  _type: string;
  _rev: string;
  title?: string;
  cover?: string | null;
  blueToColor?: string | null;
  gallery?: Array<Row> | null;
  preview?: Array<Row> | null;
};

/** The fields of a project that can point to a photo. */
export const PROJECT_REFS = `_id, _type, _rev, title,
  "cover": cover._ref,
  "blueToColor": blueToColor._ref,
  "gallery": gallery[]{ _key, "refs": photos[]._ref },
  "preview": preview[]{ _key, "refs": photos[]._ref }`;

const REFERRERS = `*[references($id)]{ ${PROJECT_REFS} }`;

/** Every photo a project shows (cover, gallery, preview, blue to color). */
export const photosOf = (p: Referrer) =>
  new Set(
    [p.cover, p.blueToColor, ...[...(p.gallery ?? []), ...(p.preview ?? [])].flatMap(r => r.refs ?? [])].filter(
      (id): id is string => Boolean(id),
    ),
  );

/**
 * The patch that takes a photo out of a project: out of its gallery and
 * preview rows (a row left empty goes away), out of the blue-to-color block,
 * and, when it is the cover, the new cover in its place.
 */
export const patchWithout = (project: Referrer, photoId: string, newCover: string | undefined) => {
  const unset: Array<string> = [];

  for (const field of ['gallery', 'preview'] as const) {
    for (const row of project[field] ?? []) {
      const refs = row.refs ?? [];

      if (!refs.includes(photoId)) continue;

      unset.push(
        refs.every(ref => ref === photoId)
          ? `${field}[_key=="${row._key}"]`
          : `${field}[_key=="${row._key}"].photos[_ref=="${photoId}"]`,
      );
    }
  }

  if (project.blueToColor === photoId) unset.push('blueToColor');

  let set: Record<string, unknown> | undefined;

  if (project.cover === photoId) {
    if (!newCover || newCover === photoId || !photosOf(project).has(newCover)) {
      throw new Error(`Elige una nueva portada para ${project.title ?? project._id} entre sus otras fotos.`);
    }

    set = { cover: { _type: 'reference', _ref: newCover } };
  }

  return {
    patch: {
      id: project._id,
      // If someone changed the project meanwhile, nothing is saved and the user tries again.
      ifRevisionID: project._rev,
      ...(set ? { set } : {}),
      ...(unset.length ? { unset } : {}),
    },
  };
};

/**
 * Deletes a photo, in this order:
 *
 * 1. Sanity, in one transaction: the photo leaves every project that uses it
 *    (and a project whose cover it is gets `newCovers[projectId]`), and its
 *    document photo-<key> is deleted. Sanity applies all of it or nothing, so
 *    a failure never leaves a project pointing to a photo that is gone.
 * 2. Cloudinary: the original and its versions (purged from the CDN). If this
 *    fails the photo is already out of the site; the error says what is left.
 */
export const deletePhoto = async (
  photoId: string,
  newCovers: Record<string, string>,
  send: (p: Progress) => void,
): Promise<DeleteResult> => {
  const progress = (stage: Progress['stage'], message: string) => send({ task: 'delete', id: photoId, stage, message });
  const photo = await query<{ file: string } | null>('*[_id == $id][0]{ file }', { id: photoId });

  if (!photo) throw new Error('La foto ya no existe en Sanity.');

  progress('running', `Quitando ${photo.file} de sus proyectos`);

  const referrers = await query<Array<Referrer>>(REFERRERS, { id: photoId });
  const others = referrers.filter(r => r._type !== 'project');

  if (others.length) {
    const message = `Otros documentos usan esta foto (${others.map(o => o._id).join(', ')}): no se eliminó.`;

    progress('error', message);
    throw new Error(message);
  }

  try {
    await mutate([
      ...referrers.map(project => patchWithout(project, photoId, newCovers[project._id])),
      { delete: { id: photoId } },
    ]);
  } catch (error) {
    const message = (error as Error).message;

    progress('error', message);
    throw new Error(message);
  }

  let cloudinaryError: string | null = null;

  try {
    if (await configure()) {
      progress('running', `Borrando ${photo.file} de Cloudinary`);
      await deletePhotoFiles(photo.file);
    } else {
      cloudinaryError = 'Cloudinary no está configurado: el original y sus versiones siguen allí.';
    }
  } catch (error) {
    cloudinaryError = errorText(error);
  }

  if (cloudinaryError) progress('error', `Eliminada de Sanity, pero no de Cloudinary: ${cloudinaryError}`);
  else progress('done', `${photo.file} eliminada`);

  return { library: await loadLibrary(), cloudinaryError };
};
