import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { App } from './App';
import './index.css';
import { ProposalPrint } from './quotes/proposal/ProposalPrint';

/** `?proposal=<id>`: the hidden window that prints a quote's PDF (src/main/proposal-pdf.ts). */
const proposal = new URLSearchParams(window.location.search).get('proposal');

createRoot(document.getElementById('root')!).render(
  <StrictMode>{proposal ? <ProposalPrint id={proposal} /> : <App />}</StrictMode>,
);
