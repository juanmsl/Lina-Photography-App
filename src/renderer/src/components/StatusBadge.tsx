import { Badge } from 'polpo/components';

import { STATUS_LABEL } from '../status';

import type { PhotoStatus } from '../../../shared/api';

/** Whether a photo is in Cloudinary: green when it is, neutral when it still has to be uploaded. */
export const StatusBadge = ({ status }: { status: PhotoStatus }) => (
  <Badge size='small' radius='full' color={status === 'uploaded' ? 'active' : 'default'} className='font-code'>
    {STATUS_LABEL[status]}
  </Badge>
);
