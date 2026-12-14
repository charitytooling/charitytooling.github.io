import { Link } from 'react-router-dom';
import { useCharityFactsColumns } from '@/state/fields';

// Shown where a charity's list is empty (the FAQ, the call script): where the
// standard set is added from (to-do card #8, step 4). An admin gets the link;
// a rep is told whom to ask. Hidden until the fact columns exist, as the
// button itself is.
export function StarterSetPointer({ charityId, isAdmin, what }: { charityId: string; isAdmin: boolean; what: string }) {
  const hasColumns = useCharityFactsColumns();
  if (!hasColumns) return null;
  return (
    <p className="text-xs text-ink-500 dark:text-ink-400">
      {isAdmin ? (
        <>
          Or add the standard {what} in one go, on{' '}
          <Link to={`/admin/charities/${charityId}?section=templates`} className="font-semibold text-accent underline">
            the charity's page
          </Link>
          .
        </>
      ) : (
        <>An admin of the charity can add the standard {what} in one go, on the charity's page.</>
      )}
    </p>
  );
}
