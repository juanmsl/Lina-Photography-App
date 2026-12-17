import { type StudioSettings, type StudioView } from '../shared/quotes';

import { defaultFolder } from './proposal-pdf';
import { numbering, setNextNumber } from './quotes';
import { forgetResendKey, readSecrets, readStudio, saveResendKey, saveStudio } from './settings';

/** 12 · Datos del PDF: the saved settings, the folder in use, the numbering and whether emails can be sent. */
export const studioView = async (): Promise<StudioView> => {
  const studio = await readStudio();

  return {
    ...studio,
    folderPath: studio.folder || defaultFolder(),
    ...(await numbering()),
    emailConnected: Boolean((await readSecrets()).resendApiKey),
  };
};

/** "Guardar cambios" in 12: the settings and, when it changed, the next quote number. */
export const saveStudioView = async (input: StudioSettings & { nextNumber?: number }): Promise<StudioView> => {
  const { nextNumber } = await numbering();

  if (typeof input?.nextNumber === 'number' && input.nextNumber !== nextNumber) await setNextNumber(input.nextNumber);

  await saveStudio(input);

  return studioView();
};

export const connectEmail = async (key: string) => {
  await saveResendKey(key);

  return studioView();
};

export const disconnectEmail = async () => {
  await forgetResendKey();

  return studioView();
};
