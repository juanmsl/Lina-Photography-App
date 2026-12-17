/** Dates as the Cotizador shows them (Spanish, Colombia), written by hand to match Figma exactly. */

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

const MONTH_NAMES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

/** `18 abr 2027` from an event day (`2027-04-18`), without time zones getting in the way. */
export const formatEventDate = (date: string | null) => {
  const match = date?.match(/^(\d{4})-(\d{2})-(\d{2})$/);

  return match ? `${Number(match[3])} ${MONTHS[Number(match[2]) - 1]} ${match[1]}` : 'Sin fecha';
};

const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

const time = (date: Date) => {
  const hours = date.getHours();

  return `${hours % 12 || 12}:${String(date.getMinutes()).padStart(2, '0')} ${hours < 12 ? 'a. m.' : 'p. m.'}`;
};

/** `hoy, 4:05 p. m.`, `ayer, 9:30 a. m.`, `12 dic, 4:05 p. m.` or `12 dic 2025` for a moment of the activity. */
export const formatMoment = (iso: string, now = new Date()) => {
  const date = new Date(iso);
  const yesterday = new Date(now);

  yesterday.setDate(now.getDate() - 1);

  if (sameDay(date, now)) return `hoy, ${time(date)}`;

  if (sameDay(date, yesterday)) return `ayer, ${time(date)}`;

  const day = `${date.getDate()} ${MONTHS[date.getMonth()]}`;

  return date.getFullYear() === now.getFullYear() ? `${day}, ${time(date)}` : `${day} ${date.getFullYear()}`;
};

export const monthName = (date: Date) => MONTH_NAMES[date.getMonth()];

export const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
