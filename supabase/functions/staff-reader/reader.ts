// Recheck a previously published name and role. Never generate addresses.
export interface Job {
  ticket: string;
  source_url: string;
  domain: string;
  person: string;
  title: string;
}
const none = { outcome: 'no_match' };
const unavailable = { outcome: 'unavailable' };
const normalize = (value: string) => value.replace(/\s+/g, ' ').trim().toLowerCase();

export function matchPage(job: Job, html: string) {
  const name = normalize(job.person);
  const role = normalize(job.title);
  if (!name.includes(' ') || !role || !/(donor|philanthrop|grant|program|president|executive|ceo|community|partnership|development)/.test(role)) return none;
  const visible = html.replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|template|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<a\b[^>]*\bhref=["']mailto:([^?"'\s]+)[^"']*["'][^>]*>/gi, ' $1 ')
    .replace(/<\/(?:article|li|tr|section)>/gi, '\n')
    .replace(/<[^>]*>/g, ' ').replace(/&nbsp;|&#160;/gi, ' ').replace(/&amp;/gi, '&');
  const hits = new Map<string,string>();
  const parts = name.split(' ').filter(part => part.length>=3);
  for (const paragraph of visible.split(/\n/)) {
    const text = paragraph.replace(/\s+/g, ' ').trim();
    if (text.length > 480) continue;
    const folded = text.toLowerCase();
    if (!folded.includes(name) || !folded.includes(role)) continue;
    const addresses = new Set(folded.match(/[a-z0-9._%+'-]+@[a-z0-9.-]+\.[a-z]{2,}/g) ?? []);
    if (addresses.size !== 1) continue;
    const [email] = addresses;
    const [local,domain] = email.split('@');
    if (domain!==job.domain || !parts.some(part => local.includes(part))) continue;
    if (/^(info|general|office|grants?|contact|donors?|support|giving|admin|team|staff|hello|mail|foundation|no-?reply)([._+-]|$)/.test(local)) continue;
    hits.set(email, text);
  }
  if (hits.size !== 1) return none;
  const [[email, evidence]] = hits;
  return { outcome:'found', name:job.person, title:job.title, email, source_url:job.source_url, evidence };
}

async function read(url: URL, limit: number, signal: AbortSignal, fetcher: typeof fetch, robots = false) {
  const response = await fetcher(url, {
    redirect: 'error', credentials: 'omit', signal,
    headers: { 'User-Agent': 'CharityToolingResearch/1.0 (+https://charitytooling.com/)' },
  });
  if (robots && response.status===404) return '';
  if (!response.ok || !response.body || (!robots && !response.headers.get('content-type')?.includes('text/html'))) {
    await response.body?.cancel();
    throw new Error('Page unavailable');
  }
  const stream=response.body.getReader();
  const decoder=new TextDecoder();
  let bytes=0, s='';
  try {
    while(true) {
      const part=await stream.read();
      if (part.done) return s+decoder.decode();
      bytes+=part.value.byteLength;
      if (bytes>limit) throw new Error('Page too large');
      s+=decoder.decode(part.value,{stream:true});
    }
  } finally { await stream.cancel(); }
}

export async function check(job: Job, fetcher: typeof fetch = fetch) {
  try {
    const url = new URL(job.source_url);
    if (!/^https:\/\/[a-z0-9.-]+\/[a-z0-9_./~-]*$/i.test(job.source_url)
        || url.hostname.replace(/^www\./,'')!==job.domain || !/\.[a-z]{2,}$/.test(url.hostname)
        || /\.(local|localhost|internal|invalid|home|lan)$/i.test(url.hostname)) return unavailable;
    const signal=AbortSignal.timeout(6500);
    const policy=await read(new URL('/robots.txt',url),65536,signal,fetcher,true);
    // Honor even ambiguous restrictions. No redirects, login or linked pages.
    for (const line of policy.split('\n')) {
      const rule=line.split('#')[0].trim().match(/^disallow:\s*(\S+)/i)?.[1];
      if (rule && url.pathname.startsWith(rule.split('*')[0].replace(/\$$/,''))) return unavailable;
    }
    return matchPage(job,await read(url,800000,signal,fetcher));
  } catch { return unavailable; }
}
