// Use the app's actual receipt renderer and issuance path. Give this bundle
// its own fetch and Deno bindings, so even the final send stays in memory.
import { build } from 'esbuild';

const js = await build({
  entryPoints: ['supabase/functions/_shared/receipt.ts'], bundle: true, write: false, format: 'esm',
  banner: { js: `
    const Deno = { env: { get: name => name === 'RESEND_API_KEY' ? 'standin' : undefined } };
    const fetch = async () => new Response(JSON.stringify({ id: 'simulated' }), { status: 200 });
  ` },
});
const { previewReceipt, issueReceipt, ReceiptRefused, ReceiptNotSent } =
  await import('data:text/javascript;base64,' + Buffer.from(js.outputFiles[0].contents).toString('base64'));

export function receiptPreview(tables, files, newId, user, now) {
  tables.donations ??= [];
  let receipt = 1000 + tables.donations.length;
  const client = {
    rpc: async () => ({ data: 'DEMO-' + (++receipt) }),
    storage: {
      from: (bucket) => ({
        async upload(path, data) {
          files.set(bucket + '/' + path, { bytes: Buffer.from(data), type: 'application/pdf' });
          return { error: null };
        },
        async download(path) {
          const file = files.get(bucket + '/' + path);
          return { data: file && new Blob([file.bytes], { type: file.type }) };
        },
      }),
    },
    from(name) {
      const rows = tables[name];
      let selected = rows;
      let patch;
      function result() {
        if (patch) for (const row of selected) Object.assign(row, patch);
        return { data: selected, error: null };
      }
      return {
        select() { return this; },
        limit(n) { selected = selected.slice(0, n); return this; },
        eq(key, value) { selected = selected.filter((row) => row[key] === value); return this; },
        insert(data) {
          const customer = tables.customers.find((c) => c.id === data.customer_id);
          const row = { id: newId(), created_at: now(), customer, ...data };
          if (name === 'email_log') Object.assign(row, { sent_at: now(), status: 'delivered', resend_id: newId() });
          if (name === 'notes') row.author = tables.profiles[0];
          rows.unshift(row);
          selected = [row];
          return this;
        },
        update(data) { patch = data; return this; },
        async maybeSingle() { return { data: result().data[0] ?? null, error: null }; },
        single() { return this.maybeSingle(); },
        then(resolve, reject) { return Promise.resolve(result()).then(resolve, reject); },
      };
    },
  };
  return async (body, reply) => {
    try {
      if (body.preview) return reply(200, { ok: true, preview: true, ...await previewReceipt({ ...body.preview, client }) });
      return reply(200, { ok: true, ...await issueReceipt({ ...body, client, created_by: user }) });
    } catch (e) {
      if (e instanceof ReceiptRefused) return reply(e.status, { error: e.message });
      if (e instanceof ReceiptNotSent) return reply(e.why === 'no-email' ? 409 : 502, {
        error: 'receipt-not-sent', cause: e.why, reason: e.message, donation_id: e.donation_id, receipt_number: e.receipt_number,
      });
      console.warn('Preview receipt failed', e.message);
      return reply(500, { error: 'preview-failed' });
    }
  };
}
