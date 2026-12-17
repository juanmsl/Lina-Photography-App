import { Button, Input, InputNumber, Menu } from 'polpo/components';
import { cn } from 'polpo/helpers';
import { useModal } from 'polpo/hooks';
import { useRef, useState, type DragEvent } from 'react';
import { LuEllipsis, LuEyeOff, LuGripVertical, LuMinus, LuPlus } from 'react-icons/lu';

import { fillText } from '../../../../shared/proposal';
import { formatMoney, groupTotal, subtotal } from '../../../../shared/quote-math';
import { Dialog } from '../../components/Dialog';
import { plural } from '../format';

import type { CostConcept, CostGroup } from '../../../../shared/quotes';

const newConcept = (): CostConcept => ({
  id: crypto.randomUUID(),
  name: 'Nuevo concepto',
  detail: '',
  quantity: 1,
  unit: 'unidad',
  unitValue: 0,
});

const move = <T,>(items: Array<T>, from: number, to: number) => {
  const next = [...items];
  const [item] = next.splice(from, 1);

  next.splice(to, 0, item);

  return next;
};

export type RowMenuItem = { label: string; onClick: () => void; disabled?: boolean; danger?: boolean };

/** The "···" of a row or a rubro. */
export const RowMenu = ({ id, label, items }: { id: string; label: string; items: Array<RowMenuItem> }) => {
  const menu = useModal<HTMLButtonElement>();

  return (
    <>
      <button
        ref={menu.containerRef}
        type='button'
        aria-label={label}
        aria-haspopup='menu'
        onClick={menu.openModal}
        className='flex size-6 shrink-0 items-center justify-center rounded text-smoke hover:bg-raised hover:text-foreground'
      >
        <LuEllipsis className='size-3.5' />
      </button>
      <Menu
        id={id}
        isOpen={menu.isOpen}
        onClose={menu.closeModal}
        containerRef={menu.containerRef}
        position='bottom left'
        offset={4}
        className='quote-menu'
        backdrop='transparent'
      >
        {items.map(item => (
          <Menu.Option
            key={item.label}
            label={item.label}
            disabled={item.disabled}
            className={cn(item.danger && 'text-coral')}
            onClick={() => {
              menu.closeModal();
              item.onClick();
            }}
          />
        ))}
      </Menu>
    </>
  );
};

type RowProps = {
  concept: CostConcept;
  onChange: (concept: CostConcept) => void;
  menu: Array<RowMenuItem>;
  onDragStart: (event: DragEvent<HTMLElement>) => void;
  onDrop: () => void;
};

/**
 * Figma "Fila de costo": grip, concept and detail, quantity stepper, unit, unit value, subtotal and menu. Every cell
 * edits in place.
 */
