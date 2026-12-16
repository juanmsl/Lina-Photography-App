import { cn } from 'polpo/helpers';

type Item = { label: string; dot?: string };

/** The quote statuses (Figma "Estado de presupuesto"), each with its dot. */
const STATUSES: Array<Item> = [
  { label: 'Borradores', dot: 'bg-smoke' },
  { label: 'Enviados', dot: 'bg-prussian' },
  { label: 'Aceptados', dot: 'bg-gold' },
  { label: 'Vencidos', dot: 'bg-smoke' },
];

const SERVICES: Array<Item> = [
  { label: 'Boda' },
  { label: 'Retrato' },
  { label: 'Producto' },
  { label: 'Arquitectura' },
  { label: 'Moda' },
];

const BUSINESS: Array<Item> = [{ label: 'Tarifas' }, { label: 'Datos del PDF' }];

/** Figma "Elemento de navegación": text, count and an optional status dot. Disabled until quotes exist. */
const NavItem = ({ label, dot, active = false }: Item & { active?: boolean }) => (
  <button
    type='button'
    disabled
    aria-current={active ? 'page' : undefined}
    className={cn('flex w-full items-center gap-2 rounded-md px-2.5 py-[0.4375rem] text-left', active && 'bg-raised')}
  >
    {dot && <span className={cn('size-[0.4375rem] shrink-0 rounded-full', dot)} />}
    <span className={cn('min-w-0 flex-1 truncate t-label font-medium', active ? 'text-foreground' : 'text-ash')}>
      {label}
    </span>
    <span className='font-code t-small text-smoke'>0</span>
  </button>
);

const Section = ({ label, first = false }: { label: string; first?: boolean }) => (
  <span className={cn('eyebrow pb-1.5 pl-2.5', !first && 'pt-3.5')}>{label}</span>
);

/**
 * The Cotizador's sidebar (Figma 01/02): PRESUPUESTOS by status, POR SERVICIO and NEGOCIO. The month card at the
 * bottom comes with the quotes (stage 2); for now every count is 0.
 */
export const QuotesSidebar = () => (
  <nav
    aria-label='Presupuestos'
    className='flex w-65 shrink-0 flex-col gap-0.5 overflow-y-auto border-r border-border bg-background-paper px-3 pt-[1.125rem] pb-4'
  >
    <Section label='Presupuestos' first />
    <NavItem label='Todos' active />
    {STATUSES.map(item => (
      <NavItem key={item.label} {...item} />
    ))}
    <Section label='Por servicio' />
    {SERVICES.map(item => (
      <NavItem key={item.label} {...item} />
    ))}
    <Section label='Negocio' />
    {BUSINESS.map(item => (
      <NavItem key={item.label} {...item} />
    ))}
  </nav>
);
