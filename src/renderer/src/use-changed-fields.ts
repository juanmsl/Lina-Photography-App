import { useWatch, type FieldValues, type UseFormReturn } from 'react-hook-form';

const comparable = (value: unknown) =>
  value === null || value === undefined || typeof value !== 'object' ? String(value ?? '') : JSON.stringify(value);

/**
 * The fields whose value differs from the form's defaults.
 *
 * Polpo's `*.Controller` inputs store what the user types with
 * `setValue(name, value)` and no `shouldDirty`, so react-hook-form's
 * `formState.isDirty` and `dirtyFields` never change and a "Guardar" button
 * bound to them stays disabled. This compares the watched values with the
 * defaults (which `reset` updates) instead.
 */
export const useChangedFields = <T extends FieldValues>({ control, formState }: UseFormReturn<T>) => {
  const values = useWatch({ control }) as Record<string, unknown>;
  const defaults = (formState.defaultValues ?? {}) as Record<string, unknown>;
  const changed = Object.keys(values).filter(name => comparable(values[name]) !== comparable(defaults[name]));

  return { changed: changed as Array<keyof T & string>, isDirty: changed.length > 0 };
};
