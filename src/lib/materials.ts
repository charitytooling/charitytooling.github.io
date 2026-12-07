// Materials (card #7, step 3): the charity's library of things a rep sends to
// a sponsor. A material is a pasted link or an uploaded file. Labels and small
// pure helpers, free of React and Supabase.

export type MaterialKind = 'link' | 'file';
export type LinkAccess = 'open' | 'sign_in';

export type Material = {
  id: string;
  charity_id: string;
  title: string;
  kind: MaterialKind;
  url: string | null;
  link_access: LinkAccess | null;
  link_checked_at: string | null;
  storage_path: string | null;
  file_name: string | null;
  mime_type: string | null;
  size_bytes: number | null;
  created_by: string | null;
  created_at: string;
};

// The bucket takes ten megabytes a file. One email carries fifteen in all, so
// it stays well inside what the mail service accepts once the files are
// encoded.
export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_EMAIL_ATTACH_BYTES = 15 * 1024 * 1024;
export const MAX_TITLE = 120;

export function formatBytes(n: number | null | undefined): string {
  if (!n || n <= 0) return '';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  const mb = n / (1024 * 1024);
  return `${mb >= 10 ? Math.round(mb) : Math.round(mb * 10) / 10} MB`;
}

// A pasted link as the database will accept it, or the reason it will not.
export function cleanLink(raw: string): { ok: true; url: string } | { ok: false; reason: string } {
  const text = raw.trim();
  if (!text) return { ok: false, reason: 'Paste the link first.' };
  let u: URL;
  try {
    u = new URL(text);
  } catch {
    return { ok: false, reason: 'That is not a full link. It should start with https://' };
  }
  if (u.protocol !== 'https:') return { ok: false, reason: 'The link must start with https://' };
  if (text.length > 2000) return { ok: false, reason: 'That link is too long to keep.' };
  if (/\s/.test(text)) return { ok: false, reason: 'A link cannot have a space in it.' };
  return { ok: true, url: text };
}

// What kind of thing a link is, from where it points.
export function linkKindLabel(url: string | null): string {
  if (!url) return 'Link';
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return 'Link';
  }
  const host = u.hostname.toLowerCase();
  if (host === 'docs.google.com') {
    if (u.pathname.startsWith('/document')) return 'Google Doc link';
    if (u.pathname.startsWith('/spreadsheets')) return 'Google Sheet link';
    if (u.pathname.startsWith('/presentation')) return 'Google Slides link';
    if (u.pathname.startsWith('/forms')) return 'Google Form link';
    return 'Google Docs link';
  }
  if (host === 'drive.google.com') return 'Google Drive link';
  return 'Link';
}

export function fileKindLabel(m: Pick<Material, 'file_name' | 'mime_type'>): string {
  const ext = (m.file_name ?? '').split('.').pop()?.toLowerCase() ?? '';
  if (m.mime_type === 'application/pdf' || ext === 'pdf') return 'PDF';
  if ((m.mime_type ?? '').startsWith('image/')) return 'Picture';
  if (ext === 'doc' || ext === 'docx') return 'Word file';
  if (ext === 'xls' || ext === 'xlsx' || ext === 'csv') return 'Spreadsheet';
  if (ext === 'ppt' || ext === 'pptx') return 'Slides';
  return 'File';
}

// The line under a material's title: what it is, and how big.
export function materialKindLine(m: Material): string {
  if (m.kind === 'link') return linkKindLabel(m.url);
  const size = formatBytes(m.size_bytes);
  return size ? `${fileKindLabel(m)} · ${size}` : fileKindLabel(m);
}

// What the last check of a link found. Null when it has not been told.
export function linkAccessLine(m: Material): { text: string; tone: 'ok' | 'warn' } | null {
  if (m.kind !== 'link') return null;
  if (m.link_access === 'open') return { text: 'opens without signing in', tone: 'ok' };
  if (m.link_access === 'sign_in') return { text: 'asks the reader to sign in', tone: 'warn' };
  return null;
}

// The link as the composer's markdown body takes it. A closing bracket in the
// title would end the link early, so it is dropped.
export function markdownLink(title: string, url: string): string {
  const label = title.replace(/[[\]]/g, '').trim() || 'Link';
  return `[${label}](${url})`;
}

// Whether a link material's address is in the message as it stands.
export function bodyHasLink(body: string, url: string | null): boolean {
  return !!url && body.includes(url);
}

// The message with a link added on a line of its own at the end.
export function appendToBody(body: string, addition: string): string {
  const trimmed = body.replace(/\s+$/, '');
  return trimmed ? `${trimmed}\n\n${addition}` : addition;
}

// The message with a link added on a line of its own: above the rep's
// signature when the message ends with it, and at the end otherwise. A link
// under the signature reads as an afterthought, and the rep had to move it.
export function addToMessage(body: string, addition: string, signature = ''): string {
  const trimmed = body.replace(/\s+$/, '');
  const sig = signature.trim();
  if (sig && trimmed.endsWith(sig)) {
    const before = trimmed.slice(0, trimmed.length - sig.length).replace(/\s+$/, '');
    return before ? `${before}\n\n${addition}\n\n${sig}` : `${addition}\n\n${sig}`;
  }
  return appendToBody(body, addition);
}

// A file name that is safe as the last part of a storage path. The name the
// sponsor sees on the attachment is kept apart, as the person wrote it.
export function safeFileName(name: string): string {
  const cleaned = name
    .normalize('NFKD')
    .replace(/[^\w.\- ]+/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(-80);
  return cleaned && cleaned !== '.' && cleaned !== '..' ? cleaned : 'file';
}

// A title to start from when a file is picked: its name without the ending.
export function titleFromFileName(name: string): string {
  const base = name.replace(/\.[A-Za-z0-9]{1,6}$/, '').replace(/[_-]+/g, ' ').trim();
  return (base || name).slice(0, MAX_TITLE);
}

export function totalFileBytes(materials: Material[]): number {
  return materials.reduce((sum, m) => sum + (m.kind === 'file' ? m.size_bytes ?? 0 : 0), 0);
}

// The words for a file that cannot be added to the library.
export function fileRefusal(file: { size: number; name: string }): string | null {
  if (file.size <= 0) return 'That file is empty.';
  if (file.size > MAX_FILE_BYTES) {
    return `That file is ${formatBytes(file.size)}. The library takes files up to ${formatBytes(MAX_FILE_BYTES)}. Share a link to it instead.`;
  }
  return null;
}
