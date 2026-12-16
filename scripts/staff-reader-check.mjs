import assert from 'node:assert/strict';
import { build } from 'esbuild';

async function load(entry) {
  const js=await build({entryPoints:['supabase/functions/staff-reader/'+entry+'.ts'],bundle:true,format:'esm',write:false});
  return import('data:text/javascript;base64,'+Buffer.from(js.outputFiles[0].contents).toString('base64'));
}
const {check, matchPage}=await load('reader');
const job={ ticket:'sample',domain:'example.test',source_url:'https://www.example.test/team',person:'Alex Cruz',title:'Director of Grants' };
const card='<article><b>Alex Cruz</b> Director of Grants <a href="mailto:alex@example.test">Email</a></article>';
assert.equal(matchPage(job,card).email,'alex@example.test');
for (const page of [card.replace('alex@','info@'),card.replace('alex@','jamie@'),card.replace('example.test','fake.test'),
  card.replace('Grants','Communications'),card.replace('<a href','</article><article><a href'),card+card.replace('alex@','acruz@'),
  '<script>'+card+'</script>',card.replace('Email','Email cruz@example.test')])
  assert.equal(matchPage(job,page).outcome,'no_match',page);
const deny=async (url, init) => {
  assert.equal(url.pathname,'/robots.txt');
  assert.equal(init.redirect,'error');
  return new Response('User-agent: *\nDisallow: /team');
};
assert.equal((await check(job,deny)).outcome,'unavailable');
assert.equal((await check({...job,source_url:'https://other.test/team'},()=>assert.fail())).outcome,'unavailable');

let serve, calls=0, reports=0, reads=0;
globalThis.Deno={ serve:fn=>{serve=fn;},env:{get:key=>key==='SUPABASE_URL'?'https://project.test':'fixture'} };
globalThis.fetch=async (url,init)=>{
  if (url instanceof URL) {
    assert.equal(url.hostname,'www.example.test');
    assert.equal(init.headers.Authorization,undefined);
    reads++;
    return url.pathname==='/robots.txt'?new Response('',{status:404}):new Response(card,{headers:{'content-type':'text/html'}});
  }
  assert.equal(init.headers.apikey,'fixture');
  if (init.headers.Authorization === 'Bearer sample-user') {
    assert.deepEqual(JSON.parse(init.body),{team:null});
    return Response.json({message:'Membership required'},{status:400});
  }
  assert.equal(init.headers.Authorization,'Bearer scheduler-fixture');
  if (url.endsWith('/claim_research')) return Response.json(++calls===1?job:null);
  assert.equal(JSON.parse(init.body).result.email,'alex@example.test');
  reports++;
  return Response.json('found');
};
await load('index');
assert.equal((await serve(new Request('https://project.test'))).status,403);
assert.equal((await serve(new Request('https://project.test',{method:'POST',headers:{Authorization:'Bearer sample-user'}}))).status,403);
assert.equal(reads,0);
assert.equal(calls,0);
const response=await serve(new Request('https://project.test',{method:'POST',headers:{Authorization:'Bearer scheduler-fixture'}}));
assert.deepEqual(await response.json(),{checked:1,suggested:1});
assert.equal(reports,1);
assert.equal(reads,2);
console.log('Professional source, conflicting evidence, opt-out, service-only run and review handoff passed.');
