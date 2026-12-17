import { Notification, powerMonitor } from 'electron';

import { formatDay } from '../shared/proposal';
import { clientShortName } from '../shared/quotes';

import { dueFollowUps, markFollowUpDone } from './quotes';

/** How often the reminders are looked at while the app is open. */
const EVERY_MS = 15 * 60 * 1000;

/**
 * "Recordarme hacer seguimiento": a macOS notification on the day, for every quote still Enviado. Only while the
 * app is open; a reminder whose day passed while it was closed shows when it opens. Each one shows once and is
 * noted in the quote's activity. A click opens the quote (10).
 */
export const startReminders = (open: (id: string) => void, changed: () => void) => {
  const check = async () => {
    try {
      const due = await dueFollowUps();

      for (const quote of due) {
        await markFollowUpDone(quote.id);

        if (!Notification.isSupported()) continue;

        const notification = new Notification({
          title: `Hacer seguimiento · ${clientShortName(quote.client)}`,
          body: `El ${quote.number} sigue enviado desde el ${formatDay(new Date(quote.sentAt ?? quote.createdAt))}, sin respuesta.`,
        });

        notification.on('click', () => open(quote.id));
        notification.show();
      }

      if (due.length) changed();
    } catch {
      // The quotes file could not be read now: try again on the next round.
    }
  };

  void check();
  setInterval(() => void check(), EVERY_MS);
  powerMonitor.on('resume', () => void check());
};
