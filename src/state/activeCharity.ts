import { useEffect, useState } from 'react';
import { useMyCharities } from './charities';

const STORAGE_KEY = 'ct.activeCharityId';

function readInitial(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function useActiveCharity() {
  const { data: charities } = useMyCharities();
  const [chosen, setChosen] = useState<string | null>(readInitial);

  // The charity in view: the remembered one while it is still one of the
  // user's, otherwise the first of theirs. It is worked out here, while the
  // page is drawn, and not only in the effect below. Nothing is remembered
  // until someone picks a charity in the top bar, so for most people every
  // page used to be drawn once with no charity before the effect supplied it.
  // On the Ledger that first draw was an empty list, and an iPhone coming Back
  // from a sponsor fixed its place in the list against that short page, so it
  // landed at the top (card #18).
  const first = charities?.[0]?.id ?? null;
  const valid = !!chosen && !!charities?.some((c) => c.id === chosen);
  const activeCharityId = first && !valid ? first : chosen;

  // Keep that first charity for as long as this page is up, so a charity
  // added later that sorts ahead of it does not change the one in view.
  useEffect(() => {
    if (first && !valid) setChosen(first);
  }, [first, valid]);

  function setActiveCharityId(id: string | null) {
    setChosen(id);
    try {
      if (id) localStorage.setItem(STORAGE_KEY, id);
      else localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
  }

  return { activeCharityId, setActiveCharityId };
}
