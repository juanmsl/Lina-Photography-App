import { Button, Input, Typography } from 'polpo/components';
import { LuPlus, LuSearch } from 'react-icons/lu';

import { ThemeButton } from '../components/ThemeButton';

/**
 * Figma "Barra de título · Cotizador": brand, search by client or number, "Nuevo presupuesto" and the theme. Like
 * Revelado's, it drags the window and leaves room for the traffic lights. Until quotes exist (stage 2) the search
 * and "Nuevo presupuesto" are shown disabled.
 */
export const QuotesTitleBar = () => (
  <header className='app-drag flex h-12 shrink-0 items-center gap-3.5 border-b border-border bg-background-paper pr-4 pl-24'>
    <div className='flex items-baseline gap-2'>
      <Typography variant='header4' noPadding className='font-title font-extrabold'>
        Cotizador
      </Typography>
      <Typography variant='body' noPadding className='font-serif text-[1.05rem] text-ash italic'>
        presupuestos de Lina
      </Typography>
    </div>
    <div className='flex-1' />
    <div className='app-no-drag title-search relative w-80'>
      <Input
        name='quote-search'
        type='search'
        value=''
        setValue={() => undefined}
        placeholder='Buscar por cliente o número…'
        leftIcon={LuSearch}
        disabled
      />
      <kbd className='pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 font-code t-small text-smoke'>
        ⌘K
      </kbd>
    </div>
    <div className='flex-1' />
    <div className='app-no-drag flex items-center gap-3.5'>
      <Button color='accent' variant='solid' size='small' disabled>
        <LuPlus /> Nuevo presupuesto
      </Button>
      <ThemeButton />
    </div>
  </header>
);
