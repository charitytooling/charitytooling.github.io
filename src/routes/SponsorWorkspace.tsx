import { useState } from 'react';
import { useLocation, useParams, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/auth/AuthProvider';
import { useActiveCharity } from '@/state/activeCharity';
import { useStickyCustomer } from '@/state/stickyCustomer';
import { ContactEdits } from './contact/ContactEdits';
import { ContactPage } from './Contact';
import { UpdatePage } from './Update';

// Both routes render this same component. Keep the visited forms only for
// this rep, charity and sponsor. In particular, don't mount Update eagerly:
// opening an empty Contacts section there can seed a primary contact.
export function SponsorWorkspacePage() {
  const { user } = useAuth();
  const { activeCharityId } = useActiveCharity();
  const { pathname } = useLocation();
  const { id } = useParams();
  const [params] = useSearchParams();
  const sticky = useStickyCustomer();
  const updating = pathname === '/update' || pathname === '/update/';
  const sponsor = updating ? params.get('id') || sticky : id;
  return <SponsorForms key={JSON.stringify([user?.id, activeCharityId, sponsor])}
    updating={updating} sponsor={sponsor ?? undefined} />;
}

function SponsorForms({ updating, sponsor }: { updating: boolean; sponsor?: string }) {
  const [both, setBoth] = useState(false);
  const [first] = useState(updating);
  if (!both && first !== updating) setBoth(true);
  return (
    <ContactEdits sponsor={sponsor}>
      <div hidden={updating}>
        {(!updating || both) && <ContactPage id={sponsor} hidden={updating} />}
      </div>
      <div hidden={!updating}>
        {(updating || both) && <UpdatePage hiddenFor={!updating ? sponsor : undefined} />}
      </div>
    </ContactEdits>
  );
}
