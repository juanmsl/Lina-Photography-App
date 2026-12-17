import { access, mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

import { BrowserWindow, app, dialog, shell } from 'electron';

import { pdfFileName } from '../shared/proposal';

import { getQuote, markPdfSaved } from './quotes';

import type { SavedPdf } from '../shared/api';

/** The document is laid out 1240 px wide (Figma's frame), and printed one page wide as A4 (8.27 in). */
const DOCUMENT_WIDTH = 1240;
const A4_WIDTH_INCHES = 8.27;
const SCALE = (A4_WIDTH_INCHES * 96) / DOCUMENT_WIDTH;

/** Where the save dialog opens the first time: ~/Documents/Lina Nieto/Propuestas. */
const defaultFolder = () => join(app.getPath('documents'), 'Lina Nieto', 'Propuestas');

const wait = (ms: number) =>
  new Promise(resolve => {
    setTimeout(resolve, ms);
  });

/** Read inside the print window: whether the document is ready and how tall it is. */
const PAGE_STATE = `({
  ready: document.body.dataset.proposal ?? '',
  height: document.querySelector('.proposal')?.getBoundingClientRect().height ?? 0,
})`;

/**
 * Prints a quote's proposal to PDF: a hidden window loads the renderer's print page (`?proposal=<id>`, the same
 * React document as the preview in step 5), waits for its fonts, and prints one page A4 wide and as tall as the
 * document.
 */
const renderQuotePdf = async (id: string): Promise<Buffer> => {
  const win = new BrowserWindow({
    show: false,
    width: DOCUMENT_WIDTH,
    height: 1754,
    webPreferences: {
      preload: join(import.meta.dirname, '../preload/index.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
    },
  });

  win.webContents.on('will-navigate', event => event.preventDefault());
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

  try {
    if (process.env.ELECTRON_RENDERER_URL) {
      await win.loadURL(`${process.env.ELECTRON_RENDERER_URL}?proposal=${encodeURIComponent(id)}`);
    } else {
      await win.loadFile(join(import.meta.dirname, '../renderer/index.html'), { query: { proposal: id } });
    }

    let height = 0;

    for (let tries = 0; tries < 150 && !height; tries += 1) {
      const state = (await win.webContents.executeJavaScript(PAGE_STATE)) as { ready: string; height: number };

      if (state.ready === 'error') throw new Error('No se pudo armar el PDF de ese presupuesto.');

      if (state.ready === 'ready') height = Math.ceil(state.height);
      else await wait(100);
    }

    if (!height) throw new Error('El PDF tardó demasiado en armarse.');

    return await win.webContents.printToPDF({
      printBackground: true,
      margins: { top: 0, bottom: 0, left: 0, right: 0 },
      pageSize: { width: A4_WIDTH_INCHES, height: (height * SCALE) / 96 + 0.01 },
      scale: SCALE,
    });
  } finally {
    win.destroy();
  }
};

/**
 * "Descargar PDF": asks where to save it (always; the first time in ~/Documents/Lina Nieto/Propuestas, later where
 * the last one of this quote went), prints it there and notes it in the quote (a draft becomes Enviado). Null when
 * Lina cancels the dialog.
 */
export const saveQuotePdf = async (parent: BrowserWindow, id: string): Promise<SavedPdf | null> => {
  const quote = await getQuote(id);
  let folder = quote.pdfPath ? dirname(quote.pdfPath) : defaultFolder();

  try {
    await mkdir(folder, { recursive: true });
  } catch {
    folder = app.getPath('documents');
  }

  const { canceled, filePath } = await dialog.showSaveDialog(parent, {
    title: 'Guardar el PDF',
    buttonLabel: 'Guardar',
    defaultPath: join(folder, pdfFileName(quote)),
    filters: [{ name: 'PDF', extensions: ['pdf'] }],
    properties: ['createDirectory', 'showOverwriteConfirmation'],
  });

  if (canceled || !filePath) return null;

  const data = await renderQuotePdf(id);

  await writeFile(filePath, data);

  return { quote: await markPdfSaved(id, filePath), path: filePath, size: data.length };
};

/** "Abrir la carpeta": shows the quote's last saved PDF in Finder. */
export const revealQuotePdf = async (id: string) => {
  const { pdfPath } = await getQuote(id);

  if (!pdfPath) throw new Error('Este presupuesto todavía no tiene un PDF guardado.');

  try {
    await access(pdfPath);
  } catch {
    throw new Error('No encuentro el PDF: puede que se haya movido o borrado.');
  }

  shell.showItemInFolder(pdfPath);
};
