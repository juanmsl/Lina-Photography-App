import { Menu, app, type BrowserWindow, type MenuItemConstructorOptions } from 'electron';

import { CHANNELS, type MenuCommand } from '../shared/api';

/**
 * The app menu (macOS). It replaces Electron's default one: ⌘1 Fotos, ⌘2 Cotizar and ⌘, Ajustes switch parts of
 * the app (the rail), ⌘N starts a quote, and ⌘+ / ⌘− size the photo cards ("Zoom de cuadrícula") instead of zooming the page.
 *
 * The zoom items only show their shortcut (`registerAccelerator: false`): the window handles ⌘+, ⌘= and ⌘−
 * itself, because a menu accelerator cannot cover both ⌘+ and ⌘= on every keyboard.
 */
export const setAppMenu = (window: () => BrowserWindow | null) => {
  const send = (command: MenuCommand) => window()?.webContents.send(CHANNELS.onMenuCommand, command);

  const template: Array<MenuItemConstructorOptions> = [
    {
      label: app.name,
      submenu: [
        { role: 'about', label: 'Acerca de Revelado' },
        { type: 'separator' },
        { label: 'Ajustes…', accelerator: 'CmdOrCtrl+,', click: () => send('settings') },
        { type: 'separator' },
        { role: 'hide', label: 'Ocultar Revelado' },
        { role: 'hideOthers', label: 'Ocultar otros' },
        { role: 'unhide', label: 'Mostrar todo' },
        { type: 'separator' },
        { role: 'quit', label: 'Salir de Revelado' },
      ],
    },
    {
      label: 'Archivo',
      submenu: [{ label: 'Nuevo presupuesto', accelerator: 'CmdOrCtrl+N', click: () => send('newQuote') }],
    },
    { role: 'editMenu', label: 'Edición' },
    {
      label: 'Visualización',
      submenu: [
        { label: 'Fotos', accelerator: 'CmdOrCtrl+1', click: () => send('photos') },
        { label: 'Cotizar', accelerator: 'CmdOrCtrl+2', click: () => send('quotes') },
        { type: 'separator' },
        {
          label: 'Agrandar fotos',
          accelerator: 'CmdOrCtrl+Plus',
          registerAccelerator: false,
          click: () => send('zoomIn'),
        },
        {
          label: 'Achicar fotos',
          accelerator: 'CmdOrCtrl+-',
          registerAccelerator: false,
          click: () => send('zoomOut'),
        },
        ...(app.isPackaged
          ? []
          : ([
              { type: 'separator' },
              { role: 'reload' },
              { role: 'toggleDevTools' },
            ] as Array<MenuItemConstructorOptions>)),
      ],
    },
    { role: 'windowMenu', label: 'Ventana' },
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
};
