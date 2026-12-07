import { configure, photoPublicId, signedUrl, uploadedPhotoIds } from './cloudinary';
import { patch, query } from './sanity';

import type { Category, EditTarget, Library, Photo, Project } from '../shared/api';

/**
 * The library: categories, projects and photos from Sanity, plus whether each
 * photo is in Cloudinary and signed URLs to show it. Same documents as the site
 * (lina-nieto, scripts/sanity/content.mjs): category-<id>, photo-<key>,
 * project-<slug>.
 */
const LIBRARY_QUERY = `{
  "categories": *[_type == "category"] | order(order asc) {
    _id, key, "slug": slug.current, label, title, voice, intro, order
  },
  "projects": *[_type == "project"] | order(order asc) {
    _id, "slug": slug.current, order, "categoryId": category._ref, title, subtitle, summary,
    "coverKey": cover->key,
    "galleryKeys": gallery[].photos[]->key,
    "previewKeys": preview[].photos[]->key
  },
  "photos": *[_type == "photo"] | order(title asc) {
    _id, key, file, width, height, title, description, region, latitude, longitude, altitude,
    "watermark": coalesce(watermark, true),
    "provisional": coalesce(provisional, false)
  }
}`;

type RawProject = Omit<Project, 'photoKeys'> & {
  galleryKeys?: Array<unknown> | null;
  previewKeys?: Array<unknown> | null;
};

type RawPhoto = Omit<Photo, 'status' | 'thumbUrl' | 'previewUrl'>;

/** Drops the nulls GROQ returns for missing fields. */
const clean = <T extends object>(value: T): T =>
  Object.fromEntries(Object.entries(value).filter(([, v]) => v !== null)) as T;

/** Cover, gallery and preview photos, in that order and without repeats (the project page order first). */
const projectKeys = ({ coverKey, galleryKeys, previewKeys }: RawProject) => {
  const all = [coverKey, ...(galleryKeys ?? []).flat(2), ...(previewKeys ?? []).flat(2)];

  return all.filter((key, i): key is string => typeof key === 'string' && all.indexOf(key) === i);
};

export const loadLibrary = async (): Promise<Library> => {
  const warnings: Array<string> = [];
  const raw = await query<{ categories: Array<Category>; projects: Array<RawProject>; photos: Array<RawPhoto> }>(
    LIBRARY_QUERY,
  );

  let uploaded: Set<string> | null = null;

  try {
    if (await configure()) uploaded = await uploadedPhotoIds();
    else warnings.push('Cloudinary no está configurado: las fotos se muestran sin imagen.');
  } catch (error) {
    warnings.push(`No se pudo leer Cloudinary: ${(error as Error).message}`);
  }

  const photos: Array<Photo> = raw.photos.map(p => {
    const photo = clean(p);
    const inCloudinary = uploaded?.has(photoPublicId(photo.file)) ?? false;

    return {
      ...photo,
      status: inCloudinary ? 'uploaded' : 'missing',
      // A photo without watermark only exists as lina_page; the rest never get an unwatermarked URL.
      thumbUrl: inCloudinary ? signedUrl(photo.file, photo.watermark ? 'lina_small' : 'lina_page') : null,
      previewUrl: inCloudinary ? signedUrl(photo.file, photo.watermark ? 'lina_thumb' : 'lina_page') : null,
    };
  });

  return {
    categories: raw.categories.map(clean),
    projects: raw.projects.map(p => {
      const { galleryKeys: _g, previewKeys: _p, ...project } = clean(p);

      return { ...project, photoKeys: projectKeys(p) };
    }),
    photos,
    loadedAt: new Date().toISOString(),
    warnings,
  };
};

/** Saves one edit in Sanity and reads the library again. */
export const edit = async (target: EditTarget) => {
  if (target.type === 'project') {
    const { categoryId, ...fields } = target.patch;

    await patch(target.id, {
      ...fields,
      ...(categoryId ? { category: { _type: 'reference', _ref: categoryId } } : {}),
    });
  } else {
    await patch(target.id, target.patch);
  }

  return loadLibrary();
};
