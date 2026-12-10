import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { access, constants, mkdir, rename, rm, stat } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { promisify } from 'node:util';

import { app, shell } from 'electron';

import { readPlain, updatePlain } from './settings';

import type { UpdateState, UpdateStatus } from '../shared/api';

/**
 * Updates from the GitHub releases of this app (public repo, no token).
 *
 * A hand-made updater (Electron's Squirrel.Mac was not usable while the packages were unsigned, and this one already
 * works and is tested):
 *
 * 1. Ask GitHub for the latest release and compare its tag (vX.Y.Z) with this version.
 * 2. Download `Revelado-<version>-<arch>.zip`, check its SHA-256 against the digest GitHub publishes for the asset
 *    (and its size), and unzip it with `ditto` next to the installed app.
 * 3. Check the new bundle: same bundle ID and the expected version. When the running app is signed with a
 *    Developer ID (every release since signing was added), the new one must be too, by the same team:
 *    `codesign --verify` against the running app's Team ID. Versions from before signing only carry the linker's
 *    ad-hoc signature, so for them the SHA-256 is what vouches for the package.
 * 4. Swap the bundles when the app quits (or on "Reiniciar y actualizar", which relaunches it). The old bundle is
 *    kept until the next start, so a failed swap puts it back.
 *
 * Only the packaged app installs updates. When it cannot write next to itself (opened from the disk image, or an
 * Applications folder owned by another user) it offers the release page instead.
 */

const run = promisify(execFile);

const REPO = 'juanmsl/Lina-Photography-App';
const BUNDLE_ID = 'com.linanieto.revelado';
/** How often to look for a new version while the app is open. */
const INTERVAL = 6 * 60 * 60 * 1000;
/** Lets a local test point the updater at another "latest release" URL. */
const LATEST_URL = process.env.REVELADO_UPDATE_URL ?? `https://api.github.com/repos/${REPO}/releases/latest`;

type Release = {
  tag_name: string;
  html_url: string;
  body?: string | null;
  draft?: boolean;
  prerelease?: boolean;
  assets: Array<{ name: string; size: number; browser_download_url: string; digest?: string | null }>;
};

let state: UpdateState = { stage: 'idle' };
let checking: Promise<void> | null = null;
let timer: NodeJS.Timeout | null = null;
let notify: (status: UpdateStatus) => void = () => undefined;
// The new bundle, unzipped and checked, waiting for the swap.
let staged: { version: string; path: string } | null = null;
let swapped = false;

/**
 * Deletes a folder that holds an app bundle. Electron's `fs` reads `app.asar` as a folder, so its recursive `rm`
 * fails inside a bundle (ENOTEMPTY); the system's `rm` does not.
 */
const removeTree = (path: string) => run('/bin/rm', ['-rf', path]);

const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** "1.2.3" → [1, 2, 3]; anything else counts as 0.0.0. */
const parts = (version: string) => {
  const match = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(version.trim());

  return match ? [Number(match[1]), Number(match[2]), Number(match[3])] : [0, 0, 0];
};

const isNewer = (candidate: string, current: string) => {
  const [a, b] = [parts(candidate), parts(current)];

  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i];

  return false;
};

/** The installed Revelado.app (from …/Revelado.app/Contents/MacOS/Revelado), or null in development. */
const bundlePath = () => {
  const bundle = resolve(process.execPath, '../../..');

  return app.isPackaged && bundle.endsWith('.app') ? bundle : null;
};

/** Where the new version is unzipped: next to the installed app, so the swap is a rename on the same disk. */
const stagingDir = (bundle: string) => join(dirname(bundle), '.revelado-update');
/** Where the replaced version waits until the next start. */
const previousPath = (bundle: string) => join(stagingDir(bundle), `${basename(bundle, '.app')}-previous.app`);
const downloadsDir = () => join(app.getPath('userData'), 'updates');

const canWriteNextTo = async (bundle: string) => {
  try {
    await access(dirname(bundle), constants.W_OK);
    await access(bundle, constants.W_OK);

    return true;
  } catch {
    return false;
  }
};

export const updateStatus = async (): Promise<UpdateStatus> => ({
  currentVersion: app.getVersion(),
  auto: (await readPlain()).autoUpdate,
  state,
});

