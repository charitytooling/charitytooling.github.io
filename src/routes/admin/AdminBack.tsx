import { Link } from 'react-router-dom';

export function AdminBack({ platform = false }: { platform?: boolean }) {
  return (
    <Link to={platform ? '/admin' : '/settings'}
      className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-accent hover:underline dark:text-blue-300">
      <span aria-hidden="true">‹</span>
      {platform ? 'Platform tools' : 'Settings'}
    </Link>
  );
}
