// Hands a file made in the browser to the person: a download where the
// browser has one, the share sheet in the app on a phone's Home Screen.
//
// The installed app has no address bar and no downloads list. A plain
// download there opens the file over the app with no way back, so it goes to
// the share sheet instead ("Save to Files", Mail, a spreadsheet app).

// Whether the page runs as the app on a phone's Home Screen. Exported for a
// file that takes a while to gather: the share sheet opens only straight from
// a press, so there the person presses once more to save it.
export function isInstalledApp(): boolean {
  try {
    return (
      window.matchMedia?.('(display-mode: standalone)').matches === true ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true
    );
  } catch {
    return false;
  }
}

function saveWithLink(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  // Defer revoke; Safari sometimes cancels the download if we revoke too soon.
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

export async function downloadText(name: string, text: string, type = 'text/csv'): Promise<void> {
  const blob = new Blob([text], { type: `${type};charset=utf-8` });
  if (isInstalledApp() && typeof navigator.share === 'function' && typeof File === 'function') {
    try {
      const file = new File([blob], name, { type });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: name });
        return;
      }
    } catch (e) {
      // The person closed the sheet: that is their answer, not a failure.
      if ((e as { name?: string })?.name === 'AbortError') return;
      // Anything else falls through to the plain download.
    }
  }
  saveWithLink(blob, name);
}