const setState = async (next: UpdateState) => {
  state = next;
  notify(await updateStatus());
};

const latestRelease = async () => {
  const response = await fetch(LATEST_URL, {
    headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'Revelado-updater' },
  });

  // No release published yet.
  if (response.status === 404) return null;

  if (!response.ok) throw new Error(`GitHub respondió ${response.status} al buscar la última versión.`);

  const release = (await response.json()) as Release;

  return release.draft || release.prerelease ? null : release;
};

/** Downloads an asset to a file, reporting progress, and checks its size and SHA-256. */
const download = async (asset: Release['assets'][number], file: string, version: string) => {
  const response = await fetch(asset.browser_download_url, { headers: { 'User-Agent': 'Revelado-updater' } });

  if (!response.ok || !response.body) throw new Error(`No se pudo descargar ${asset.name} (${response.status}).`);

  const hash = createHash('sha256');
  let received = 0;
  let reported = 0;

  const counter = new TransformStream<Uint8Array, Uint8Array>({
    transform: (chunk, controller) => {
      hash.update(chunk);
      received += chunk.byteLength;

      if (received - reported > asset.size / 50) {
        reported = received;
        void setState({ stage: 'downloading', version, progress: Math.min(1, received / asset.size) });
      }

      controller.enqueue(chunk);
    },
  });

  await pipeline(Readable.fromWeb(response.body.pipeThrough(counter) as never), createWriteStream(file));

  if ((await stat(file)).size !== asset.size) throw new Error('La descarga llegó incompleta.');

  const [algorithm, expected] = asset.digest?.split(':') ?? [];

  if (algorithm !== 'sha256' || !expected) throw new Error('GitHub no publicó el SHA-256 del paquete.');

  if (hash.digest('hex') !== expected) {
    throw new Error('La descarga no coincide con la que publicó GitHub (SHA-256).');
  }
};

/** The Team ID of a bundle's Developer ID signature, or null when it has none (ad-hoc or unsigned). */
const teamOf = async (bundle: string) => {
  // codesign prints the details on stderr, and fails on an unsigned bundle.
  const { stderr } = await run('/usr/bin/codesign', ['-d', '--verbose=2', bundle]).catch(() => ({ stderr: '' }));
  const team = /^TeamIdentifier=(\S+)$/m.exec(stderr)?.[1];

  return team && team !== 'not' && /^[A-Z0-9]{10}$/.test(team) ? team : null;
};

/**
 * A signed Revelado only accepts an update signed by its own team (Developer ID, Apple's anchor). The team is read
 * from the running app, so nothing is hard-coded and an unsigned build (development, versions before signing)
 * keeps relying on the SHA-256 alone.
 */
const checkSignature = async (bundle: string, path: string) => {
  const team = await teamOf(bundle);

  if (!team) return;

  const requirement = `=anchor apple generic and certificate leaf[subject.OU] = "${team}"`;

  await run('/usr/bin/codesign', ['--verify', '--deep', '--strict', `-R${requirement}`, path]).catch(() => {
    throw new Error('El paquete descargado no está firmado por el mismo equipo que esta versión de Revelado.');
  });
};

/** Unzips the new version into the staging folder and checks it is Revelado at that version. */
const stage = async (zip: string, bundle: string, version: string) => {
  const dir = stagingDir(bundle);

  await removeTree(dir);
  await mkdir(dir, { recursive: true });
  await run('/usr/bin/ditto', ['-x', '-k', zip, dir]);

  const path = join(dir, basename(bundle));

  await access(path).catch(() => {
    throw new Error(`El paquete no trae ${basename(bundle)}.`);
  });

  const plist = join(path, 'Contents/Info.plist');
  const read = async (key: string) =>
    (await run('/usr/bin/plutil', ['-extract', key, 'raw', '-o', '-', plist])).stdout.trim();

  if ((await read('CFBundleIdentifier')) !== BUNDLE_ID) throw new Error('El paquete descargado no es Revelado.');

  if ((await read('CFBundleShortVersionString')) !== version) {
    throw new Error(`El paquete descargado no es la versión ${version}.`);
  }

  await checkSignature(bundle, path);

  // Files written by this app are not quarantined, but a copy made by hand could be.
  await run('/usr/bin/xattr', ['-dr', 'com.apple.quarantine', path]).catch(() => undefined);

  return path;
};

