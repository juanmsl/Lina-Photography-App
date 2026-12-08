import { useCallback, useEffect, useState } from 'react';

import { api } from '../api';

import type { UpdateStatus } from '../../../shared/api';

/** The updater's status, kept current by the main process, and its actions. */
export const useUpdates = () => {
  const [status, setStatus] = useState<UpdateStatus | null>(null);

  useEffect(() => {
    let alive = true;

    void api.getUpdateStatus().then(next => alive && setStatus(next));
    const unsubscribe = api.onUpdateStatus(setStatus);

    return () => {
      alive = false;
      unsubscribe();
    };
  }, []);

  const check = useCallback(async () => setStatus(await api.checkForUpdates()), []);
  const setAuto = useCallback(async (auto: boolean) => setStatus(await api.setAutoUpdate(auto)), []);

  return { status, check, setAuto, install: api.installUpdate, openRelease: api.openRelease };
};
