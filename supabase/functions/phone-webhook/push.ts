// A push message from phone-webhook (card #7, step 2: a missed call).
//
// It is sent the way send-push sends one, with the same keys, and kept here
// so that no other function has to change. The library is loaded only when
// a push is sent: a call is never held up, or lost, for a push.

// deno-lint-ignore no-explicit-any
type Service = any;

export async function sendPush(
  svc: Service,
  userIds: string[],
  message: { title: string; body: string; url: string },
): Promise<number> {
  const ids = [...new Set(userIds.filter(Boolean))];
  if (ids.length === 0) return 0;
  // deno-lint-ignore no-explicit-any
  const env = (globalThis as any).Deno?.env;
  const publicKey = env?.get('VAPID_PUBLIC_KEY');
  const privateKey = env?.get('VAPID_PRIVATE_KEY');
  if (!publicKey || !privateKey) return 0;

  const { data: subs } = await svc.from('push_subscriptions').select('endpoint, p256dh, auth').in('user_id', ids);
  if (!subs || subs.length === 0) return 0;

  const webpush = (await import('npm:web-push@3.6.7')).default;
  webpush.setVapidDetails(env.get('VAPID_SUBJECT') ?? 'mailto:noreply@charitytooling.com', publicKey, privateKey);
  const payload = JSON.stringify(message);

  let delivered = 0;
  const expired: string[] = [];
  await Promise.all(
    // deno-lint-ignore no-explicit-any
    subs.map(async (s: any) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload);
        delivered += 1;
      } catch (err) {
        const code = (err as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) expired.push(s.endpoint);
      }
    }),
  );
  if (expired.length) await svc.from('push_subscriptions').delete().in('endpoint', expired);
  return delivered;
}
