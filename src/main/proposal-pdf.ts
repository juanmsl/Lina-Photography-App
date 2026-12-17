import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

import { BrowserWindow, app, dialog, shell } from 'electron';

import { STUDIO, pdfFileName, proposalMessage, whatsappNumber } from '../shared/proposal';

import { getQuote, markProposalSent } from './quotes';
import { readSecrets, readStudio } from './settings';

import type { EmailDraft, PreparedPdf, SavedPdf } from '../shared/api';

/** The document is laid out 1240 px wide (Figma's frame), and printed one page wide as A4 (8.27 in). */
const DOCUMENT_WIDTH = 1240;
const A4_WIDTH_INCHES = 8.27;
const SCALE = (A4_WIDTH_INCHES * 96) / DOCUMENT_WIDTH;

/** Where PDFs go unless 12 · Datos del PDF says otherwise: ~/Documents/Lina Nieto/Propuestas. */
export const defaultFolder = () => join(app.getPath('documents'), 'Lina Nieto', 'Propuestas');

/** The folder of 12 · Datos del PDF (created if missing), or Documents if it cannot be made. */
const pdfFolder = async (preferred?: string) => {
  const folder = preferred || (await readStudio()).folder || defaultFolder();

  try {
    await mkdir(folder, { recursive: true });

    return folder;
  } catch {
    return app.getPath('documents');
  }
};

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
  const folder = await pdfFolder(quote.pdfPath ? dirname(quote.pdfPath) : undefined);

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

  return { quote: await markProposalSent(id, filePath, 'download'), path: filePath, size: data.length };
};

/**
 * The PDF to send (08 and WhatsApp): printed and saved in the folder of 12 · Datos del PDF without asking (sending
 * is the action), replacing an earlier one of the same name.
 */
export const prepareQuotePdf = async (id: string): Promise<PreparedPdf> => {
  const quote = await getQuote(id);
  const path = join(await pdfFolder(), pdfFileName(quote));
  const data = await renderQuotePdf(id);

  await writeFile(path, data);

  return { path, size: data.length, fileName: pdfFileName(quote) };
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** One line, for headers. */
const oneLine = (value: string) => value.replace(/[\r\n]+/g, ' ').trim();

/**
 * "Enviar propuesta" (08): emails the PDF from contacto@linanieto.com with Resend (the key saved in 12 · Envío),
 * Reply-To and a hidden copy to Lina's email. The PDF is printed again so it is what the quote says now.
 */
export const emailQuote = async (id: string, draft: EmailDraft): Promise<SavedPdf> => {
  const to = oneLine(draft?.to ?? '');
  const subject = oneLine(draft?.subject ?? '').slice(0, 200);
  const message = (draft?.message ?? '').trim().slice(0, 5000);

  if (!EMAIL.test(to)) throw new Error('Revisa el correo del cliente: no parece válido.');

  if (!subject) throw new Error('Escribe el asunto.');

  const { resendApiKey } = await readSecrets();

  if (!resendApiKey) throw new Error('Conecta el envío en Datos del PDF para mandar correos.');

  const studio = await readStudio();
  const pdf = await prepareQuotePdf(id);
  const copy = EMAIL.test(studio.email) && studio.email !== to ? studio.email : null;
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${resendApiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: STUDIO.from,
      to: [to],
      subject,
      text: message,
      ...(copy ? { reply_to: copy, bcc: [copy] } : {}),
      attachments: [{ filename: pdf.fileName, content: (await readFile(pdf.path)).toString('base64') }],
    }),
  });

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { message?: string } | null;

    throw new Error(
      response.status === 401 || response.status === 403
        ? 'Resend no aceptó la clave: revisa la conexión en Datos del PDF.'
        : `Resend no envió el correo${body?.message ? `: ${body.message}` : '.'}`,
    );
  }

  return { quote: await markProposalSent(id, pdf.path, 'email', to), path: pdf.path, size: pdf.size };
};

/**
 * "WhatsApp": saves the PDF, opens WhatsApp on the client's number with the message written (unless 12 turns it
 * off) and shows the PDF in Finder to attach it by hand: WhatsApp cannot take a file from a link.
 */
export const whatsappQuote = async (id: string): Promise<SavedPdf> => {
  const quote = await getQuote(id);
  const studio = await readStudio();
  const pdf = await prepareQuotePdf(id);
  const number = whatsappNumber(quote.client.whatsapp);
  const text = studio.whatsappMessage ? `?text=${encodeURIComponent(proposalMessage(quote, studio))}` : '';

  await shell.openExternal(`https://wa.me/${number}${text}`);
  shell.showItemInFolder(pdf.path);

  return {
    quote: await markProposalSent(id, pdf.path, 'whatsapp', quote.client.whatsapp.trim()),
    path: pdf.path,
    size: pdf.size,
  };
};

/** "Carpeta de guardado" in 12: a native folder picker. Null when cancelled. */
export const chooseFolder = async (parent: BrowserWindow): Promise<string | null> => {
  const { canceled, filePaths } = await dialog.showOpenDialog(parent, {
    title: 'Carpeta de los PDF',
    buttonLabel: 'Elegir',
    defaultPath: await pdfFolder(),
    properties: ['openDirectory', 'createDirectory'],
  });

  return canceled ? null : (filePaths[0] ?? null);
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
