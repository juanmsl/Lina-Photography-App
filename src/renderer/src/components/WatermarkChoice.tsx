import { useState } from 'react';

import { Segmented } from './Segmented';

import type { EditTarget, Photo } from '../../../shared/api';

/** The note under the Con/Sin marca selector, in 01 and 02. */
export const WATERMARK_NOTE = 'Si la cambias, la foto queda en “Cambió” hasta regenerar sus versiones.';

type Props = {
  photo: Photo;
  onSave: (target: EditTarget) => Promise<void>;
  onError: (message: string | null) => void;
};

/** Con/Sin marca for one photo. Saved to Sanity on change, apart from the photo form. */
export const WatermarkChoice = ({ photo, onSave, onError }: Props) => {
  const [busy, setBusy] = useState(false);

  const change = async (value: 'on' | 'off') => {
    setBusy(true);
    onError(null);

    try {
      await onSave({ type: 'photo', id: photo._id, patch: { watermark: value === 'on' } });
    } catch (e) {
      onError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Segmented
      label='Marca de agua'
      options={[
        ['on', 'Con marca'],
        ['off', 'Sin marca'],
      ]}
      value={photo.watermark ? 'on' : 'off'}
      disabled={busy}
      onChange={value => void change(value)}
    />
  );
};
