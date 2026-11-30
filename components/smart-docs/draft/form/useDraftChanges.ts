import { useLayoutEffect, useState } from 'react';
import type { Dispatch, RefObject, SetStateAction } from 'react';

export function useDraftChanges(
  fields: readonly unknown[],
  draftEdit: symbol | null,
  setDraftEdit: Dispatch<SetStateAction<symbol | null>>,
  onDraftChanges?: (hasChanges: boolean) => void,
  dirtyRef?: RefObject<boolean>,
) {
  // Numeric inputs can load as numbers and return the same value as a string.
  const snapshot = JSON.stringify(fields, (_key, value: unknown) =>
    typeof value === 'number' ? String(value) : value,
  );
  const [baseline, setBaseline] = useState(snapshot);

  // Until the user edits, follow the form's initial values as they hydrate.
  if (draftEdit === null && snapshot !== baseline) {
    setBaseline(snapshot);
  }

  const hasDraftChanges = draftEdit !== null && snapshot !== baseline;
  useLayoutEffect(() => {
    if (dirtyRef) dirtyRef.current = hasDraftChanges;
    onDraftChanges?.(hasDraftChanges);
  }, [baseline, dirtyRef, hasDraftChanges, onDraftChanges]);

  const markDraftSaved = () => {
    // Use the snapshot from the save handler's render so edits during a save stay eligible to save.
    setBaseline(snapshot);
    setDraftEdit((current) => current === draftEdit ? null : current);
  };

  return { hasDraftChanges, markDraftSaved };
}
