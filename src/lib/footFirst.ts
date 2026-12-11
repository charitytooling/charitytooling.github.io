import { useEffect, useState } from 'react';

// Card #23, carriage 5: a sponsor's conversation with its newest line at the
// foot and the composer resting there, as in a messaging app.
//
// It is how the page is for everyone, at the owner's word on 2026-12-11,
// after three looks on an iPhone simulator. It was built behind a switch
// kept on the device, and the switch stays as the way back: `?foot=0` in a
// sponsor's address gives that device the page as it was (the composer
// first, History newest first), and `?foot=1` puts it back.
const KEY = 'ct.conversation.foot';

// What the device has kept: off only where it was asked for.
function kept(): boolean {
  try {
    return typeof localStorage === 'undefined' || localStorage.getItem(KEY) !== '0';
  } catch {
    return true;
  }
}

// `asked` is the address's `foot` parameter, or null where it has none.
export function useFootFirst(asked: string | null): boolean {
  const said = asked === '1' ? true : asked === '0' ? false : null;
  const [on, setOn] = useState<boolean>(() => said ?? kept());
  useEffect(() => {
    if (said === null) return;
    try {
      if (said) localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, '0');
    } catch {
      // A browser that keeps nothing still shows what the address asked for.
    }
    setOn(said);
  }, [said]);
  return on;
}
