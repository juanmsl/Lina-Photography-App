import { contextBridge, ipcRenderer, webUtils, type IpcRendererEvent } from 'electron';

import { CHANNELS, type Progress, type ReveladoApi } from '../shared/api';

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
      .filter(([name]) => name !== 'onProgress' && name !== 'importFiles')
      .map(([name, channel]) => [name, invoke(channel)]),
  ),
  // Dropped files only reach the main process as paths, which only the preload can read.
  importFiles: (files: Array<File>) =>
    ipcRenderer.invoke(CHANNELS.importFiles, files.map(file => webUtils.getPathForFile(file)).filter(Boolean)),
  onProgress: (listener: (progress: Progress) => void) => {
    const handler = (_event: IpcRendererEvent, progress: Progress) => listener(progress);

    ipcRenderer.on(CHANNELS.onProgress, handler);

    return () => ipcRenderer.removeListener(CHANNELS.onProgress, handler);
  },
} as unknown as ReveladoApi;

contextBridge.exposeInMainWorld('revelado', api);
