/** Progresso das conquistas do terminal (puro; quem salva é o chamador). */
export interface UnlockResult {
  isNew: boolean;
  count: number;
  total: number;
  done: boolean;
}

export function createProgress(ids: string[], saved: string[] = []) {
  const got = new Set(saved.filter((id) => ids.includes(id)));
  const state = (isNew: boolean): UnlockResult => ({ isNew, count: got.size, total: ids.length, done: got.size === ids.length });
  return {
    unlock(id: string): UnlockResult {
      if (!ids.includes(id) || got.has(id)) return state(false);
      got.add(id);
      return state(true);
    },
    has: (id: string) => got.has(id),
    count: () => got.size,
    list: () => ids.filter((id) => got.has(id)),
  };
}

export const ACH_STORE = 'andrey.dev:achievements';

/** Grava uma conquista no localStorage (usado fora do terminal). Devolve true se era nova. */
export function saveUnlock(id: string, store: Pick<Storage, 'getItem' | 'setItem'> = localStorage): boolean {
  try {
    const raw = JSON.parse(store.getItem(ACH_STORE) ?? '[]');
    const list: string[] = Array.isArray(raw) ? raw.filter((x) => typeof x === 'string') : [];
    if (list.includes(id)) return false;
    store.setItem(ACH_STORE, JSON.stringify([...list, id]));
    return true;
  } catch {
    return false;
  }
}
