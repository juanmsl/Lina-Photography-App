import { join } from 'node:path';

import { BrowserWindow, app, ipcMain, shell } from 'electron';

import { CHANNELS, type EditTarget, type SettingsInput } from '../shared/api';

import { checkCloudinary } from './cloudinary';
import { edit, loadLibrary } from './library';
import { checkSanity } from './sanity';
import { forgetCloudinary, saveSettings, settingsView } from './settings';

/** Background of Cuarto oscuro, so the window never flashes white while it loads. */
const INK = '#0a0a0b';

const createWindow = () => {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1100,
    minHeight: 700,
    show: false,
    title: 'Revelado',
    backgroundColor: INK,
    // macOS: the traffic lights sit inside the app's own title bar (see TitleBar.tsx).
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 16, y: 17 },
    webPreferences: {
      preload: join(import.meta.dirname, '../preload/index.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
    },
  });

  win.once('ready-to-show', () => win.show());

  // Links never open inside the app: https ones go to the browser, anything else is ignored.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) void shell.openExternal(url);

    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', event => event.preventDefault());

  if (process.env.ELECTRON_RENDERER_URL) void win.loadURL(process.env.ELECTRON_RENDERER_URL);
  else void win.loadFile(join(import.meta.dirname, '../renderer/index.html'));
};

const handle = <A extends Array<unknown>, R>(channel: string, fn: (...args: A) => Promise<R>) =>
  ipcMain.handle(channel, (_event, ...args) => fn(...(args as A)));

const registerIpc = () => {
  handle(CHANNELS.getSettings, settingsView);
  handle(CHANNELS.saveSettings, (input: SettingsInput) => saveSettings(input));
  handle(CHANNELS.forgetCloudinary, forgetCloudinary);
  handle(CHANNELS.checkCloudinary, checkCloudinary);
  handle(CHANNELS.checkSanity, checkSanity);
  handle(CHANNELS.loadLibrary, loadLibrary);
  handle(CHANNELS.edit, (target: EditTarget) => edit(target));
  handle(CHANNELS.openExternal, async (url: string) => {
    if (url.startsWith('https://')) await shell.openExternal(url);
  });
};

void app.whenReady().then(() => {
  registerIpc();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
