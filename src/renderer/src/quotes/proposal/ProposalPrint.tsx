import { useEffect, useState } from 'react';

import { api } from '../../api';

import { ProposalDocument } from './ProposalDocument';

import type { QuoteView } from '../../../../shared/quotes';

/**
 * The page the main process prints to PDF (src/main/proposal-pdf.ts): one quote's proposal and nothing else. It
 * tells the main process it is ready through `data-proposal` on the body, once its fonts have loaded.
 */
export const ProposalPrint = ({ id }: { id: string }) => {
  const [quote, setQuote] = useState<QuoteView | null>(null);

  useEffect(() => {
    document.documentElement.classList.add('proposal-print');

    api
      .getQuotes()
      .then(quotes => {
        const found = quotes.find(q => q.id === id);

        if (found) setQuote(found);
        else document.body.dataset.proposal = 'error';
      })
      .catch(() => {
        document.body.dataset.proposal = 'error';
      });
  }, [id]);

  useEffect(() => {
    if (!quote) return;

    void document.fonts.ready.then(() =>
      requestAnimationFrame(() => {
        document.body.dataset.proposal = 'ready';
      }),
    );
  }, [quote]);

  return quote ? <ProposalDocument quote={quote} /> : null;
};
