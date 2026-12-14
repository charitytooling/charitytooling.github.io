import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { watchUpdates, type UpdateHold } from '@/lib/appUpdates';
import { useActiveCall } from '@/state/phone';
import { useTalk, useTalkStarting } from '@/state/talk';

const waiting = {
  call: 'After your call',
  saving: 'Waiting for saves',
  editing: 'After editing',
  offline: 'When back online',
};

export function AppUpdate() {
  const query = useQueryClient();
  const active = useActiveCall();
  const starting = useTalkStarting();
  const talk = useTalk();
  const onCall = useRef(false);
  useLayoutEffect(() => {
    onCall.current = !!(starting || talk || (active && !active.over));
  }, [starting, talk, active]);

  const [status, setStatus] = useState<UpdateHold | 'current'>('current');
  const watcher = useRef<ReturnType<typeof watchUpdates>>();
  useEffect(() => {
    const updates = watchUpdates(
      () => onCall.current ? 'call' : query.isMutating() ? 'saving' : null,
      (ready, hold) => setStatus(ready ? hold : 'current'),
    );
    watcher.current = updates;
    return () => updates?.stop();
  }, [query]);

  if (status === 'current' || status === 'dialog') return null;
  return (
    <div className="bg-blue-50 text-blue-950 dark:bg-blue-950 dark:text-blue-100" data-walk-hold>
      <div className="mx-auto flex min-h-11 max-w-3xl items-center justify-between gap-2 px-4 text-sm">
        <span role="status">An update is ready.</span>
        {status ? <span className="text-xs">{waiting[status]}</span> : (
          <button type="button" className="min-h-11 font-semibold underline underline-offset-2"
            onClick={() => watcher.current?.now()}>Update now</button>
        )}
      </div>
    </div>
  );
}
