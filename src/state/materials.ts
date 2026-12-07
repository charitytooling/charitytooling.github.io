import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { edgeFunctions } from '@/lib/edgeFunctions';
import { supabase } from '@/lib/supabase';
import { safeFileName, type LinkAccess, type Material } from '@/lib/materials';

const BUCKET = 'materials';

// Whether the database has the materials table (the materials migration).
// Until it is yes, every screen shows what it did before.
export function useMaterialsTable(): boolean {
  const q = useQuery({
    queryKey: ['materials_table'],
    queryFn: async (): Promise<boolean> => {
      const { error } = await supabase.from('materials').select('id').limit(1);
      return !error;
    },
    // Once the table exists it stays. While it does not, look again now and
    // then so an open tab picks the migration up without a reload.
    staleTime: (query) => (query.state.data ? Infinity : 5 * 60_000),
    retry: false,
  });
  return q.data === true;
}

// A charity's library, by title.
export function useMaterials(charityId: string | null | undefined, enabled: boolean) {
  return useQuery({
    queryKey: ['materials', charityId],
    enabled: enabled && !!charityId,
    queryFn: async (): Promise<Material[]> => {
      const { data, error } = await supabase
        .from('materials')
        .select('*')
        .eq('charity_id', charityId!)
        .order('title');
      if (error) throw error;
      return (data ?? []) as Material[];
    },
  });
}

// Asks the server whether a link opens for someone who is not signed in. The
// answer is null when it could not be told, and when the check itself is not
// there: a library must not stop working because a check did.
async function checkLink(charityId: string, url: string): Promise<LinkAccess | null> {
  try {
    const res = await edgeFunctions.checkLink({ charity_id: charityId, url });
    return res.access === 'open' || res.access === 'sign_in' ? res.access : null;
  } catch {
    return null;
  }
}

export function useAddLinkMaterial() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (vars: { charityId: string; title: string; url: string }) => {
      const access = await checkLink(vars.charityId, vars.url);
      const { error } = await supabase.from('materials').insert({
        charity_id: vars.charityId,
        title: vars.title.trim(),
        kind: 'link',
        url: vars.url,
        link_access: access,
        link_checked_at: new Date().toISOString(),
      });
      if (error) throw error;
    },
    onSuccess: (_, vars) => qc.invalidateQueries({ queryKey: ['materials', vars.charityId] }),
  });
}

// Checks a link again, after its sharing was changed.
export function useRecheckLink() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (m: Material) => {
      if (m.kind !== 'link' || !m.url) return;
      const access = await checkLink(m.charity_id, m.url);
      const { error } = await supabase
        .from('materials')
        .update({ link_access: access, link_checked_at: new Date().toISOString() })
        .eq('id', m.id);
      if (error) throw error;
    },
    onSuccess: (_, m) => qc.invalidateQueries({ queryKey: ['materials', m.charity_id] }),
  });
}

export function useUploadMaterial() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (vars: { charityId: string; title: string; file: File }) => {
      const id = crypto.randomUUID();
      const path = `${vars.charityId}/${id}/${safeFileName(vars.file.name)}`;
      const up = await supabase.storage.from(BUCKET).upload(path, vars.file, {
        contentType: vars.file.type || 'application/octet-stream',
        upsert: false,
      });
      if (up.error) throw up.error;
      const { error } = await supabase.from('materials').insert({
        id,
        charity_id: vars.charityId,
        title: vars.title.trim(),
        kind: 'file',
        storage_path: path,
        file_name: vars.file.name,
        mime_type: vars.file.type || null,
        size_bytes: vars.file.size,
      });
      if (error) {
        // The row did not save, so the file would be an orphan. Take it back.
        await supabase.storage.from(BUCKET).remove([path]);
        throw error;
      }
    },
    onSuccess: (_, vars) => qc.invalidateQueries({ queryKey: ['materials', vars.charityId] }),
  });
}

export function useRemoveMaterial() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (m: Material) => {
      // The row first: a row with no file would be offered and then fail to
      // send. A file left behind by a failed second step is only unused space.
      const { error } = await supabase.from('materials').delete().eq('id', m.id);
      if (error) throw error;
      if (m.kind === 'file' && m.storage_path) {
        await supabase.storage.from(BUCKET).remove([m.storage_path]);
      }
    },
    onSuccess: (_, m) => qc.invalidateQueries({ queryKey: ['materials', m.charity_id] }),
  });
}

// A link to a library file that works for an hour, to look at it.
export async function materialFileUrl(m: Material): Promise<string> {
  if (!m.storage_path) throw new Error('This material has no file.');
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(m.storage_path, 60 * 60);
  if (error) throw error;
  return data.signedUrl;
}
