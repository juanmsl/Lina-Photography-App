import { useEffect, useState } from 'react';

import { api } from './api';

import type { Theme } from '../../shared/api';

/*
 * Cuarto oscuro / Cuarto claro. The main process owns the choice (nativeTheme.themeSource: macOS at every start,
 * or what "Cambiar tema" set until the app closes); the window only reads prefers-color-scheme.
 */

const query = () => window.matchMedia('(prefers-color-scheme: light)');

const current = (): Theme => (query().matches ? 'light' : 'dark');

/** The theme in use, updated when macOS or "Cambiar tema" changes it. */
export const useTheme = () => {
  const [theme, setTheme] = useState<Theme>(current);

  useEffect(() => {
    const media = query();
    const onChange = () => setTheme(current());

    media.addEventListener('change', onChange);

    return () => media.removeEventListener('change', onChange);
  }, []);

  return theme;
};

/** Resolves once prefers-color-scheme says `theme` (or after a moment, if it already did). */
const applied = (theme: Theme) =>
  new Promise<void>(resolve => {
    const media = query();

    if (current() === theme) {
      resolve();

      return;
    }

    const done = () => {
      media.removeEventListener('change', done);
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(done, 500);

    media.addEventListener('change', done);
  });

/** "Cambiar tema": switches to the other room, with a short crossfade unless the user prefers reduced motion. */
export const toggleTheme = () => {
  const next: Theme = current() === 'light' ? 'dark' : 'light';
  const change = async () => {
    await api.setTheme(next);
    await applied(next);
  };
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (still || !document.startViewTransition) return change();

  return document.startViewTransition(change).finished;
};

/** Props of the dimmed background behind dialogs (Figma overlay/scrim): ink at 72 % in dark, 50 % in light. */
export const useScrim = () => {
  const theme = useTheme();

  return {
    backdrop: 'opaque',
    backdropBackground: 'var(--color-scrim)',
    opacity: theme === 'light' ? 0.5 : 0.72,
  } as const;
};
