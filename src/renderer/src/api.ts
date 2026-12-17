import type { ReveladoApi } from '../../shared/api';

declare global {
  interface Window {
    /** Exposed by src/preload/index.ts. */
    revelado: ReveladoApi;
  }
}

/** Electron wraps errors from the main process as "Error invoking remote method '…': Error: <message>". */
const cleanError = (error: unknown) =>
  new Error(
    String((error as Error)?.message ?? error).replace(/^Error invoking remote method '[^']+': (\w*Error: )?/, ''),
  );

/** The main process, through the preload bridge, with plain error messages for the interface. */
export const api = Object.fromEntries(
  Object.entries(window.revelado).map(([name, call]) => [
    name,
    ['onProgress', 'onUpdateStatus', 'onMenuCommand', 'onOpenQuote', 'onQuotesChanged'].includes(name)
      ? call
      : (...args: Array<unknown>) =>
          (call as (...a: Array<unknown>) => Promise<unknown>)(...args).catch((error: unknown) => {
            throw cleanError(error);
          }),
  ]),
) as unknown as ReveladoApi;
