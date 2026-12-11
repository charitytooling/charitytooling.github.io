import { useEffect, useState } from 'react';

// Card #23, carriage 5: a sponsor's conversation with its newest line at the
// foot and the composer resting there, as in a messaging app.
//
// It is the carriage an iPhone may fight (the keyboard, the call bar, where
// the page opens), so it is built behind a switch kept on the device and off
// for everyone until it has been looked at on an iPhone. `?foot=1` in a
// sponsor's address turns it on for that device, `?foot=0` off again. When
// the look is good, the last step is to make `true` what is answered here.
const KEY = 'ct.conversation.foot';

function kept(): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

// `asked` is the address's `foot` parameter, or null where it has none.
export function useFootFirst(asked: string | null): boolean {
  const said = asked === '1' ? true : asked === '0' ? false : null;
  const [on, setOn] = useState<boolean>(() => said ?? kept());
  useEffect(() => {
    if (said === null) return;
    try {
      if (said) localStorage.setItem(KEY, '1');
      else localStorage.removeItem(KEY);
    } catch {
      // A browser that keeps nothing still shows what the address asked for.
    }
    setOn(said);
  }, [said]);
  return on;
}
