import type { SettingsView } from '../../../../shared/api';
import type { Tone } from '../StatusBadge';

/** Whether Sanity can be read and written: the pill shown in "Contenido del sitio" and in "Publicación". */
export const sanityStatus = ({ sanity }: SettingsView): { tone: Tone; label: string } => {
  if (!sanity.projectId) return { tone: 'muted', label: 'Sin configurar' };

  return sanity.tokenSaved ? { tone: 'ok', label: 'Conectado' } : { tone: 'changed', label: 'Solo lectura' };
};
