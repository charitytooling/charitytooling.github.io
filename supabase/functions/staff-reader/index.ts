import { check, type Job } from './reader.ts';

// Only the existing project scheduler can run this. Never accept a target URL
// from a request or pass internal headers to the public page reader.
Deno.serve(async (request: Request) => {
  // Use the caller's verified identity all the way to the database. A null
  // team is reserved for the service role. The reader cannot elevate a user.
  const authorization = request.headers.get('authorization');
  const projectKey = Deno.env.get('SUPABASE_ANON_KEY');
  if (request.method !== 'POST' || !authorization?.startsWith('Bearer ') || !projectKey)
    return new Response('Forbidden', { status:403 });

  async function rpc(name: string, args: Record<string, unknown>) {
    const res=await fetch(Deno.env.get('SUPABASE_URL')+'/rest/v1/rpc/'+name, {
      method:'POST', redirect:'error', signal:AbortSignal.timeout(6500),
      headers:{ apikey:projectKey!, Authorization:authorization!, 'Content-Type':'application/json' },
      body:JSON.stringify(args),
    });
    if (res.status===401 || res.status===403) throw new Error('Forbidden');
    if (!res.ok) {
      const err=await res.json().catch(() => null);
      if (err?.message==='Membership required') throw new Error('Forbidden');
      throw new Error('Queue operation failed');
    }
    const text=await res.text();
    return text ? JSON.parse(text) : null;
  }

  let checked=0, suggested=0;
  try {
    for (let i=0;i<2;i++) {
      const job: Job | null=await rpc('claim_research',{ team:null });
      if (!job) break;
      const result=await check(job);
      const outcome=await rpc('finish_research',{ ticket:job.ticket, result });
      checked++;
      if (outcome==='found') suggested++;
    }
    return Response.json({ checked,suggested });
  } catch (error) {
    if (error instanceof Error && error.message==='Forbidden') return new Response('Forbidden', { status:403 });
    // An interrupted reservation becomes available again after 30 minutes.
    return Response.json({ checked,suggested, error:'Research interrupted' },{status:503});
  }
});
