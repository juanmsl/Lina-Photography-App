import { execFile } from 'node:child_process';
import { access, constants } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { promisify } from 'node:util';

import { app, autoUpdater as squirrel, shell } from 'electron';
import electronUpdater, { type ProgressInfo, type UpdateInfo } from 'electron-updater';

import { readPlain, updatePlain } from './settings';

import type { UpdateState, UpdateStatus } from '../shared/api';

/**
 * Updates from the GitHub releases of this app (public repo, no token), with electron-updater.
 *
 * Every release is signed with the Developer ID and notarized (release.yml), which is what Electron's updater on
 * macOS (Squirrel.Mac) needs:
 *
 * 1. electron-updater reads `latest-mac.yml` of the latest release (written by electron-builder and uploaded by
 *    release.yml) and compares its version with this one.
 * 2. When it is newer and the app can replace itself, it downloads `Revelado-<version>-<arch>.zip` (only the changed
 *    blocks when the previous zip's blockmap allows it) and checks its SHA-512 against `latest-mac.yml`.
 * 3. Squirrel.Mac takes it only if it is signed with the same designated requirement as the running app (same
 *    Developer ID team and bundle ID): it does this check itself. Only then is the update "ready".
 * 4. It is installed on "Reiniciar y actualizar", or when the app quits.
 *
 * Only the packaged app installs updates. When it cannot write where it is installed (opened from the disk image, or
 * an Applications folder owned by another user) it offers the release page instead.
 *
 * Until v0.3.0 the app had a hand-made updater, which installs the first version with this one and leaves the
 * replaced bundle in `.revelado-update` next to the app: the start removes it.
 */

const { autoUpdater } = electronUpdater;

const run = promisify(execFile);

const REPO = 'juanmsl/Lina-Photography-App';
/** How often to look for a new version while the app is open. */
const INTERVAL = 6 * 60 * 60 * 1000;
/** Lets a local test point the updater at another feed (a folder served over HTTP with latest-mac.yml and the zip). */
const TEST_FEED = process.env.REVELADO_UPDATE_URL;

let state: UpdateState = { stage: 'idle' };
let timer: NodeJS.Timeout | null = null;
let notify: (status: UpdateStatus) => void = () => undefined;
// Whether the last check was asked for ("Buscar ahora"), so errors of automatic checks stay quiet.
let manualCheck = false;

const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** The installed Revelado.app (from …/Revelado.app/Contents/MacOS/Revelado), or null in development. */
const bundlePath = () => {
  const bundle = resolve(process.execPath, '../../..');

  return app.isPackaged && bundle.endsWith('.app') ? bundle : null;
};

const releaseUrl = (version: string) => `https://github.com/${REPO}/releases/tag/v${version}`;

/** Release notes as plain text (GitHub gives them as HTML). */
const notesOf = (info: UpdateInfo) => {
  const notes = Array.isArray(info.releaseNotes)
    ? info.releaseNotes.map(n => n.note ?? '').join('\n\n')
    : (info.releaseNotes ?? '');

  return notes.replace(/<[^>]+>/g, '').trim();
};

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

autoUpdater.autoDownload = false;
autoUpdater.autoInstallOnAppQuit = true;
autoUpdater.allowPrerelease = false;
autoUpdater.logger = null;

if (TEST_FEED) autoUpdater.setFeedURL({ provider: 'generic', url: TEST_FEED });

autoUpdater.on('checking-for-update', () => void setState({ stage: 'checking' }));

autoUpdater.on('update-not-available', () => void setState({ stage: 'current', checkedAt: new Date().toISOString() }));

autoUpdater.on('update-available', (info: UpdateInfo) => {
  void (async () => {
    const notes = { version: info.version, url: releaseUrl(info.version), notes: notesOf(info) };
    const bundle = bundlePath();

    if (!bundle || !(await canWriteNextTo(bundle))) {
      await setState({
        stage: 'available',
        ...notes,
        reason: bundle
          ? 'Revelado no puede reemplazarse a sí misma aquí: muévela a Aplicaciones o descárgala a mano.'
          : 'En desarrollo no se instalan actualizaciones.',
      });

      return;
    }

    await setState({ stage: 'downloading', version: info.version, progress: 0 });
    // Errors arrive through the 'error' event.
    await autoUpdater.downloadUpdate().catch(() => undefined);
  })();
});

autoUpdater.on('download-progress', (progress: ProgressInfo) => {
  if (state.stage !== 'downloading') return;

  void setState({ ...state, progress: Math.round(progress.percent) });
});

/*
 * electron-updater says "downloaded" as soon as it has the zip, before Squirrel.Mac has checked its signature and
 * unpacked it. The update is only ready when Squirrel says so; if Squirrel refuses it, its error arrives through
 * the 'error' event while the state is still 'downloading'.
 */
let downloaded: UpdateInfo | null = null;

autoUpdater.on('update-downloaded', (info: UpdateInfo) => {
  downloaded = info;
});

squirrel.on('update-downloaded', () => {
  const info = downloaded;

  if (!info) return;

  void setState({ stage: 'ready', version: info.version, url: releaseUrl(info.version), notes: notesOf(info) });
});

autoUpdater.on('error', (error: Error) => {
  // A download that is ready stays ready: a later automatic check that fails must not hide it.
  if (state.stage === 'ready') return;

  void setState({ stage: 'error', message: errorText(error), manual: manualCheck });
});

let checking: Promise<unknown> | null = null;

export const checkForUpdates = async (manual = true) => {
  if (state.stage === 'ready' || state.stage === 'downloading') return updateStatus();

  manualCheck = manual;

  // In development there is nothing to install (electron-updater only checks packaged apps, or a test feed).
  if (!bundlePath() && !TEST_FEED) {
    await setState({ stage: 'current', checkedAt: new Date().toISOString() });

    return updateStatus();
  }

  checking ??= autoUpdater
    .checkForUpdates()
    .catch(() => undefined)
    .finally(() => {
      checking = null;
    });
  await checking;

  return updateStatus();
};

/** "Reiniciar y actualizar": installs the downloaded version and opens it. */
export const installUpdate = async () => {
  if (state.stage !== 'ready') return;

  autoUpdater.quitAndInstall(false, true);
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
  schedule(auto && Boolean(bundlePath() ?? TEST_FEED));

  return updateStatus();
};

/** Removes what the hand-made updater of v0.3.0 and earlier left, and starts the automatic checks if they are on. */
export const startUpdater = async (listener: (status: UpdateStatus) => void) => {
  notify = listener;

  const bundle = bundlePath();

  if (bundle) {
    // Deleted with the system's rm: Electron's `fs` reads `app.asar` as a folder and fails inside a bundle.
    const remove = (path: string) =>
      run('/bin/rm', ['-rf', path]).catch((error: unknown) => {
        // eslint-disable-next-line no-console
        console.error('Revelado: could not remove what the last update left', error);
      });

    const legacy = [join(dirname(bundle), '.revelado-update'), join(app.getPath('userData'), 'updates')];

    await Promise.all(legacy.map(remove));
    // The previous version may still be closing when this one starts, so try once more a little later.
    setTimeout(() => void Promise.all(legacy.map(remove)), 30_000);
  }

  if (bundle || TEST_FEED) schedule((await readPlain()).autoUpdate);
};

/** The release page, for updates the app cannot install by itself. */
export const openRelease = async () => {
  if ('url' in state && state.url.startsWith('https://')) await shell.openExternal(state.url);
};
