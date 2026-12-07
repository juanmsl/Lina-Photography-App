import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { app, safeStorage } from 'electron';

import type { SettingsInput, SettingsView } from '../shared/api';

/**
 * App settings, kept in the user's data folder
 * (~/Library/Application Support/lina-revelado-app):
 *
 * - settings.json: what is not secret (Sanity project ID and dataset).
 * - secrets.json: CLOUDINARY_URL and the Sanity token, each encrypted with
 *   Electron's safeStorage. On macOS its key lives in the Keychain ("lina-revelado-app
 *   Safe Storage"), so the file is useless without this user's Keychain.
 *
 * Secrets never leave the main process: the window only learns whether they
 * are saved.
 */

type Plain = { sanityProjectId: string; sanityDataset: string };
type Secrets = { cloudinaryUrl?: string; sanityToken?: string };

const DEFAULTS: Plain = { sanityProjectId: '', sanityDataset: 'production' };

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

/** Decrypted secrets, for the main process only. */
export const readSecrets = async (): Promise<Secrets> => {
  const stored = await readJson<Record<string, string>>(secretsFile(), {});
  const secrets: Secrets = {};

  for (const [name, value] of Object.entries(stored)) {
    try {
      secrets[name as keyof Secrets] = safeStorage.decryptString(Buffer.from(value, 'base64'));
    } catch {
      // Encrypted by another user or computer: treat it as not saved.
    }
  }

  return secrets;
};

const writeSecrets = async (secrets: Secrets) => {
  const stored: Record<string, string> = {};

  for (const [name, value] of Object.entries(secrets)) {
    if (value) stored[name] = safeStorage.encryptString(value).toString('base64');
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
    encryptionAvailable: safeStorage.isEncryptionAvailable(),
  };
};

export const saveSettings = async (input: SettingsInput) => {
  const wantsSecret = Boolean(input.cloudinaryUrl?.trim() || input.sanityToken?.trim());

  if (wantsSecret && !safeStorage.isEncryptionAvailable()) {
    throw new Error('Este computador no permite guardar secretos de forma segura (Llavero no disponible).');
  }

  const plain = await readPlain();

  if (input.sanityProjectId !== undefined) plain.sanityProjectId = input.sanityProjectId.trim();

  if (input.sanityDataset !== undefined) plain.sanityDataset = input.sanityDataset.trim() || 'production';

  const secrets = await readSecrets();

  if (input.cloudinaryUrl?.trim()) secrets.cloudinaryUrl = parseCloudinaryUrl(input.cloudinaryUrl).value;

  if (input.sanityToken?.trim()) secrets.sanityToken = input.sanityToken.trim();

  await writeJson(plainFile(), plain);
  await writeSecrets(secrets);

  return settingsView();
};

export const forgetCloudinary = async () => {
  const { cloudinaryUrl: _, ...rest } = await readSecrets();

  await writeSecrets(rest);

  return settingsView();
};
