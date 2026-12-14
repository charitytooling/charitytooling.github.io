// Load Google's own account chooser only on request. Its response goes
// straight to sponsor-mail and is never persisted by the app.
type Identity = {
  initialize(config: {
    client_id: string; nonce: string; auto_select: false;
    callback: (response: { credential?: string }) => void;
  }): void;
  renderButton(parent: HTMLElement, options: Record<string, string>): void;
};
function identity() {
  return (window as Window & { google?: { accounts?: { id?: Identity } } }).google?.accounts?.id;
}
let loading: Promise<Identity> | undefined;
export async function loadMailboxButton(): Promise<Identity> {
  const ready = identity();
  if (ready) return ready;
  if (!loading) {
    loading = new Promise<Identity>((resolve, reject) => {
      const script = document.createElement('script');
      const fail = () => {
        clearTimeout(timeout);
        script.remove();
        reject(new Error('Google unavailable'));
      };
      const timeout = window.setTimeout(fail, 15_000);
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.onerror = fail;
      script.onload = () => {
        clearTimeout(timeout);
        const client = identity();
        if (client) resolve(client);
        else fail();
      };
      document.head.appendChild(script);
    }).catch((err) => { loading = undefined; throw err; });
  }
  return loading;
}
