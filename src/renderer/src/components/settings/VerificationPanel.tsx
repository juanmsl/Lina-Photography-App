import type { ReactNode } from 'react';

import { LuCircleAlert, LuCheck, LuLoaderCircle } from 'react-icons/lu';

import type { CheckState } from './use-check';
import type { IconType } from 'react-icons';

type Extra = { label: string; detail: string; icon: IconType };

type Props = {
  check: CheckState;
  /** What to say before the first check. */
  idle: string;
  /** Check labels not to list (e.g. shown from another source in `extra`). */
  hide?: Array<string>;
  /** Informative rows after the checks, without pass or fail (e.g. "Uso del plan"). */
  extra?: Array<Extra>;
};

const Row = ({ icon, label, detail }: { icon: ReactNode; label: string; detail: string }) => (
  <li className='flex items-center gap-2'>
    {icon}
    <span className='min-w-0 flex-1 t-caption text-ash'>{label}</span>
    <span className='max-w-[60%] truncate text-right font-code t-small text-foreground' title={detail}>
      {detail}
    </span>
  </li>
);

/** "VERIFICACIÓN": one line per result of "Probar conexión", in a panel on ink. */
export const VerificationPanel = ({ check, idle, hide = [], extra = [] }: Props) => {
  const checks = check.result?.checks.filter(c => !hide.includes(c.label)) ?? [];

  return (
    <ul
      aria-busy={check.running}
      className='flex flex-col gap-[0.6875rem] self-start rounded-lg border border-border bg-background p-4'
    >
      <li className='eyebrow'>Verificación</li>
      {check.running && !check.result && (
        <li className='flex items-center gap-2 t-caption text-ash'>
          <LuLoaderCircle className='size-3.5 animate-spin text-smoke' /> Revisando…
        </li>
      )}
      {!check.running && !check.result && <li className='t-caption text-smoke'>{idle}</li>}
      {checks.map(c => (
        <Row
          key={c.label}
          label={c.label}
          detail={c.detail}
          icon={
            c.ok ? (
              <LuCheck aria-label='Bien' className='size-3.5 shrink-0 text-moss' />
            ) : (
              <LuCircleAlert aria-label='Con problemas' className='size-3.5 shrink-0 text-coral' />
            )
          }
        />
      ))}
      {extra.map(({ icon: Icon, label, detail }) => (
        <Row key={label} label={label} detail={detail} icon={<Icon className='size-3.5 shrink-0 text-smoke' />} />
      ))}
    </ul>
  );
};
