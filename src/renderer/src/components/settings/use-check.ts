import { useCallback, useState } from 'react';

import type { CheckResult } from '../../../../shared/api';

/** Runs a connection check ("Probar conexión") and keeps its last result. */
export const useCheck = (run: () => Promise<CheckResult>) => {
  const [result, setResult] = useState<CheckResult | null>(null);
  const [running, setRunning] = useState(false);

  const check = useCallback(async () => {
    setRunning(true);

    try {
      setResult(await run());
    } catch (e) {
      setResult({ ok: false, checks: [{ label: 'Error', ok: false, detail: (e as Error).message }] });
    } finally {
      setRunning(false);
    }
  }, [run]);

  return { result, running, check };
};

export type CheckState = ReturnType<typeof useCheck>;
