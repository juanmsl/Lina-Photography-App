/**
 * What the window and the main process exchange. The window never sees a
 * secret: it only learns whether one is saved and gets finished results
 * (signed thumbnail URLs, check results, content).
 */

/** Settings shown in Configuración. Secrets appear only as "saved or not" plus a masked hint. */
export type SettingsView = {
  cloudinary: {
    /** Whether a CLOUDINARY_URL is saved in the Keychain. */
    saved: boolean;
    /** Cloud name and the last digits of the API key, never the secret. */
    hint: string | null;
  };
  sanity: {
    projectId: string;
    dataset: string;
    /** Whether a Sanity token with Editor rights is saved in the Keychain. */
    tokenSaved: boolean;
  };
  /** Whether secrets can be stored safely on this computer (macOS Keychain through Electron's safeStorage). */
  encryptionAvailable: boolean;
};

/** What Configuración sends to save. Empty secret fields keep the saved value. */
export type SettingsInput = {
  cloudinaryUrl?: string;
  sanityProjectId?: string;
  sanityDataset?: string;
  sanityToken?: string;
};

export type Check = { label: string; ok: boolean; detail: string };

export type CheckResult = { ok: boolean; checks: Array<Check> };

/** Degrees and minutes with their hemisphere (N/S, O/E), as stored in Sanity. */
export type Coordinate = { degrees: number; minutes: number; hemisphere: string };

export type PhotoStatus = 'uploaded' | 'missing';

export type Photo = {
  /** Sanity document ID (photo-<key>). */
  _id: string;
  key: string;
  file: string;
  width: number;
  height: number;
  title: string;
  description: string;
  region?: string;
  latitude?: Coordinate;
  longitude?: Coordinate;
  altitude?: string;
  watermark: boolean;
  provisional: boolean;
  /** Whether the original is in Cloudinary (lina/photos/<name>). */
  status: PhotoStatus;
  /** Signed URLs for the grid and the inspector, or null when the photo is not in Cloudinary. */
  thumbUrl: string | null;
  previewUrl: string | null;
};

export type Category = {
  _id: string;
  key: string;
  slug: string;
  label: string;
  title: string;
  voice: string;
  intro?: string;
  order: number;
};

export type Project = {
  _id: string;
  slug: string;
  order: number;
  /** Category document ID. */
  categoryId: string;
  title: string;
  subtitle: string;
  summary: string;
  /** Photo keys: the cover first, then the gallery rows, without repeats (the order of the project page). */
  photoKeys: Array<string>;
  coverKey: string | null;
};

export type Library = {
  categories: Array<Category>;
  projects: Array<Project>;
  photos: Array<Photo>;
  /** When the library was read, and any part that could not be read (e.g. Cloudinary not configured). */
  loadedAt: string;
  warnings: Array<string>;
};

/** Fields the window can change on each kind of document. */
export type PhotoPatch = Partial<
  Pick<Photo, 'title' | 'description' | 'region' | 'altitude' | 'watermark' | 'provisional'>
>;
export type ProjectPatch = Partial<Pick<Project, 'title' | 'subtitle' | 'summary' | 'categoryId'>>;
export type CategoryPatch = Partial<Pick<Category, 'label' | 'title' | 'voice' | 'intro'>>;

export type EditTarget =
  | { type: 'photo'; id: string; patch: PhotoPatch }
  | { type: 'project'; id: string; patch: ProjectPatch }
  | { type: 'category'; id: string; patch: CategoryPatch };

/** The API the preload exposes as `window.revelado`. */
export type ReveladoApi = {
  getSettings: () => Promise<SettingsView>;
  saveSettings: (input: SettingsInput) => Promise<SettingsView>;
  forgetCloudinary: () => Promise<SettingsView>;
  checkCloudinary: () => Promise<CheckResult>;
  checkSanity: () => Promise<CheckResult>;
  loadLibrary: () => Promise<Library>;
  /** Saves the change in Sanity and returns the library read again. */
  edit: (target: EditTarget) => Promise<Library>;
  /** Opens an https link in the default browser (Cloudinary and Sanity consoles). */
  openExternal: (url: string) => Promise<void>;
};

export const CHANNELS = {
  getSettings: 'settings:get',
  saveSettings: 'settings:save',
  forgetCloudinary: 'settings:forget-cloudinary',
  checkCloudinary: 'check:cloudinary',
  checkSanity: 'check:sanity',
  loadLibrary: 'library:load',
  edit: 'library:edit',
  openExternal: 'shell:open-external',
} as const satisfies Record<keyof ReveladoApi, string>;
