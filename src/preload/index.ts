import { contextBridge, ipcRenderer } from 'electron';

import { CHANNELS, type ReveladoApi } from '../shared/api';

/**
 * `window.revelado`: the only door between the window and the main process.
 * Each method is one IPC call; secrets never travel through it.
 */
const api: ReveladoApi = {
  getSettings: () => ipcRenderer.invoke(CHANNELS.getSettings),
  saveSettings: input => ipcRenderer.invoke(CHANNELS.saveSettings, input),
  forgetCloudinary: () => ipcRenderer.invoke(CHANNELS.forgetCloudinary),
  checkCloudinary: () => ipcRenderer.invoke(CHANNELS.checkCloudinary),
  checkSanity: () => ipcRenderer.invoke(CHANNELS.checkSanity),
  loadLibrary: () => ipcRenderer.invoke(CHANNELS.loadLibrary),
  edit: target => ipcRenderer.invoke(CHANNELS.edit, target),
  openExternal: url => ipcRenderer.invoke(CHANNELS.openExternal, url),
};

contextBridge.exposeInMainWorld('revelado', api);