const CostRow = ({ concept, onChange, menu, onDragStart, onDrop }: RowProps) => {
  const [over, setOver] = useState(false);
  const set = (patch: Partial<CostConcept>) => onChange({ ...concept, ...patch });

  return (
    <div
      role='row'
      onDragOver={event => {
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={event => {
        event.preventDefault();
        setOver(false);
        onDrop();
      }}
      className={cn('cost-row flex items-center border-b border-border py-2.5', over && 'border-t border-t-gold')}
    >
      <span
        draggable
        onDragStart={onDragStart}
        aria-label='Arrastrar para reordenar'
        className='flex w-[1.375rem] shrink-0 cursor-grab text-smoke active:cursor-grabbing'
      >
        <LuGripVertical className='size-3' />
      </span>
      <div className='cost-text cost-concept flex w-58 shrink-0 flex-col gap-0.5 pr-3'>
        <Input
          name={`${concept.id}-name`}
          value={concept.name}
          setValue={name => set({ name })}
          placeholder='Concepto'
        />
        <Input
          name={`${concept.id}-detail`}
          value={concept.detail}
          setValue={detail => set({ detail })}
          placeholder='Detalle'
        />
      </div>
      <div className='cost-box cost-quantity w-23 shrink-0'>
        <InputNumber
          name={`${concept.id}-quantity`}
          value={concept.quantity}
          setValue={quantity => set({ quantity: Math.max(0, Math.round(quantity)) })}
          format={String}
          decimalSeparator=','
          leftIcon={LuMinus}
          rightIcon={LuPlus}
          onClickLeftIcon={() => set({ quantity: Math.max(0, concept.quantity - 1) })}
          onClickRightIcon={() => set({ quantity: concept.quantity + 1 })}
        />
      </div>
      <div className='cost-text cost-unit w-[5.125rem] shrink-0 pl-2.5'>
        <Input name={`${concept.id}-unit`} value={concept.unit} setValue={unit => set({ unit })} placeholder='unidad' />
      </div>
      <div className='cost-box cost-value w-28 shrink-0'>
        <InputNumber
          name={`${concept.id}-value`}
          value={concept.unitValue}
          setValue={unitValue => set({ unitValue: Math.max(0, Math.round(unitValue)) })}
          format={formatMoney}
          decimalSeparator=','
        />
      </div>
      <span className='flex min-w-0 flex-1 items-center justify-end gap-2 t-label font-semibold text-foreground'>
        {!concept.clientText?.trim() && (
          <span title='No sale en el PDF' aria-label='No sale en el PDF' className='text-smoke'>
            <LuEyeOff className='size-3' />
          </span>
        )}
        {formatMoney(subtotal(concept))}
      </span>
      <span className='pl-2.5'>
        <RowMenu id={`${concept.id}-menu`} label={`Opciones de ${concept.name}`} items={menu} />
      </span>
    </div>
  );
};

type Props = {
  groups: Array<CostGroup>;
  onChange: (groups: Array<CostGroup>) => void;
  /** Right of each rubro's title: how many concepts (Tarifas) or its subtotal (step 3 · Costos). */
  aside: 'count' | 'total';
  /** The dashed "Agregar rubro" at the end (Tarifas). Step 3 · Costos has it in the inspector instead. */
  addGroup?: boolean;
};

export const newGroup = (): CostGroup => ({ id: crypto.randomUUID(), name: 'Nuevo rubro', concepts: [] });

/**
 * The rubros and their concepts, editable: rename, add, duplicate, reorder (drag the grip or use the menu) and
 * remove concepts and rubros. Used by Tarifas and, from stage 3, by the wizard's Costos.
 */
/** What "Texto para el PDF…" or "Nombre para el PDF…" is editing. */
type PdfTextTarget = { group: number; concept: number | null; value: string };

/** The line the client reads for a concept, or a rubro's title in the PDF (docs/cotizador.md → stage 4). */
const PdfTextDialog = ({
  target,
  groups,
  onClose,
  onSave,
}: {
  target: PdfTextTarget;
  groups: Array<CostGroup>;
  onClose: () => void;
  onSave: (value: string) => void;
}) => {
  const [value, setValue] = useState(target.value);
  const group = groups[target.group];
  const concept = target.concept === null ? null : group.concepts[target.concept];

  return (
    <Dialog
      id='pdf-text'
      title={concept ? 'Texto para el PDF' : 'Nombre para el PDF'}
      voice={concept ? concept.name : group.name}
      isOpen
      onClose={onClose}
      actions={
        <>
          <Button color='primary' variant='text' size='small' onClick={onClose}>
            Cancelar
          </Button>
          <Button color='accent' variant='solid' size='small' onClick={() => onSave(value.trim())}>
            Guardar texto
          </Button>
        </>
      }
    >
      <Input
        name='pdf-text-value'
        label={concept ? 'Lo que lee el cliente en "Qué incluye"' : 'Título del rubro en "Qué incluye"'}
        value={value}
        setValue={setValue}
        placeholder={concept ? 'Fotógrafa principal durante {n} horas' : group.name}
        autoFocus
      />
      <p className='font-code t-small text-smoke'>
        {concept
          ? value.trim()
            ? `En el PDF: — ${fillText(value, concept.quantity)}. {n} es la cantidad.`
            : 'Vacío: este concepto no sale en el PDF (su costo sí cuenta en el precio).'
          : `Vacío: usa el nombre del rubro, "${group.name}".`}
      </p>
    </Dialog>
  );
};

export const CostGroupsEditor = ({ groups, onChange, aside, addGroup = true }: Props) => {
  const dragged = useRef<{ group: number; concept: number } | null>(null);
  const [pdfText, setPdfText] = useState<PdfTextTarget | null>(null);

  const savePdfText = (value: string) => {
    if (!pdfText) return;

    const group = groups[pdfText.group];

    if (pdfText.concept === null) setGroup(pdfText.group, { ...group, clientName: value });
    else {
      setConcepts(
        pdfText.group,
        group.concepts.map((concept, i) => (i === pdfText.concept ? { ...concept, clientText: value } : concept)),
      );
    }

    setPdfText(null);
  };

  const setGroup = (index: number, group: CostGroup) => onChange(groups.map((g, i) => (i === index ? group : g)));
  const setConcepts = (index: number, concepts: Array<CostConcept>) => setGroup(index, { ...groups[index], concepts });

  /** Moves the dragged concept to just before `concept` of `group` (or to the end of it). */
  const dropAt = (group: number, concept: number) => {
    const from = dragged.current;

    dragged.current = null;

    if (!from || (from.group === group && from.concept === concept)) return;

    const next = groups.map(g => ({ ...g, concepts: [...g.concepts] }));
    const [item] = next[from.group].concepts.splice(from.concept, 1);
    const at = from.group === group && from.concept < concept ? concept - 1 : concept;

    next[group].concepts.splice(at, 0, item);
    onChange(next);
  };

  return (
    <div className='flex flex-col'>
      {groups.map((group, g) => (
        <section key={group.id} aria-label={group.name} className='flex flex-col'>
          <header className='flex items-baseline gap-2.5 pt-3.5 pb-1.5'>
            <span className='font-code t-small text-gold'>{String(g + 1).padStart(2, '0')}</span>
            <div className='cost-text cost-group min-w-0 flex-1'>
              <Input
                name={`${group.id}-name`}
                value={group.name}
                setValue={name => setGroup(g, { ...group, name })}
                placeholder='Rubro'
              />
            </div>
            {aside === 'count' ? (
              <span className='font-code t-small text-smoke'>
                {plural(group.concepts.length, 'concepto', 'conceptos')}
              </span>
            ) : (
              <span className='t-label font-semibold text-foreground'>{formatMoney(groupTotal(group))}</span>
            )}
            <RowMenu
              id={`${group.id}-menu`}
              label={`Opciones de ${group.name}`}
              items={[
                {
                  label: 'Nombre para el PDF…',
                  onClick: () => setPdfText({ group: g, concept: null, value: group.clientName ?? '' }),
                },
                { label: 'Subir rubro', disabled: g === 0, onClick: () => onChange(move(groups, g, g - 1)) },
                {
                  label: 'Bajar rubro',
                  disabled: g === groups.length - 1,
                  onClick: () => onChange(move(groups, g, g + 1)),
                },
                {
                  label: 'Eliminar rubro',
                  danger: true,
                  onClick: () => onChange(groups.filter((_, i) => i !== g)),
                },
              ]}
            />
          </header>
          {group.concepts.map((concept, c) => (
            <CostRow
              key={concept.id}
              concept={concept}
              onChange={next =>
                setConcepts(
                  g,
                  group.concepts.map((item, i) => (i === c ? next : item)),
                )
              }
              onDragStart={event => {
                dragged.current = { group: g, concept: c };
                event.dataTransfer.effectAllowed = 'move';

                const row = event.currentTarget.closest('.cost-row');

                if (row) event.dataTransfer.setDragImage(row, 12, 20);
              }}
              onDrop={() => dropAt(g, c)}
              menu={[
                {
                  label: 'Texto para el PDF…',
                  onClick: () => setPdfText({ group: g, concept: c, value: concept.clientText ?? '' }),
                },
                {
                  label: 'Subir',
                  disabled: c === 0,
                  onClick: () => setConcepts(g, move(group.concepts, c, c - 1)),
                },
                {
                  label: 'Bajar',
                  disabled: c === group.concepts.length - 1,
                  onClick: () => setConcepts(g, move(group.concepts, c, c + 1)),
                },
                {
                  label: 'Duplicar',
                  onClick: () =>
                    setConcepts(g, [
                      ...group.concepts.slice(0, c + 1),
                      { ...concept, id: crypto.randomUUID() },
                      ...group.concepts.slice(c + 1),
                    ]),
                },
                {
                  label: 'Eliminar concepto',
                  danger: true,
                  onClick: () =>
                    setConcepts(
                      g,
                      group.concepts.filter((_, i) => i !== c),
                    ),
                },
              ]}
            />
          ))}
          <button
            type='button'
            onClick={() => setConcepts(g, [...group.concepts, newConcept()])}
            onDragOver={event => event.preventDefault()}
            onDrop={event => {
              event.preventDefault();
              dropAt(g, group.concepts.length);
            }}
            className='flex items-center gap-1.5 self-start pt-2.5 pl-[1.375rem] t-caption text-gold hover:underline'
          >
            <LuPlus className='size-[0.8125rem]' /> Agregar concepto
          </button>
        </section>
      ))}
      {addGroup && (
        <button
          type='button'
          onClick={() => onChange([...groups, newGroup()])}
          className='mt-5 flex items-center justify-center gap-2 rounded-md border border-dashed border-border py-2 t-label font-medium text-ash hover:border-ash hover:text-foreground'
        >
          <LuPlus className='size-4' /> Agregar rubro
        </button>
      )}
      {pdfText && (
        <PdfTextDialog target={pdfText} groups={groups} onClose={() => setPdfText(null)} onSave={savePdfText} />
      )}
    </div>
  );
};
