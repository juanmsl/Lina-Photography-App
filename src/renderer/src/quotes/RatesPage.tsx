import { Button, Input, Select, Textarea } from 'polpo/components';
import { useState } from 'react';

import { formatMoney, quoteTotals } from '../../../shared/quote-math';
import {
  CONTINGENCY_OPTIONS,
  DEPOSIT_OPTIONS,
  MARGIN_OPTIONS,
  ROUNDING_OPTIONS,
  VALIDITY_OPTIONS,
  conceptCount,
  pricingFromDefaults,
  type ServiceDefaults,
  type ServiceRates,
} from '../../../shared/quotes';
import { Dialog } from '../components/Dialog';

import { CostGroupsEditor } from './costs/CostGroupsEditor';
import { plural } from './format';
import { Breadcrumb, Chip, InfoRow, InfoSection, PageTitle } from './parts';

type Props = {
  services: Array<ServiceRates>;
  setServices: (services: Array<ServiceRates>) => void;
  selectedId: string;
  setSelectedId: (id: string) => void;
  /** How many quotes use each service: one in use cannot be deleted. */
  usage: Record<string, number>;
  dirty: boolean;
  saving: boolean;
  error: string | null;
  onSave: () => void;
  onDiscard: () => void;
};

type DefaultField = {
  key: keyof ServiceDefaults;
  label: string;
  options: Array<number>;
  text: (value: number) => string;
};

const FIELDS: Array<DefaultField> = [
  { key: 'contingencyPct', label: 'Imprevistos', options: CONTINGENCY_OPTIONS, text: v => `${v} %` },
  { key: 'marginPct', label: 'Margen', options: MARGIN_OPTIONS, text: v => `${v} %` },
  { key: 'depositPct', label: 'Anticipo', options: DEPOSIT_OPTIONS, text: v => `${v} %` },
  {
    key: 'roundingStep',
    label: 'Redondeo',
    options: ROUNDING_OPTIONS,
    text: v => (v ? `A ${formatMoney(v).slice(2)}` : 'Sin redondeo'),
  },
  { key: 'validityDays', label: 'Validez', options: VALIDITY_OPTIONS, text: v => `${v} días` },
];

const DefaultSelect = ({
  field,
  service,
  onChange,
}: {
  field: DefaultField;
  service: ServiceRates;
  onChange: (value: number) => void;
}) => (
  <Select
    name={`${service.id}-${field.key}`}
    label={field.label}
    options={field.options.map(field.text)}
    value={field.text(service.defaults[field.key])}
    setValue={value => {
      const next = field.options.find(option => field.text(option) === value);

      if (next !== undefined) onChange(next);
    }}
  />
);

/** A name not taken yet: "Boda (copia)", "Boda (copia 2)"… */
const copyName = (name: string, services: Array<ServiceRates>) => {
  const taken = new Set(services.map(s => s.name.toLocaleLowerCase('es')));
  let candidate = `${name} (copia)`;

  for (let n = 2; taken.has(candidate.toLocaleLowerCase('es')); n += 1) candidate = `${name} (copia ${n})`;

  return candidate;
};

/**
 * Figma 11 · Tarifas: each service's rubros and concepts with their default quantities and values, and in the
 * inspector its default imprevistos, margen, anticipo, redondeo and validez. Changes are kept as a draft until
 * "Guardar cambios" and apply only to new quotes.
 */
