import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/auth/AuthProvider';
import { supabase } from '@/lib/supabase';

// The agents the signed-in person has approved to act as them (card #15).
//
// An agent connects to mcp.charitytooling.com and its person approves it on
// the screen at #/oauth/consent (see mcp/README.md). Supabase Auth, which is
// the OAuth server, keeps each approval as a "grant" and answers two calls to
// the person themself, with their own sign-in:
//
//   GET    /auth/v1/user/oauth/grants              the grants they gave
//   DELETE /auth/v1/user/oauth/grants?client_id=…  take one back
//
// The sign-in library wraps them as supabase.auth.oauth.listGrants() and
// revokeGrant({ clientId }). Taking a grant back ends that agent's sign-in
// as this person and its way of renewing it; the agent has to ask again.
//
// Nothing here can reach another person's approvals: the server reads whose
// they are from the caller's own token.

export interface ApprovedAgent {
  clientId: string;
  name: string;
  // The site the agent says is its own, as a host, when it gave one.
  site: string | null;
  // When it was approved, as the server wrote it. Null when it did not say.
  approvedAt: string | null;
}

export interface ApprovedAgents {
  // False when the server did not answer the question: the OAuth server is
  // off, or the call failed. The section then stays hidden.
  available: boolean;
  agents: ApprovedAgent[];
}

function str(v: unknown): string | null {
  return typeof v === 'string' && v.trim() !== '' ? v.trim() : null;
}

function hostOf(uri: string | null): string | null {
  if (!uri) return null;
  try {
    const u = new URL(uri);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.host : null;
  } catch {
    return null;
  }
}

// The server's answer, read without trusting its shape. The installed library
// types a grant as { client: { id, name, uri }, scopes, granted_at }; Supabase's
// guide shows { client_id, client_name, created_at }. The OAuth server is in
// beta and nobody has seen this project's answer yet, so both are read. A
// grant with no client id cannot be taken back and is left out.
export function readGrants(data: unknown): ApprovedAgent[] {
  if (!Array.isArray(data)) return [];
  const out: ApprovedAgent[] = [];
  const seen = new Set<string>();
  for (const item of data) {
    if (!item || typeof item !== 'object') continue;
    const g = item as Record<string, unknown>;
    const client = g.client && typeof g.client === 'object' ? (g.client as Record<string, unknown>) : {};
    const clientId = str(client.id) ?? str(client.client_id) ?? str(g.client_id);
    if (!clientId || seen.has(clientId)) continue;
    seen.add(clientId);
    out.push({
      clientId,
      name: str(client.name) ?? str(client.client_name) ?? str(g.client_name) ?? 'An agent with no name',
      site: hostOf(str(client.uri) ?? str(client.client_uri) ?? str(g.client_uri)),
      approvedAt: str(g.granted_at) ?? str(g.created_at),
    });
  }
  // Newest first; those with no date last.
  return out.sort((a, b) => (b.approvedAt ?? '').localeCompare(a.approvedAt ?? ''));
}

export function useApprovedAgents() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['approved_agents', user?.id],
    enabled: !!user,
    queryFn: async (): Promise<ApprovedAgents> => {
      try {
        const { data, error } = await supabase.auth.oauth.listGrants();
        if (error || !Array.isArray(data)) return { available: false, agents: [] };
        return { available: true, agents: readGrants(data) };
      } catch {
        return { available: false, agents: [] };
      }
    },
    // An approval is given on another screen, often in another tab, so look
    // again when this one comes back into view.
    refetchOnWindowFocus: true,
    staleTime: (query) => (query.state.data?.available ? 30_000 : 5 * 60_000),
    retry: false,
  });
}

export function useTakeBackAgent() {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (clientId: string) => {
      const { error } = await supabase.auth.oauth.revokeGrant({ clientId });
      if (error) throw new Error(error.message || 'The server refused.');
    },
    // Ask again either way: after a refusal the list may have moved too.
    onSettled: () => qc.invalidateQueries({ queryKey: ['approved_agents', user?.id] }),
  });
}
