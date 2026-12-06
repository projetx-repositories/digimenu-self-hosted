import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.50.0';
import { signCloudinaryParams } from '../_shared/cloudinary-signature.mjs';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  global: { fetch: (input, init) => fetch(input, init) },
  auth: { persistSession: false, autoRefreshToken: false },
});
const cloud = Deno.env.get('CLOUDINARY_CLOUD_NAME') || '';
const key = Deno.env.get('CLOUDINARY_API_KEY') || '';
const secret = Deno.env.get('CLOUDINARY_API_SECRET') || '';

async function cloudinary(action: string, params: Record<string, string>, file?: File) {
  const signed = { ...params, timestamp: String(Math.floor(Date.now() / 1000)) };
  const body = new FormData();
  for (const [name, value] of Object.entries(signed)) body.set(name, value);
  body.set('api_key', key);
  body.set('signature', await signCloudinaryParams(signed, secret));
  if (file) body.set('file', file);
  const response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloud)}/image/${action}`, { method: 'POST', body });
  const result = await response.json();
  if (!response.ok) throw new Error('Cloudinary request failed');
  return result;
}

export async function handleCloudinaryMedia(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Méthode non autorisée' }, 405);
  try {
    if (!cloud || !key || !secret) return json({ error: 'Stockage Cloudinary non configuré' }, 503);
    const bearer = (req.headers.get('Authorization') || '').replace(/^Bearer /i, '');
    const scheduled = Boolean(Deno.env.get('CLOUDINARY_CLEANUP_SECRET')) && bearer === Deno.env.get('CLOUDINARY_CLEANUP_SECRET');
    let restaurantId: string | null = null;
    const isUpload = (req.headers.get('content-type') || '').includes('multipart/form-data');
    let form: FormData | null = null;
    if (!scheduled) {
      const { data: { user }, error } = await admin.auth.getUser(bearer);
      if (error || !user || user.is_anonymous) return json({ error: 'Connexion requise' }, 401);
      form = isUpload ? await req.formData() : null;
      const input = form ? { restaurantId: form.get('restaurantId') } : await req.json();
      restaurantId = String(input.restaurantId || '');
      const scoped = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
        global: { headers: { Authorization: `Bearer ${bearer}` } },
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const permission = await scoped.rpc('can_manage_restaurant', { target_restaurant_id: restaurantId });
      if (permission.error || permission.data !== true) return json({ error: 'Accès refusé' }, 403);
    } else {
      if (isUpload) return json({ error: 'Accès refusé' }, 403);
      const input = await req.json();
      if (input.restaurantId !== undefined) {
        if (typeof input.restaurantId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(input.restaurantId)) {
          return json({ error: 'Restaurant invalide' }, 400);
        }
        restaurantId = input.restaurantId;
      }
    }

    if (isUpload && form) {
      const file = form.get('file');
      if (!(file instanceof File) || file.size <= 0 || file.size > 5 * 1024 * 1024 || !['image/jpeg', 'image/png', 'image/webp', 'image/avif'].includes(file.type)) return json({ error: 'Image invalide (5 Mo maximum)' }, 400);
      const folder = `digimenu/restaurants/${restaurantId}/${form.get('folder') === 'branding' ? 'branding' : 'menu'}`;
      const publicId = `${folder}/${crypto.randomUUID()}`;
      const registered = await admin.from('managed_cloudinary_media').insert({ restaurant_id: restaurantId, cloud_name: cloud, public_id: publicId }).select('id').single();
      if (registered.error) throw registered.error;
      const uploaded = await cloudinary('upload', { public_id: publicId, asset_folder: folder, overwrite: 'false' }, file);
      if (uploaded.public_id !== publicId || typeof uploaded.secure_url !== 'string') throw new Error('Invalid upload response');
      const saved = await admin.from('managed_cloudinary_media').update({ url: uploaded.secure_url, state: 'ready' }).eq('id', registered.data.id);
      if (saved.error) throw saved.error;
      return json({ url: uploaded.secure_url });
    }

    const jobs = await admin.rpc('claim_cloudinary_cleanup', { p_restaurant_id: restaurantId });
    if (jobs.error) throw jobs.error;
    let deleted = 0;
    for (const asset of jobs.data || []) {
      if (asset.cloud_name !== cloud || !asset.public_id.startsWith(`digimenu/restaurants/${asset.restaurant_id}/`)) continue;
      try {
        const result = await cloudinary('destroy', { public_id: asset.public_id, invalidate: 'true' });
        if (!['ok', 'not found'].includes(result.result)) throw new Error('Delete failed');
        const saved = await admin.from('managed_cloudinary_media').update({ state: 'deleted' }).eq('id', asset.id);
        if (saved.error) throw saved.error;
        deleted++;
      } catch { console.error('Cloudinary cleanup pending', asset.id); }
    }
    return json({ deleted });
  } catch (error) {
    console.error('Cloudinary media failure', error instanceof Error ? error.message : 'unknown');
    return json({ error: "Impossible de traiter l'image. Réessayez." }, 500);
  }
}

if (import.meta.main) Deno.serve(handleCloudinaryMedia);