export const RatesPage = ({
  services,
  setServices,
  selectedId,
  setSelectedId,
  usage,
  dirty,
  saving,
  error,
  onSave,
  onDiscard,
}: Props) => {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const service = services.find(s => s.id === selectedId) ?? services[0];

  if (!service) return null;

  const setService = (next: ServiceRates) => setServices(services.map(s => (s.id === next.id ? next : s)));
  const totals = quoteTotals(service.groups, pricingFromDefaults(service.defaults));
  const used = usage[service.id] ?? 0;

  const duplicate = () => {
    const copy: ServiceRates = {
      ...service,
      id: `${service.id.split('-')[0]}-${crypto.randomUUID().slice(0, 8)}`,
      name: copyName(service.name, services),
      groups: service.groups.map(group => ({
        ...group,
        id: crypto.randomUUID(),
        concepts: group.concepts.map(concept => ({ ...concept, id: crypto.randomUUID() })),
      })),
      defaults: { ...service.defaults },
    };
    const at = services.indexOf(service) + 1;

    setServices([...services.slice(0, at), copy, ...services.slice(at)]);
    setSelectedId(copy.id);
  };

  const remove = () => {
    const at = services.indexOf(service);
    const rest = services.filter(s => s.id !== service.id);

    setServices(rest);
    setSelectedId(rest[Math.max(0, at - 1)].id);
    setConfirmDelete(false);
  };

  return (
    <>
      <main className='flex min-w-0 flex-1 flex-col gap-[1.125rem] overflow-y-auto px-8 pt-[1.625rem] pb-5'>
        <Breadcrumb items={['Negocio', 'Tarifas']} />
        <PageTitle title='Tarifas' voice='lo que cobras por defecto'>
          {dirty && (
            <Button color='primary' variant='text' size='small' onClick={onDiscard} disabled={saving}>
              Descartar
            </Button>
          )}
          <Button color='accent' variant='solid' size='small' onClick={onSave} disabled={!dirty || saving}>
            {saving ? 'Guardando…' : 'Guardar cambios'}
          </Button>
        </PageTitle>
        {error && <p className='t-caption text-coral'>{error}</p>}
        <div className='flex flex-wrap gap-1.5'>
          {services.map(s => (
            <Chip key={s.id} active={s.id === service.id} onClick={() => setSelectedId(s.id)}>
              {s.name}
            </Chip>
          ))}
        </div>
        <div className='flex-1'>
          {service.groups.length === 0 && (
            <p className='pt-6 pb-2 t-label text-ash'>
              {service.name} todavía no tiene conceptos. Agrega un rubro (por ejemplo, Equipo humano) y sus conceptos
              con lo que cobras por cada uno.
            </p>
          )}
          <CostGroupsEditor
            groups={service.groups}
            onChange={groups => setService({ ...service, groups })}
            aside='count'
          />
        </div>
        <p className='rounded-[0.625rem] border border-border bg-raised px-3.5 py-2.5 font-code t-small text-smoke'>
          Los cambios aplican a los presupuestos nuevos. Los que ya existen conservan sus valores.
        </p>
      </main>
      <aside
        aria-label={`Servicio ${service.name}`}
        className='flex w-85 shrink-0 flex-col gap-4 overflow-y-auto border-l border-border bg-background-paper px-5 pt-4 pb-5'
      >
        <div className='flex flex-col'>
          <span className='eyebrow'>Servicio</span>
          <div className='rates-title'>
            <Input
              name={`${service.id}-name`}
              value={service.name}
              setValue={name => setService({ ...service, name })}
              placeholder='Nombre del servicio'
            />
          </div>
          <span className='font-code t-small text-smoke'>
            {plural(conceptCount(service.groups), 'concepto', 'conceptos')} ·{' '}
            {plural(service.groups.length, 'rubro', 'rubros')}
          </span>
        </div>
        <div
          aria-hidden
          className='h-25 shrink-0 rounded-lg'
          style={{ background: `linear-gradient(${service.gradient[0]}, ${service.gradient[1]})` }}
        />
        <span className='eyebrow'>Valores por defecto</span>
        <div className='grid grid-cols-2 gap-x-2.5 gap-y-4'>
          {FIELDS.map(field => (
            <div key={field.key} className={field.key === 'validityDays' ? 'col-span-2' : undefined}>
              <DefaultSelect
                field={field}
                service={service}
                onChange={value => setService({ ...service, defaults: { ...service.defaults, [field.key]: value } })}
              />
            </div>
          ))}
        </div>
        <div className='flex flex-col gap-3'>
          <span className='eyebrow'>En el PDF</span>
          <Textarea
            name={`${service.id}-intro`}
            label='Introducción'
            rows={4}
            resize='vertical'
            value={service.intro}
            setValue={intro => setService({ ...service, intro })}
            placeholder='Gracias por pensar en mí…'
          />
          <Textarea
            name={`${service.id}-conditions`}
            label='Condiciones · una por línea'
            rows={4}
            resize='vertical'
            value={service.conditions.join('\n')}
            setValue={value => setService({ ...service, conditions: value.split('\n') })}
            placeholder='La fecha queda reservada al recibir el anticipo.'
          />
          <span className='font-code t-small text-smoke'>
            El PDF agrega solo si los valores incluyen IVA. Los textos de cada concepto se editan desde su menú ···.
          </span>
        </div>
        <InfoSection label='Con estos valores'>
          <InfoRow label='Costo base' value={formatMoney(totals.directCost)} />
          <InfoRow label='Precio sugerido' value={formatMoney(totals.price)} strong bright />
        </InfoSection>
        <div className='flex flex-col gap-2.5'>
          <Button color='primary' variant='outlined' size='small' fullWidth onClick={duplicate}>
            Duplicar servicio
          </Button>
          {used === 0 && services.length > 1 && (
            <Button color='alert' variant='text' size='small' fullWidth onClick={() => setConfirmDelete(true)}>
              Eliminar servicio
            </Button>
          )}
          {used > 0 && (
            <span className='text-center font-code t-small text-smoke'>
              No se puede eliminar: {plural(used, 'presupuesto lo usa', 'presupuestos lo usan')}.
            </span>
          )}
        </div>
      </aside>
      <Dialog
        id='delete-service'
        title={`Eliminar ${service.name}`}
        voice='y su plantilla'
        isOpen={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        actions={
          <>
            <Button color='primary' variant='text' size='small' onClick={() => setConfirmDelete(false)}>
              Cancelar
            </Button>
            <Button color='alert' variant='solid' size='small' onClick={remove}>
              Eliminar servicio
            </Button>
          </>
        }
      >
        <p className='t-body text-ash'>
          Se quitan sus {plural(conceptCount(service.groups), 'concepto', 'conceptos')} de Tarifas al guardar los
          cambios. Ningún presupuesto lo usa.
        </p>
      </Dialog>
    </>
  );
};
