import { useLayoutEffect, useRef, useState } from 'react';

import { useProposalStudio } from '../useStudio';

import { ProposalDocument, type ProposalQuote, type ProposalStudio } from './ProposalDocument';

const WIDTH = 1240;

type Props = {
  quote: ProposalQuote;
  /** "Página 1 de 1 · 31 %" under the page (step 5). */
  caption?: boolean;
  /** Another studio than the saved one (12's preview while editing). */
  studio?: ProposalStudio;
};

/**
 * The proposal, scaled down to fit its panel whole (Figma 07 and 10): the same document the PDF prints, so what
 * Lina sees is what the client gets.
 */
export const ProposalPreview = ({ quote, caption = false, studio }: Props) => {
  const saved = useProposalStudio();
  const box = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0, page: 1754 });

  useLayoutEffect(() => {
    const observer = new ResizeObserver(() => {
      const panel = box.current?.getBoundingClientRect();
      const doc = page.current?.firstElementChild?.getBoundingClientRect();

      if (panel && page.current?.firstElementChild) {
        setSize({
          width: panel.width,
          height: panel.height,
          page: (page.current.firstElementChild as HTMLElement).offsetHeight || doc?.height || 1754,
        });
      }
    });

    if (box.current) observer.observe(box.current);

    if (page.current?.firstElementChild) observer.observe(page.current.firstElementChild);

    return () => observer.disconnect();
  }, []);

  const scale = size.width ? Math.min((size.width - 48) / WIDTH, (size.height - (caption ? 72 : 48)) / size.page) : 0;

  return (
    <div ref={box} className='flex min-h-0 flex-1 flex-col items-center justify-center gap-4 overflow-hidden'>
      <div
        className='relative shrink-0 overflow-hidden shadow-[0_12px_40px_rgba(0,0,0,0.35)]'
        style={{ width: WIDTH * scale, height: size.page * scale, visibility: scale > 0 ? 'visible' : 'hidden' }}
      >
        <div
          ref={page}
          aria-label='Vista previa del PDF'
          className='absolute top-0 left-0 origin-top-left'
          style={{ transform: `scale(${scale})` }}
        >
          <ProposalDocument quote={quote} studio={studio ?? saved} />
        </div>
      </div>
      {caption && scale > 0 && (
        <span className='font-code t-small text-smoke'>Página 1 de 1 · {Math.round(scale * 100)} %</span>
      )}
    </div>
  );
};
