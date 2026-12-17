import { Button } from 'polpo/components';
import { LuPlus } from 'react-icons/lu';

import { formatMoney, groupTotal } from '../../../../shared/quote-math';
import { CostGroupsEditor, newGroup } from '../costs/CostGroupsEditor';
import { InfoRow, InfoSection } from '../parts';

import { BigFigure } from './parts';

import type { CostGroup } from '../../../../shared/quotes';

type Props = { groups: Array<CostGroup>; onChange: (groups: Array<CostGroup>) => void };

/**
 * Figma 05 · Nuevo presupuesto — 3 Costos: this quote's rubros and concepts (its own copy: Tarifas does not
 * change), with the same rows as Tarifas and each rubro's subtotal.
 */
export const CostsStep = ({ groups, onChange }: Props) => (
  <div className='flex flex-col'>
    <div
      role='row'
      className='flex items-center border-b border-border pb-2 font-code text-[0.625rem] tracking-[0.08em] text-smoke uppercase'
    >
      <span className='w-[15.875rem] shrink-0 pl-[1.375rem]'>Concepto</span>
      <span className='w-23 shrink-0 text-center'>Cantidad</span>
      <span className='w-[5.125rem] shrink-0 pl-2.5'>Unidad</span>
      <span className='w-28 shrink-0 pr-2.5 text-right'>Valor unit.</span>
      <span className='min-w-0 flex-1 pr-[2.125rem] text-right'>Subtotal</span>
    </div>
    {groups.length ? (
      <CostGroupsEditor groups={groups} onChange={onChange} aside='total' addGroup={false} />
    ) : (
      <p className='pt-6 t-body text-ash'>
        Todavía no hay conceptos. Agrega un rubro (por ejemplo, Equipo humano) desde la derecha y sus conceptos con lo
        que cuesta cada uno.
      </p>
    )}
  </div>
);

/** Step 3's inspector: the cost of each rubro, the direct cost and "Agregar rubro". */
export const CostsInspector = ({ groups, onChange }: Props) => {
  const directCost = groups.reduce((sum, group) => sum + groupTotal(group), 0);

  return (
    <>
      {groups.length > 0 && (
        <InfoSection label='Costo por rubro'>
          {groups.map(group => (
            <InfoRow key={group.id} label={group.name} value={formatMoney(groupTotal(group))} />
          ))}
        </InfoSection>
      )}
      <BigFigure
        label='Costo directo'
        value={formatMoney(directCost)}
        note='Imprevistos, margen y anticipo van en el siguiente paso. Estos cambios no tocan tus tarifas.'
      />
      <Button
        color='primary'
        variant='outlined'
        size='small'
        fullWidth
        onClick={() => onChange([...groups, newGroup()])}
      >
        <LuPlus /> Agregar rubro
      </Button>
    </>
  );
};
