import { edgeFunctions } from './edgeFunctions';
import { loadMailboxButton } from './googleMailboxButton';

type Events = {
  choose: () => void;
  reviewing: () => void;
  review: (address: string) => void;
  failed: (error: unknown) => void;
  expired: () => void;
};

// One Google button and its callbacks belong to one Settings visit. Keep the
// proof in memory only until confirmation, cancellation or timeout.
export function startMailboxChoice(charityId: string, host: HTMLElement, events: Events) {
  let active = true;
  let answered = false;
  let nonce = '';
  let proof = '';
  const deadline = Date.now() + 300_000;
  const timer = setTimeout(expire, 300_000);

  function revoke(value: string) {
    // Navigation or logout may prevent delivery. The server also enforces expiry.
    void edgeFunctions.cancelMailbox(charityId, value).catch(() => {});
  }
  function close(cancel = true) {
    if (!active) return;
    active = false;
    clearTimeout(timer);
    host.replaceChildren();
    proof = '';
    if (cancel && nonce) revoke(nonce);
  }
  function expire() {
    if (!active) return;
    close();
    events.expired();
  }
  function current() {
    if (active && Date.now() >= deadline) expire();
    return active;
  }
  function fail(error: unknown) {
    if (!current()) return;
    close();
    events.failed(error);
  }

  async function receive({ credential }: { credential?: string }) {
    if (!current() || answered) return;
    answered = true;
    host.replaceChildren();
    if (!credential) return fail(null);
    events.reviewing();
    try {
      const reply = await edgeFunctions.reviewMailbox(charityId, credential);
      if (!current()) return;
      if (!reply?.ok || !reply.address) throw new Error();
      proof = credential;
      events.review(reply.address);
    } catch (err) { fail(err); }
  }

  async function begin() {
    const client = await loadMailboxButton();
    if (!current()) return;
    const challenge = await edgeFunctions.beginMailbox(charityId);
    if (!challenge?.nonce || !challenge.client_id) throw new Error();
    if (!current()) return revoke(challenge.nonce);
    nonce = challenge.nonce;
    client.initialize({ client_id: challenge.client_id, nonce, auto_select: false, callback: receive });
    events.choose();
    client.renderButton(host, { type: 'standard', size: 'large', text: 'continue_with', theme: 'outline' });
  }
  void begin().catch(fail);
  return {
    cancel: () => close(),
    confirm() {
      if (!current() || !proof) return;
      const credential = proof;
      close(false);
      return edgeFunctions.verifyMailbox(charityId, credential);
    },
  };
}
