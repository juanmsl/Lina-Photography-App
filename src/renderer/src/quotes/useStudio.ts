import { useEffect, useState } from 'react';

import { DEFAULT_STUDIO, type StudioView } from '../../../shared/quotes';
import { api } from '../api';

let cached: StudioView | null = null;
const listeners = new Set<(studio: StudioView) => void>();

/** Shares a new 12 · Datos del PDF with every screen that shows it (after "Guardar cambios"). */
export const setStudio = (studio: StudioView) => {
  cached = studio;
  listeners.forEach(listener => listener(studio));
};

/** 12 · Datos del PDF, read once and shared; null until it arrives. */
export const useStudio = () => {
  const [studio, setLocal] = useState<StudioView | null>(cached);

  useEffect(() => {
    listeners.add(setLocal);

    if (!cached) void api.getStudio().then(setStudio, () => undefined);

    return () => {
      listeners.delete(setLocal);
    };
  }, []);

  return studio;
};

/** The studio for a PDF preview: the saved one, or the defaults while it loads. */
export const useProposalStudio = () => useStudio() ?? DEFAULT_STUDIO;
