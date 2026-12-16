import type { SVGProps } from 'react';

/**
 * Figma "icono/presupuesto" (Recursos): a page with a folded corner and two lines. Drawn in a 16 × 16 box with the
 * current text color, like the react-icons it sits next to.
 */
export const QuoteIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg viewBox='0 0 16 16' fill='none' stroke='currentColor' strokeWidth={1.2} aria-hidden {...props}>
    <path d='M4 2H10L12.6667 4.66667V14H4V2Z' strokeLinejoin='round' />
    <path d='M10 2V4.66667H12.6667' strokeLinejoin='round' />
    <path d='M6.33333 8H10.3333M6.33333 10.6667H9' strokeLinecap='round' />
  </svg>
);
