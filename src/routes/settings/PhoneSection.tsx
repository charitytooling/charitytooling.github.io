import { useState } from 'react';
import { useAuth } from '@/auth/AuthProvider';
import { functionRefusal } from '@/lib/edgeFunctions';
import { prettyNumber, refusalWords, usNumber } from '@/lib/phone';
import { useActiveCharity } from '@/state/activeCharity';
import { useMyCharities } from '@/state/charities';
import {
  useForgetPhone,
  useMyRepPhone,
  usePhoneLine,
  usePhoneTables,
  useVerifyCheck,
  useVerifyStart,
} from '@/state/phone';

// Settings, "Your phone" (card #7). A rep saves the phone they answer on and
// proves it once: the charity's line calls it and reads out a six-digit code.
// After that, Call on a sponsor rings this phone first and then connects the
// sponsor from the charity's number.
//
// Shown only once the database has the phone tables. A rep whose charity has
// no line yet is told so, and Call stays their own dialer.
export function PhoneSection() {
  const { user } = useAuth();
  const hasTables = usePhoneTables();
  const { activeCharityId } = useActiveCharity();
  const { data: charities } = useMyCharities();
  const line = usePhoneLine(activeCharityId, hasTables);
  const mine = useMyRepPhone(user?.id ?? null, hasTables);
  const verifyStart = useVerifyStart();
  const verifyCheck = useVerifyCheck();
  const forget = useForgetPhone();

  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  // The number a code was last sent to in this visit.
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [changing, setChanging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!hasTables) return null;

  const charityName = charities?.find((c) => c.id === activeCharityId)?.name ?? 'Your charity';
  const saved = mine.data ?? null;
  const proved = !!saved?.verified_at;
  const awaitingCode = !!saved && (!proved || sentTo !== null);
  const showForm = !saved || changing;

  async function sendCode(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!activeCharityId) return;
    const number = usNumber(phone);
    if (!number) {
      setError(refusalWords('not-us-number'));
      return;
    }
    try {
      const res = await verifyStart.mutateAsync({ charityId: activeCharityId, phone });
      setSentTo(res.phone_number);
      setChanging(false);
      setCode('');
    } catch (err) {
      const refusal = await functionRefusal(err);
      setError(refusalWords(refusal?.error));
    }
  }

  async function checkCode(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await verifyCheck.mutateAsync({ code });
      setSentTo(null);
      setCode('');
      setPhone('');
    } catch (err) {
      const refusal = await functionRefusal(err);
      setError(refusalWords(refusal?.error));
    }
  }

  async function callAgain() {
    setError(null);
    if (!activeCharityId || !saved) return;
    try {
      const res = await verifyStart.mutateAsync({ charityId: activeCharityId, phone: saved.phone_number });
      setSentTo(res.phone_number);
    } catch (err) {
      const refusal = await functionRefusal(err);
      setError(refusalWords(refusal?.error));
    }
  }

  return (
    <section className="card space-y-3">
      <div>
        <h2 className="font-semibold">Your phone</h2>
        <p className="text-xs text-ink-500 dark:text-ink-400">
          {line.data
            ? `Call on a sponsor rings this phone first. When you pick up and press 1, the sponsor is called from ${charityName}'s number, ${prettyNumber(line.data.phone_number)}. The call is recorded, and it files itself in History with a transcript.`
            : `${charityName} has no phone line yet, so Call opens your own dialer.`}
        </p>
      </div>

      {saved && !showForm && (
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-sm font-medium">{prettyNumber(saved.phone_number)}</div>
            <div className={`text-xs ${proved ? 'text-green-700 dark:text-green-500' : 'text-ink-500 dark:text-ink-400'}`}>
              {proved ? 'Proved' : 'Not proved yet'}
            </div>
          </div>
          <div className="flex items-center gap-3 text-xs">
            {line.data && (
              <button
                type="button"
                className="text-accent hover:underline"
                onClick={() => {
                  setChanging(true);
                  setPhone('');
                  setError(null);
                }}
              >
                Change
              </button>
            )}
            <button
              type="button"
              className="text-red-600 hover:underline disabled:opacity-50"
              disabled={forget.isPending}
              onClick={() => {
                setError(null);
                setSentTo(null);
                forget.mutate();
              }}
            >
              Remove
            </button>
          </div>
        </div>
      )}

      {line.data && showForm && (
        <form onSubmit={sendCode} className="space-y-3">
          <div>
            <label className="label" htmlFor="rep-phone">The phone you answer on</label>
            <input
              id="rep-phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="(202) 555-0142"
              className="field"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
            <p className="mt-1 text-xs text-ink-500 dark:text-ink-400">
              A US number. Only you can see it. Sponsors never do: they see {charityName}'s number.
            </p>
          </div>
          <div className="flex gap-2">
            <button type="submit" className="btn-primary flex-1" disabled={verifyStart.isPending || !phone.trim()}>
              {verifyStart.isPending ? 'Calling...' : 'Call me with a code'}
            </button>
            {changing && (
              <button type="button" className="btn-ghost" onClick={() => setChanging(false)}>
                Cancel
              </button>
            )}
          </div>
        </form>
      )}

      {line.data && awaitingCode && !showForm && (
        <form onSubmit={checkCode} className="space-y-3">
          <div>
            <label className="label" htmlFor="rep-phone-code">The six-digit code</label>
            <input
              id="rep-phone-code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              className="field"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            />
            <p className="mt-1 text-xs text-ink-500 dark:text-ink-400">
              {sentTo
                ? `${prettyNumber(sentTo)} is ringing. Pick up and the code is read out twice. It lasts ten minutes.`
                : 'Ask for a call, pick up, and type the code it reads out.'}
            </p>
          </div>
          <div className="flex gap-2">
            <button type="submit" className="btn-primary flex-1" disabled={verifyCheck.isPending || code.length !== 6}>
              {verifyCheck.isPending ? 'Checking...' : 'Prove this phone'}
            </button>
            <button type="button" className="btn-ghost" disabled={verifyStart.isPending} onClick={callAgain}>
              {verifyStart.isPending ? 'Calling...' : sentTo ? 'Call again' : 'Call me'}
            </button>
          </div>
        </form>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}
    </section>
  );
}
