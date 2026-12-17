import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { app, safeStorage } from 'electron';

import {
  GRID_ZOOMS,
  type GridZoom,
  type SettingsInput,
  type SettingsView,
  type WatermarkSettings,
} from '../shared/api';
import { DEFAULT_STUDIO, type StudioSettings } from '../shared/quotes';

import { DEFAULT_WATERMARK } from './watermark';

/**
 * App settings, kept in the user's data folder
 * (~/Library/Application Support/lina-revelado-app):
 *
 * - settings.json: what is not secret (Sanity project ID and dataset, the
 *   watermark settings last applied, the last publication).
 * - secrets.json: CLOUDINARY_URL, the Sanity token and the Vercel Deploy Hook
 *   (anyone with its URL can deploy the site), each encrypted with
 *   Electron's safeStorage. On macOS its key lives in the Keychain ("lina-revelado-app
 *   Safe Storage"), so the file is useless without this user's Keychain.
 *
 * Secrets never leave the main process: the window only learns whether they
 * are saved.
 */

type Plain = {
  sanityProjectId: string;
  sanityDataset: string;
  watermark: WatermarkSettings;
  lastPublishedAt: string | null;
  /** Whether the last publication reached Vercel (false: only the URLs were signed, there was no Deploy Hook; null: not known, published before it was recorded). */
  lastPublishDeployed: boolean | null;
  /** Photos whose watermark choice changed after their versions were made (Figma's "Cambió"). */
  changed: Array<string>;
  /** Sanity documents changed since the last publication: the site does not show them yet. */
  unpublished: Array<string>;
  /** Look for new versions in the GitHub releases at start and every few hours, and download them. */
  autoUpdate: boolean;
  /** Size of the photo cards in the grids ("Zoom de cuadrícula"). */
  gridZoom: GridZoom;
  /** The Cotizador's 12 · Datos del PDF. */
  studio: StudioSettings;
};
type Secrets = { cloudinaryUrl?: string; sanityToken?: string; deployHookUrl?: string; resendApiKey?: string };

const DEFAULTS: Plain = {
  sanityProjectId: '',
  sanityDataset: 'production',
  watermark: DEFAULT_WATERMARK,
  lastPublishedAt: null,
  lastPublishDeployed: null,
  changed: [],
  unpublished: [],
  autoUpdate: true,
  gridZoom: 'medium',
  studio: DEFAULT_STUDIO,
};

const dir = () => app.getPath('userData');
const plainFile = () => join(dir(), 'settings.json');
const secretsFile = () => join(dir(), 'secrets.json');

const readJson = async <T>(file: string, fallback: T): Promise<T> => {
  try {
    return { ...fallback, ...JSON.parse(await readFile(file, 'utf8')) };
  } catch {
    return fallback;
  }
};

const writeJson = async (file: string, data: unknown) => {
  await mkdir(dir(), { recursive: true });
  await writeFile(file, `${JSON.stringify(data, null, 2)}\n`, { mode: 0o600 });
};

export const readPlain = () => readJson<Plain>(plainFile(), DEFAULTS);

/** Saves part of the plain settings (watermark applied, last publication). */
export const updatePlain = async (changes: Partial<Plain>) => {
  const plain = { ...(await readPlain()), ...changes };

  await writeJson(plainFile(), plain);

  return plain;
};

/** Remembers the size of the photo cards; anything but a known step is ignored. */
export const setGridZoom = async (zoom: GridZoom) => {
  if (GRID_ZOOMS.includes(zoom)) await updatePlain({ gridZoom: zoom });
};

/** Marks photos as changed (their versions are stale) or clears the mark. */
export const markChanged = async (ids: Array<string>, changed: boolean) => {
  const current = new Set((await readPlain()).changed);

  for (const id of ids) {
    if (changed) current.add(id);
    else current.delete(id);
  }

  await updatePlain({ changed: [...current] });
};

/** Forgets documents as changed (their change was discarded). */
export const unmarkUnpublished = async (ids: Array<string>) => {
  if (!ids.length) return;

  const { unpublished } = await readPlain();

  await updatePlain({ unpublished: unpublished.filter(id => !ids.includes(id)) });
};

/** Remembers documents changed in Sanity since the last publication. */
export const markUnpublished = async (ids: Array<string>) => {
  if (!ids.length) return;

  const { unpublished } = await readPlain();

  await updatePlain({ unpublished: [...new Set([...unpublished, ...ids])] });
};

/** Decrypted secrets, for the main process only. */
export const readSecrets = async (): Promise<Secrets> => {
  const stored = await readJson<Record<string, string>>(secretsFile(), {});
  const secrets: Secrets = {};

  for (const [name, value] of Object.entries(stored)) {
    try {
      secrets[name as keyof Secrets] = (await safeStorage.decryptStringAsync(Buffer.from(value, 'base64'))).result;
    } catch {
      // Encrypted by another user or computer: treat it as not saved.
    }
  }

  return secrets;
};

const writeSecrets = async (secrets: Secrets) => {
  const stored: Record<string, string> = {};

  for (const [name, value] of Object.entries(secrets)) {
    if (value) stored[name] = (await safeStorage.encryptStringAsync(value)).toString('base64');
  }

  await writeJson(secretsFile(), stored);
};

