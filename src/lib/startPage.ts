// Only the ordinary home page uses this device preference. Invitations,
// sponsor links and other explicit destinations retain their original routes.
function key(user: string) {
  return 'ct.startPage.' + user;
}

export function startPage(user: string) {
  try {
    if (user && localStorage.getItem(key(user)) === 'today') return '/today';
  } catch {
    // A private browser may block storage.
  }
  return '/ledger';
}

export function setStartToday(user: string, enabled: boolean) {
  if (!user) return false;
  try {
    if (enabled) localStorage.setItem(key(user), 'today');
    else localStorage.removeItem(key(user));
    return (startPage(user) === '/today') === enabled;
  } catch {
    return false;
  }
}
