import { Button, Input, Textarea } from 'polpo/components';
import { useState } from 'react';
import { LuPlus } from 'react-icons/lu';

import { Dialog } from './Dialog';

import type { NewCategory } from '../../../shared/api';

type Props = { onClose: () => void; onSubmit: (category: NewCategory) => Promise<void> };

/** "+" next to CATEGORÍAS (Figma 01): a new category at the end of the list. */
export const NewCategoryDialog = ({ onClose, onSubmit }: Props) => {
  const [label, setLabel] = useState('');
  const [title, setTitle] = useState('');
  const [voice, setVoice] = useState('');
  const [intro, setIntro] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setBusy(true);
    setError(null);

    try {
      await onSubmit({ label, title: title || label, voice, intro });
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <Dialog
      id='new-category'
      title='Nueva categoría'
      isOpen
      onClose={() => !busy && onClose()}
      error={error}
      actions={
        <>
          <Button color='primary' variant='text' size='small' onClick={onClose} disabled={busy}>
            Cancelar
          </Button>
          <Button
            color='primary'
            size='small'
            onClick={() => void submit()}
            disabled={!label.trim() || !voice.trim()}
            isLoading={busy}
          >
            <LuPlus /> Crear categoría
          </Button>
        </>
      }
    >
      <div className='flex flex-col gap-3'>
        <Input name='new-category-label' label='Nombre corto (chips)' value={label} setValue={setLabel} />
        <div className='grid grid-cols-2 gap-3'>
          <Input name='new-category-title' label='Título' value={title} setValue={setTitle} placeholder={label} />
          <Input name='new-category-voice' label='Segunda voz' value={voice} setValue={setVoice} />
        </div>
        <Textarea
          name='new-category-intro'
          label='Introducción (opcional)'
          rows={3}
          value={intro}
          setValue={setIntro}
        />
      </div>
    </Dialog>
  );
};
