import { Button, Typography } from 'polpo/components';
import { useId, useState, type ReactNode } from 'react';
import { FormProvider, useForm, type FieldValues } from 'react-hook-form';
import { LuCheck, LuSave } from 'react-icons/lu';

import { useChangedFields } from '../use-changed-fields';

type Props<T extends FieldValues> = {
  defaultValues: T;
  onSubmit: (changed: Partial<T>) => Promise<void>;
  children: ReactNode;
  /**
   * `stack` (the inspector in 01): fields, then "Guardar en Sanity" and "Descartar".
   * `card` (02 · Detalle de la foto): `aside` and the fields side by side, then a footer with the count of
   * unsaved changes, "Descartar" and "Guardar en Sanity".
   */
  layout?: 'stack' | 'card';
  /** Shown left of the fields in the `card` layout. It is outside the <form>: its buttons never submit it. */
  aside?: ReactNode;
};

export const required = {
  required: 'No puede quedar vacío',
  validate: (v: string) => v.trim() !== '' || 'No puede quedar vacío',
};

/**
 * A form that saves only the fields that changed (see useChangedFields). `onSubmit` gets the changed values,
 * trimmed; the form then resets to the saved values.
 */
export const EditForm = <T extends FieldValues>({
  defaultValues,
  onSubmit,
  children,
  layout = 'stack',
  aside,
}: Props<T>) => {
  const id = useId();
  const methods = useForm<T>({ defaultValues: defaultValues as never });
  const [error, setError] = useState<string | null>(null);
  const { isSubmitting } = methods.formState;
  const { isDirty, changed: changedFields } = useChangedFields(methods);

  const submit = methods.handleSubmit(async values => {
    setError(null);

    const changed = Object.fromEntries(
      changedFields.map(name => [name, typeof values[name] === 'string' ? values[name].trim() : values[name]]),
    ) as Partial<T>;

    try {
      await onSubmit(changed);
      methods.reset(values);
    } catch (e) {
      setError((e as Error).message);
    }
  });

  const errorText = error && (
    <Typography variant='small' noPadding className='text-alert-500'>
      {error}
    </Typography>
  );

  const discard = (
    <Button
      color='primary'
      type='button'
      variant='text'
      size='small'
      disabled={!isDirty || isSubmitting}
      onClick={() => methods.reset()}
    >
      Descartar
    </Button>
  );

  if (layout === 'card') {
    const count = changedFields.length;

    return (
      <FormProvider {...methods}>
        <div className='flex flex-col gap-4'>
          <div className='grid grid-cols-2 items-start gap-6'>
            {aside}
            <form id={id} onSubmit={submit} className='flex min-w-0 flex-col gap-3'>
              {children}
            </form>
          </div>
          {errorText}
          <div className='flex min-h-[2.125rem] items-center gap-2 border-t border-border pt-3.5'>
            <p className='flex min-w-0 flex-1 items-center gap-2 font-code t-small text-ash' aria-live='polite'>
              {isDirty && (
                <>
                  <span aria-hidden className='size-[7px] shrink-0 rounded-full bg-gold' />
                  {count === 1 ? '1 cambio sin guardar' : `${count} cambios sin guardar`}
                </>
              )}
            </p>
            {discard}
            <Button type='submit' form={id} color='primary' size='small' disabled={!isDirty} isLoading={isSubmitting}>
              <LuCheck /> Guardar en Sanity
            </Button>
          </div>
        </div>
      </FormProvider>
    );
  }

  return (
    <FormProvider {...methods}>
      <form onSubmit={submit} className='flex flex-col gap-4'>
        {children}
        {errorText}
        <div className='flex gap-2'>
          <Button type='submit' color='primary' size='small' disabled={!isDirty} isLoading={isSubmitting}>
            <LuSave /> Guardar en Sanity
          </Button>
          {discard}
        </div>
      </form>
    </FormProvider>
  );
};
