import { contextBridge, ipcRenderer, webUtils, type IpcRendererEvent } from 'electron';

import { CHANNELS, type MenuCommand, type Progress, type ReveladoApi, type UpdateStatus } from '../shared/api';

/** Push channels: the main process sends, the window listens. */
const subscribe =
  <T>(channel: string) =>
  (listener: (value: T) => void) => {
    const handler = (_event: IpcRendererEvent, value: T) => listener(value);

    ipcRenderer.on(channel, handler);

    return () => ipcRenderer.removeListener(channel, handler);
  };

const invoke =
  (channel: string) =>
  (...args: Array<unknown>) =>
    ipcRenderer.invoke(channel, ...args);

/**
 * `window.revelado`: the only door between the window and the main process.
 * Each method is one IPC call; secrets never travel through it.
 */
const api = {
  ...Object.fromEntries(
    Object.entries(CHANNELS)
      .filter(
        ([name]) =>
          !['onProgress', 'onUpdateStatus', 'onMenuCommand', 'onOpenQuote', 'onQuotesChanged', 'importFiles'].includes(
            name,
          ),
      )
      .map(([name, channel]) => [name, invoke(channel)]),
  ),
  // Dropped files only reach the main process as paths, which only the preload can read.
  importFiles: (files: Array<File>) =>
    ipcRenderer.invoke(CHANNELS.importFiles, files.map(file => webUtils.getPathForFile(file)).filter(Boolean)),
  onProgress: subscribe<Progress>(CHANNELS.onProgress),
  onUpdateStatus: subscribe<UpdateStatus>(CHANNELS.onUpdateStatus),
  onMenuCommand: subscribe<MenuCommand>(CHANNELS.onMenuCommand),
  onOpenQuote: subscribe<string>(CHANNELS.onOpenQuote),
  onQuotesChanged: subscribe<number>(CHANNELS.onQuotesChanged),
} as unknown as ReveladoApi;

contextBridge.exposeInMainWorld('revelado', api);