const check = async (manual: boolean) => {
  const current = app.getVersion();

  if (state.stage === 'ready' || state.stage === 'downloading') return;

  await setState({ stage: 'checking' });

  try {
    const release = await latestRelease();
    const version = release?.tag_name.replace(/^v/, '') ?? null;

    if (!release || !version || !isNewer(version, current)) {
      await setState({ stage: 'current', checkedAt: new Date().toISOString() });

      return;
    }

    const notes = { version, url: release.html_url, notes: release.body ?? '' };
    const bundle = bundlePath();

    if (!bundle) {
      await setState({ stage: 'available', ...notes, reason: 'En desarrollo no se instalan actualizaciones.' });

      return;
    }

    if (!(await canWriteNextTo(bundle))) {
      await setState({
        stage: 'available',
        ...notes,
        reason: 'Revelado no puede reemplazarse a sí misma aquí: muévela a Aplicaciones o descárgala a mano.',
      });

      return;
    }

    const asset = release.assets.find(a => a.name === `Revelado-${version}-${process.arch}.zip`);

    if (!asset) {
      await setState({ stage: 'available', ...notes, reason: 'El release no trae el paquete para este Mac.' });

      return;
    }

    await setState({ stage: 'downloading', version, progress: 0 });
    await mkdir(downloadsDir(), { recursive: true });

    const zip = join(downloadsDir(), asset.name);

    try {
      await download(asset, zip, version);
      staged = { version, path: await stage(zip, bundle, version) };
    } finally {
      await rm(zip, { force: true });
    }

    await setState({ stage: 'ready', ...notes });
  } catch (error) {
    staged = null;
    await setState({ stage: 'error', message: errorText(error), manual });
  }
};

export const checkForUpdates = async (manual = true) => {
  checking ??= check(manual).finally(() => {
    checking = null;
  });
  await checking;

  return updateStatus();
};

/** Puts the new bundle in place of the running one; on failure the old one goes back. */
const swap = async () => {
  const bundle = bundlePath();

  if (!bundle || !staged || swapped) return false;

  const old = previousPath(bundle);

  await removeTree(old);
  await rename(bundle, old);

  try {
    await rename(staged.path, bundle);
  } catch (error) {
    await rename(old, bundle);
    throw error;
  }

  swapped = true;

  return true;
};

/** "Reiniciar y actualizar": swaps the bundles and opens the new version. */
export const installUpdate = async () => {
  if (!(await swap())) return;

  app.relaunch();
  app.exit(0);
};

const schedule = (auto: boolean) => {
  if (timer) clearInterval(timer);

  timer = null;

  if (!auto) return;

  timer = setInterval(() => void checkForUpdates(false), INTERVAL);
  setTimeout(() => void checkForUpdates(false), 10_000);
};

export const setAutoUpdate = async (auto: boolean) => {
  await updatePlain({ autoUpdate: auto });
  schedule(auto && Boolean(bundlePath()));

  return updateStatus();
};

/** Removes what the last update left (the previous bundle) and starts the automatic checks if they are on. */
export const startUpdater = async (listener: (status: UpdateStatus) => void) => {
  notify = listener;

  const bundle = bundlePath();

  if (bundle) {
    const remove = (path: string) =>
      removeTree(path).catch((error: unknown) => {
        // eslint-disable-next-line no-console
        console.error('Revelado: could not remove what the last update left', error);
      });

    // What the last update left: the previous version, or a download that was never installed.
    await remove(stagingDir(bundle));
    // The previous version may still be closing when this one starts, so try once more a little later.
    setTimeout(() => {
      if (!['checking', 'downloading', 'ready'].includes(state.stage)) void remove(stagingDir(bundle));
    }, 30_000);

    schedule((await readPlain()).autoUpdate);
  }

  // A downloaded update is installed when the app quits, so the next start already has it.
  app.on('before-quit', event => {
    if (!staged || swapped) return;

    event.preventDefault();
    void swap()
      .catch(() => undefined)
      .finally(() => {
        swapped = true;
        app.quit();
      });
  });
};

/** The release page, for updates the app cannot install by itself. */
export const openRelease = async () => {
  if ('url' in state && state.url.startsWith('https://')) await shell.openExternal(state.url);
};
