import { lazy, Suspense, useState, type ComponentType, type LazyExoticComponent } from 'react';

type Retry = { retry: () => void };

// Each route owns its loading UI, so navigation and the active call stay mounted.
// Cache only code. React.lazy remembers a rejection, so discard a failed attempt
// for both the retry button and the next visit to this route.
export function deferredPage(label: string, load: () => Promise<ComponentType<Retry>>) {
  let cached: LazyExoticComponent<ComponentType<Retry>> | undefined;

  function Unavailable({ retry }: Retry) {
    return (
      <div className="mx-auto max-w-md px-4 py-6 space-y-3">
        <p role="alert">Couldn’t open {label}. Check your connection and try again.</p>
        <button type="button" className="btn-primary min-h-11" onClick={retry}>Try again</button>
        <p className="text-sm">If this keeps happening, save any unfinished work before reopening the app.</p>
      </div>
    );
  }

  function getPage() {
    return cached ??= lazy<ComponentType<Retry>>(async () => {
      try {
        return { default: await load() };
      } catch {
        cached = undefined;
        return { default: Unavailable };
      }
    });
  }

  return function DeferredPage() {
    const [Page, setPage] = useState(getPage);
    return (
      <Suspense fallback={<p role="status" className="px-4 py-6">Loading {label}…</p>}>
        <Page retry={() => setPage(getPage)} />
      </Suspense>
    );
  };
}
