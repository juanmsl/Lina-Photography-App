import { cn } from 'polpo/helpers';

import {
  STUDIO,
  proposalConditions,
  proposalDates,
  proposalFacts,
  proposalMoney,
  proposalSections,
  proposalSigner,
  proposalSubtitle,
  studioFooter,
} from '../../../../shared/proposal';
import { formatMoney } from '../../../../shared/quote-math';

import type { Quote, StudioSettings } from '../../../../shared/quotes';

/** "$ 6.450.000" never breaks after the sign. */
const keep = (text: string) => text.replaceAll('$ ', '$\u00a0');

export type ProposalQuote = Pick<
  Quote,
  | 'number'
  | 'serviceId'
  | 'serviceName'
  | 'client'
  | 'event'
  | 'groups'
  | 'pricing'
  | 'sentAt'
  | 'intro'
  | 'conditions'
  | 'pdf'
>;

/**
 * The proposal the client gets (Figma "PDF · Propuesta para la pareja"): 1240 px wide, as tall as its content.
 * The same component is the preview of step 5 and 10 (scaled) and the page the main process prints to PDF. It never
 * shows costs, contingency or margin. Its colours come from `.proposal-light` / `.proposal-dark` (index.css), not
 * from the app's theme.
 */
/** Lina's details from 12 · Datos del PDF. */
export type ProposalStudio = Pick<StudioSettings, 'name' | 'email' | 'whatsapp' | 'instagram'>;

export const ProposalDocument = ({ quote, studio }: { quote: ProposalQuote; studio: ProposalStudio }) => {
  const { pdf } = quote;
  const facts = proposalFacts(quote);
  const sections = proposalSections(quote, pdf.itemPrices);
  const money = proposalMoney(quote);
  const conditions = proposalConditions(quote);
  const signer = proposalSigner(quote);

  return (
    <article className={cn('proposal', pdf.theme === 'dark' ? 'proposal-dark' : 'proposal-light')}>
      <header className='proposal-header'>
        <div className='proposal-brand'>
          <span className='proposal-signature'>{STUDIO.brand}</span>
          <span className='proposal-eyebrow proposal-muted'>{STUDIO.tagline}</span>
        </div>
        <div className='proposal-number'>
          <span>Propuesta N.º {quote.number}</span>
          <span className='proposal-muted'>{proposalDates(quote)}</span>
        </div>
      </header>
      <h1 className='proposal-title'>
        <span>Propuesta</span>
        <span className='proposal-subtitle'>{proposalSubtitle(quote)}</span>
      </h1>
      {quote.intro && <p className='proposal-intro'>{quote.intro}</p>}
      {facts.length > 0 && (
        <dl className='proposal-facts'>
          {facts.map(fact => (
            <div key={fact.label}>
              <dt className='proposal-eyebrow proposal-muted'>{fact.label}</dt>
              <dd>{fact.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {sections.length > 0 && (
        <section className='proposal-includes'>
          <h2 className='proposal-eyebrow proposal-gold'>Qué incluye</h2>
          <div className='proposal-groups'>
            {sections.map(section => (
              <div key={section.number} className='proposal-group'>
                <h3>
                  <span className='proposal-gold'>{section.number}</span>
                  {section.title}
                </h3>
                <ul>
                  {section.items.map((item, index) => (
                    <li key={index}>
                      <span>— {item.text}</span>
                      {item.price !== null && <span className='proposal-price'>{formatMoney(item.price)}</span>}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}
      <section className='proposal-money'>
        <div className='proposal-total'>
          <span className='proposal-eyebrow proposal-gold'>Inversión total</span>
          <strong>{formatMoney(money.total)}</strong>
          {money.breakdown && <span>{keep(money.breakdown)}</span>}
          <span>{keep(money.payments)}</span>
        </div>
        {pdf.conditions && (
          <div className='proposal-conditions'>
            <span className='proposal-eyebrow proposal-gold'>Condiciones</span>
            <ul>
              {conditions.map(line => (
                <li key={line}>— {keep(line)}</li>
              ))}
            </ul>
          </div>
        )}
      </section>
      {pdf.signature && (
        <section className='proposal-sign'>
          <div>
            <span>{signer.name}</span>
            <span className='proposal-muted'>{signer.caption}</span>
          </div>
          <div>
            <span>{studio.name}</span>
            <span className='proposal-muted'>{STUDIO.role}</span>
          </div>
        </section>
      )}
      <footer className={cn('proposal-footer proposal-muted', !pdf.signature && 'proposal-footer-alone')}>
        <span>{studioFooter(studio)}</span>
        <span>{STUDIO.place}</span>
      </footer>
    </article>
  );
};
