// Supabase Edge Function for any elevated store administration operations
// (keeps elevated Supabase credentials exclusively inside Supabase Edge Runtime, never in app/client code).
// Deploy with: supabase functions deploy kadi-admin-ops

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

interface AdminRequestBody {
  action?: 'purge_deleted_products' | 'verify_store_settings';
  maxAgeDays?: number;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ ok: false, error: 'Method not allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const elevatedKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';

  if (!supabaseUrl || !elevatedKey) {
    return new Response(JSON.stringify({ ok: false, error: 'Edge environment not configured' }), {
      status: 503,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }

  // Require valid user JWT from Supabase Auth before performing any elevated admin task
  const authHeader = req.headers.get('Authorization') || '';
  if (!authHeader.startsWith('Bearer ') || authHeader.slice(7).trim() === anonKey) {
    return new Response(JSON.stringify({ ok: false, error: 'Authenticated user JWT required' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } }
  });
  const { data: userData, error: userErr } = await userClient.auth.getUser();
  if (userErr || !userData?.user?.id) {
    return new Response(JSON.stringify({ ok: false, error: 'Unauthorized caller' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }

  const adminClient = createClient(supabaseUrl, elevatedKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });

  try {
    const body = (await req.json().catch(() => ({}))) as AdminRequestBody;
    if (body.action === 'purge_deleted_products') {
      const days = Math.max(1, Math.min(365, Number(body.maxAgeDays) || 30));
      const cutoffIso = new Date(Date.now() - days * 86_400_000).toISOString();
      const { error, count } = await adminClient
        .from('kadi_products')
        .delete({ count: 'exact' })
        .eq('owner_uid', userData.user.id)
        .eq('deleted', true)
        .lt('updated_at', cutoffIso);

      if (error) {
        return new Response(JSON.stringify({ ok: false, error: error.message }), {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }
      return new Response(JSON.stringify({ ok: true, purged: count ?? 0 }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    if (body.action === 'verify_store_settings') {
      const { data, error } = await adminClient
        .from('store_settings')
        .select('id, store_name, phone, address, cover_image_url, logo_url')
        .limit(1);
      if (error) {
        return new Response(JSON.stringify({ ok: false, error: error.message }), {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }
      return new Response(JSON.stringify({ ok: true, row: data?.[0] ?? null }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    return new Response(JSON.stringify({ ok: false, error: 'Unknown action' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ ok: false, error: err instanceof Error ? err.message : 'Edge error' }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
});
