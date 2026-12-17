import type { ReactNode } from 'react';

import { Modal, Typography } from 'polpo/components';

import { useScrim } from '../theme';

type Props = {
  id: string;
  title: string;
  /** Instrument Serif line under the title, in gold. */
  voice?: string;
  /** A Geist Mono line under the title ("Sale desde contacto@linanieto.com con el PDF adjunto."). */
  note?: string;
  isOpen: boolean;
  onClose: () => void;
  error?: string | null;
  /** Buttons, right-aligned. */
  actions: ReactNode;
  children: ReactNode;
};

/**
 * The app's dialog, as "05 · Eliminar foto" in the Figma file: raised panel, Bricolage title, actions at the
 * bottom right. Only the buttons or Escape close it: Polpo's Select menus live outside the modal, so a click on
 * one would count as a click outside.
 */
export const Dialog = ({ id, title, voice, note, isOpen, onClose, error, actions, children }: Props) => {
  const scrim = useScrim();

  return (
    <Modal
      id={id}
      isOpen={isOpen}
      onClose={onClose}
      position='center'
      {...scrim}
      closeOnClickOutside={false}
      className='w-[32.5rem] max-w-[calc(100vw-2rem)] rounded-[0.875rem] border border-border bg-raised shadow-[0_24px_64px_rgba(0,0,0,0.6)]'
    >
      <div role='dialog' aria-labelledby={`${id}-title`} className='flex flex-col gap-[1.125rem] p-6'>
        <div className='flex flex-col gap-1'>
          <Typography
            id={`${id}-title`}
            variant='header3'
            noPadding
            className='font-title text-[1.375rem] font-extrabold'
          >
            {title}
          </Typography>
          {voice && <span className='font-serif text-[1.25rem] text-gold italic'>{voice}</span>}
          {note && <span className='font-code t-small text-smoke'>{note}</span>}
        </div>
        {children}
        {error && (
          <Typography variant='small' noPadding className='text-coral'>
            {error}
          </Typography>
        )}
        <div className='flex items-center justify-end gap-2.5'>{actions}</div>
      </div>
    </Modal>
  );
};
