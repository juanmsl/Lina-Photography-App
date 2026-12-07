import type { Library, Photo, PhotoStatus } from '../../shared/api';

export const STATUS_LABEL: Record<PhotoStatus, string> = {
  uploaded: 'En Cloudinary',
  missing: 'Sin subir',
};

/**
 * What the library is showing: the inbox, every photo, the ones in no project, the ones without a file in
 * Cloudinary, a category or a project.
 */
export type View =
  | { kind: 'inbox' }
  | { kind: 'all' }
  | { kind: 'unassigned' }
  | { kind: 'pending' }
  | { kind: 'category'; id: string }
  | { kind: 'project'; id: string };

/** Keys of the photos that appear in at least one project. */
export const assignedKeys = (library: Library) => new Set(library.projects.flatMap(p => p.photoKeys));

/** The photos of a view, in the order the site shows them for projects and categories. */
export const photosOf = (library: Library, view: View): Array<Photo> => {
  const byKey = new Map(library.photos.map(p => [p.key, p]));
  const fromKeys = (keys: Array<string>) =>
    [...new Set(keys)].map(k => byKey.get(k)).filter((p): p is Photo => Boolean(p));

  switch (view.kind) {
    case 'inbox':
      return [];
    case 'all':
      return library.photos;
    case 'unassigned': {
      const used = assignedKeys(library);

      return library.photos.filter(p => !used.has(p.key));
    }
    case 'pending':
      return library.photos.filter(p => p.status === 'missing');
    case 'category':
      return fromKeys(library.projects.filter(p => p.categoryId === view.id).flatMap(p => p.photoKeys));
    case 'project':
      return fromKeys(library.projects.find(p => p._id === view.id)?.photoKeys ?? []);
  }
};

/** Projects that use a photo. */
export const projectsWith = (library: Library, key: string) => library.projects.filter(p => p.photoKeys.includes(key));