/** cloudinary://<api_key>:<api_secret>@<cloud_name> → its parts, or an error message in Spanish for the form. */
export const parseCloudinaryUrl = (value: string) => {
  const text = value.trim().replace(/^CLOUDINARY_URL=/, '');

  try {
    const url = new URL(text);

    if (url.protocol !== 'cloudinary:' || !url.hostname || !url.username || !url.password) throw new Error();

    return {
      cloudName: url.hostname,
      apiKey: decodeURIComponent(url.username),
      apiSecret: decodeURIComponent(url.password),
      value: text,
    };
  } catch {
    throw new Error('La URL debe tener la forma cloudinary://<api_key>:<api_secret>@<cloud_name>.');
  }
};

export const settingsView = async (): Promise<SettingsView> => {
  const [plain, secrets] = await Promise.all([readPlain(), readSecrets()]);
  let hint: string | null = null;

  if (secrets.cloudinaryUrl) {
    const { cloudName, apiKey } = parseCloudinaryUrl(secrets.cloudinaryUrl);

    hint = `${cloudName} · clave terminada en ${apiKey.slice(-4)}`;
  }

  return {
    cloudinary: { saved: Boolean(secrets.cloudinaryUrl), hint },
    sanity: {
      projectId: plain.sanityProjectId,
      dataset: plain.sanityDataset,
      tokenSaved: Boolean(secrets.sanityToken),
    },
    publishing: {
      deployHookSaved: Boolean(secrets.deployHookUrl),
      lastPublishedAt: plain.lastPublishedAt,
      unpublished: plain.unpublished.length,
    },
    watermark: plain.watermark,
    encryptionAvailable: await safeStorage.isAsyncEncryptionAvailable(),
    gridZoom: GRID_ZOOMS.includes(plain.gridZoom) ? plain.gridZoom : 'medium',
  };
};

export const saveSettings = async (input: SettingsInput) => {
  const wantsSecret = Boolean(input.cloudinaryUrl?.trim() || input.sanityToken?.trim() || input.deployHookUrl?.trim());

  if (wantsSecret && !(await safeStorage.isAsyncEncryptionAvailable())) {
    throw new Error('Este computador no permite guardar secretos de forma segura (Llavero no disponible).');
  }

  const plain = await readPlain();

  if (input.sanityProjectId !== undefined) plain.sanityProjectId = input.sanityProjectId.trim();

  if (input.sanityDataset !== undefined) plain.sanityDataset = input.sanityDataset.trim() || 'production';

  const secrets = await readSecrets();

  if (input.cloudinaryUrl?.trim()) secrets.cloudinaryUrl = parseCloudinaryUrl(input.cloudinaryUrl).value;

  if (input.sanityToken?.trim()) secrets.sanityToken = input.sanityToken.trim();

  if (input.deployHookUrl?.trim()) {
    const hook = input.deployHookUrl.trim();

    if (!/^https:\/\/api\.vercel\.com\/v1\/integrations\/deploy\//.test(hook)) {
      throw new Error('El Deploy Hook debe empezar por https://api.vercel.com/v1/integrations/deploy/.');
    }

    secrets.deployHookUrl = hook;
  }

  await writeJson(plainFile(), plain);
  await writeSecrets(secrets);

  return settingsView();
};

export const forgetCloudinary = async () => {
  const { cloudinaryUrl: _, ...rest } = await readSecrets();

  await writeSecrets(rest);

  return settingsView();
};

const line = (value: unknown, max: number) =>
  typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '';

/** 12 · Datos del PDF as saved, with defaults for anything missing. */
export const readStudio = async (): Promise<StudioSettings> => ({ ...DEFAULT_STUDIO, ...(await readPlain()).studio });

/** Saves 12 · Datos del PDF (validated: plain one-line texts, a known theme). */
export const saveStudio = async (input: StudioSettings): Promise<StudioSettings> => {
  const studio: StudioSettings = {
    name: line(input?.name, 120) || DEFAULT_STUDIO.name,
    email: line(input?.email, 200),
    whatsapp: line(input?.whatsapp, 40),
    instagram: line(input?.instagram, 60),
    theme: input?.theme === 'dark' ? 'dark' : 'light',
    folder: line(input?.folder, 1000),
    whatsappMessage: input?.whatsappMessage !== false,
  };

  if (studio.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(studio.email))
    throw new Error('Revisa el correo: no parece válido.');

  await updatePlain({ studio });

  return studio;
};

/** "Conectar" in 12 · Envío: the Resend key that sends the proposals (a secret, never back to the window). */
export const saveResendKey = async (key: string) => {
  const value = line(key, 200);

  if (!/^re_[A-Za-z0-9_]{10,}$/.test(value)) throw new Error('Esa no parece una API key de Resend (empieza por re_).');

  if (!(await safeStorage.isAsyncEncryptionAvailable())) {
    throw new Error('Este Mac no puede cifrar la clave ahora mismo, así que no se guardó.');
  }

  await writeSecrets({ ...(await readSecrets()), resendApiKey: value });
};

/** "Desconectar": forgets the Resend key. */
export const forgetResendKey = async () => {
  const { resendApiKey: _, ...rest } = await readSecrets();

  await writeSecrets(rest);
};
