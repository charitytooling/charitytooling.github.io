import { check, type Job } from './reader.ts';

// Only the existing project scheduler can run this. Never accept a target URL
// from a request or pass internal headers to the public page reader.
Deno.serve(async (request: Request) => {
  const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (request.method !== 'POST' || !service || request.headers.get('authorization') !== 'Bearer ' + service)
    return new Response('Forbidden', { status:403 });

  async function rpc(name: string, args: Record<string, unknown>) {
    const res=await fetch(Deno.env.get('SUPABASE_URL')+'/rest/v1/rpc/'+name, {
      method:'POST', redirect:'error', signal:AbortSignal.timeout(6500),
      headers:{ apikey:service!, Authorization:'Bearer '+service, 'Content-Type':'application/json' },
      body:JSON.stringify(args),
    });
    if (!res.ok) throw new Error('Queue operation failed');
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
  } catch {
    // An interrupted reservation becomes available again after 30 minutes.
    return Response.json({ checked,suggested, error:'Research interrupted' },{status:503});
  }
});
