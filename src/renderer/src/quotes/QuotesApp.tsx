import { Button, Typography } from 'polpo/components';
import { LuPlus } from 'react-icons/lu';

import { QuoteIcon } from '../components/rail/QuoteIcon';

import { QuotesSidebar } from './QuotesSidebar';

/**
 * Cotizar (the Cotizador, docs/cotizador.md). For now only its frame: the sidebar and "02 · Presupuestos — primera
 * vez", without data. Its actions arrive with the quotes (stage 2) and are shown disabled.
 */
export const QuotesApp = () => (
  <>
    <QuotesSidebar />
    <main className='flex min-w-0 flex-1 flex-col items-center justify-center px-8 pt-[1.625rem] pb-5'>
      <div className='flex flex-col items-center gap-3 text-center'>
        <div className='flex size-14 items-center justify-center rounded-[0.875rem] border border-border bg-raised text-gold'>
          <QuoteIcon className='size-4' />
        </div>
        <div className='flex flex-col items-center pt-2'>
          <Typography
            variant='header1'
            noPadding
            className='font-title tracking-[-0.02em]'
            style={{ fontSize: '2.25rem' }}
          >
            Todavía no hay presupuestos
          </Typography>
          <Typography variant='header3' noPadding className='font-serif text-gold italic' style={{ fontSize: '2rem' }}>
            empieza por el tipo de sesión
          </Typography>
        </div>
        <p className='w-[28.75rem] t-body text-ash' style={{ fontSize: '0.875rem' }}>
          Cada servicio trae sus conceptos y tarifas de base. Ajustas lo que cambie para ese cliente y al final
          descargas o envías el PDF.
        </p>
        <div className='flex gap-2.5 pt-3'>
          <Button color='primary' variant='outlined' size='small' disabled>
            Revisar mis tarifas
          </Button>
          <Button color='accent' variant='solid' size='small' disabled>
            <LuPlus /> Crear el primer presupuesto
          </Button>
        </div>
      </div>
    </main>
  </>
);
