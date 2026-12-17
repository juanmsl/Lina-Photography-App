import { cn } from 'polpo/helpers';
import { LuArrowLeft, LuCheck } from 'react-icons/lu';

export type StepState = 'done' | 'current' | 'pending';

export type StepItem = { number: number; name: string; detail: string; state: StepState };

/** Figma "Paso de presupuesto" (Hecho / Actual / Pendiente). Done steps can be opened again. */
const Step = ({ step, onOpen }: { step: StepItem; onOpen: () => void }) => (
  <button
    type='button'
    disabled={step.state === 'pending'}
    aria-current={step.state === 'current' ? 'step' : undefined}
    onClick={onOpen}
    className={cn(
      'flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left transition-colors',
      step.state === 'current' ? 'bg-raised' : step.state === 'done' && 'hover:bg-raised/60',
    )}
  >
    <span
      className={cn(
        'flex size-[1.375rem] shrink-0 items-center justify-center rounded-full font-code t-small',
        step.state === 'done' && 'bg-gold text-ink',
        step.state === 'current' && 'border border-foreground text-foreground',
        step.state === 'pending' && 'border border-border text-smoke',
      )}
    >
      {step.state === 'done' ? <LuCheck className='size-3' strokeWidth={3} /> : step.number}
    </span>
    <span className={cn('flex min-w-0 flex-1 flex-col gap-px', step.state === 'pending' && 'text-smoke')}>
      <span className={cn('truncate t-label font-medium', step.state !== 'pending' && 'text-foreground')}>
        {step.name}
      </span>
      <span className={cn('truncate font-code t-small', step.state !== 'pending' && 'text-smoke')}>{step.detail}</span>
    </span>
  </button>
);

type Props = {
  steps: Array<StepItem>;
  onStep: (number: number) => void;
  onBack: () => void;
  /** The draft's number, once it exists. */
  number: string | null;
  /** "Guardado hace un momento." or what went wrong. */
  saved: string;
  saveError: string | null;
};

/**
 * The Cotizador's sidebar while making a quote: "← Presupuestos", the five steps and the draft's card at the
 * bottom.
 */
export const WizardSidebar = ({ steps, onStep, onBack, number, saved, saveError }: Props) => (
  <nav
    aria-label='Nuevo presupuesto'
    className='flex w-65 shrink-0 flex-col gap-0.5 overflow-y-auto border-r border-border bg-background-paper px-3 pt-[1.125rem] pb-4'
  >
    <button
      type='button'
      onClick={onBack}
      className='flex items-center gap-1.5 self-start pt-0.5 pb-2.5 pl-2.5 t-caption text-ash hover:text-foreground'
    >
      <LuArrowLeft className='size-3.5' /> Presupuestos
    </button>
    <span className='eyebrow py-1.5 pl-2.5'>Nuevo presupuesto</span>
    {steps.map(step => (
      <Step key={step.number} step={step} onOpen={() => onStep(step.number)} />
    ))}
    <div className='min-h-4 flex-1' />
    <div className='flex flex-col gap-2 rounded-lg border border-border bg-background p-3'>
      <span className='t-label font-medium text-foreground'>
        {number ? `Borrador ${number}` : 'Borrador sin guardar'}
      </span>
      <p className={cn('font-code t-small', saveError ? 'text-coral' : 'text-smoke')}>
        {saveError ??
          (number ? (
            <>
              {saved}
              <br />
              Puedes salir y seguir después.
            </>
          ) : (
            'Se guarda al continuar, con su número.'
          ))}
      </p>
    </div>
  </nav>
);
