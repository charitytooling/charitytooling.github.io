// Accept one bracketed internet Message-ID only. Gmail and delivery service
// identifiers are opaque and must never be used as mail headers.
export function replyMessageId(id: string | null | undefined): string | null {
  if (typeof id !== 'string' || id.length > 900 || /[\r\n]/.test(id)) return null;
  const value = id.trim();
  return /^<[a-z0-9!#$%&'*+/=?^_`{|}~.-]+@[a-z0-9.-]+>$/i.test(value) && !value.includes('..') &&
    !/[<@]\.|\.[@>]/.test(value) ? value : null;
}

export function replySubject(subject: string | null | undefined): string | null {
  if (typeof subject !== 'string' || /[\u0000-\u001f\u007f]/.test(subject)) return null;
  const value = subject.trim();
  if (!value) return null;
  return /^re:/i.test(value) ? value : 'Re: ' + value;
}
