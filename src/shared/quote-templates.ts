/**
 * The services Tarifas starts with (rates.json is written from these the first time). Boda carries the example
 * template of docs/cotizador.md; the others start empty. **The values are examples, not Lina's rates:** she sets
 * the real ones in Tarifas.
 */
import type { CostConcept, CostGroup, ServiceDefaults, ServiceRates } from './quotes';

const concept = (
  id: string,
  name: string,
  detail: string,
  quantity: number,
  unit: string,
  unitValue: number,
): CostConcept => ({ id, name, detail, quantity, unit, unitValue });

export const BODA_GROUPS: Array<CostGroup> = [
  {
    id: 'boda-team',
    name: 'Equipo humano',
    concepts: [
      concept('boda-team-1', 'Fotógrafa principal', 'Por hora de cobertura', 10, 'horas', 180_000),
      concept('boda-team-2', 'Segundo fotógrafo', 'Por hora', 8, 'horas', 120_000),
      concept('boda-team-3', 'Asistente de iluminación', 'Por hora', 8, 'horas', 60_000),
    ],
  },
  {
    id: 'boda-pre',
    name: 'Preproducción',
    concepts: [
      concept('boda-pre-1', 'Reunión de planeación', 'Guion del día y horarios', 1, 'reunión', 150_000),
      concept('boda-pre-2', 'Visita técnica', 'Luz, rutas y puntos', 1, 'visita', 250_000),
      concept('boda-pre-3', 'Sesión preboda', '2 horas en una locación', 1, 'sesión', 900_000),
    ],
  },
  {
    id: 'boda-logistics',
    name: 'Logística',
    concepts: [
      concept('boda-logistics-1', 'Transporte del equipo', 'Ida y regreso', 2, 'trayectos', 180_000),
      concept('boda-logistics-2', 'Alimentación del equipo', 'Por persona', 3, 'personas', 45_000),
      concept('boda-logistics-3', 'Hospedaje', 'Solo fuera de Bogotá', 0, 'noches', 220_000),
    ],
  },
  {
    id: 'boda-gear',
    name: 'Equipo y respaldo',
    concepts: [
      concept('boda-gear-1', 'Alquiler de equipo', 'Lentes y luces adicionales', 1, 'día', 350_000),
      concept('boda-gear-2', 'Desgaste del equipo', 'Cámaras, lentes y baterías', 1, 'boda', 200_000),
      concept('boda-gear-3', 'Respaldo de archivos', 'Dos copias en discos', 1, 'boda', 80_000),
    ],
  },
  {
    id: 'boda-post',
    name: 'Postproducción',
    concepts: [
      concept('boda-post-1', 'Selección y edición', 'Por foto entregada', 500, 'fotos', 3_000),
      concept('boda-post-2', 'Retoque avanzado', 'Por foto', 30, 'fotos', 15_000),
      concept('boda-post-3', 'Galería privada en línea', 'Por boda', 1, 'galería', 120_000),
    ],
  },
  {
    id: 'boda-deliverables',
    name: 'Entregables',
    concepts: [
      concept('boda-deliverables-1', 'Álbum impreso', '30 × 30 cm, 40 páginas', 1, 'álbum', 1_200_000),
      concept('boda-deliverables-2', 'Impresiones fine art', '20 × 30 cm', 10, 'impresiones', 35_000),
      concept('boda-deliverables-3', 'Caja con USB', 'Con las fotos en alta', 1, 'caja', 150_000),
    ],
  },
];

/** Figma 11 · Tarifas: 5 %, 30 %, 50 %, to 100.000, 30 days. */
export const DEFAULT_SERVICE_DEFAULTS: ServiceDefaults = {
  contingencyPct: 5,
  marginPct: 30,
  depositPct: 50,
  roundingStep: 100_000,
  validityDays: 30,
};

const service = (id: string, name: string, gradient: [string, string], groups: Array<CostGroup> = []) => ({
  id,
  name,
  gradient,
  groups,
  defaults: { ...DEFAULT_SERVICE_DEFAULTS },
});

/** In the order of Figma 03 and 11, with the gradients of their cards. */
export const DEFAULT_SERVICES: Array<ServiceRates> = [
  service('boda', 'Boda', ['#c7995c', '#52331f'], BODA_GROUPS),
  service('retrato', 'Retrato', ['#b88073', '#472b29']),
  service('moda', 'Moda', ['#6b809e', '#242b40']),
  service('producto', 'Producto', ['#999466', '#383821']),
  service('arquitectura', 'Arquitectura', ['#9e9e99', '#333336']),
  service('paisaje', 'Paisaje', ['#739eb2', '#1f3847']),
  service('naturaleza', 'Naturaleza', ['#618c61', '#1a331f']),
];
