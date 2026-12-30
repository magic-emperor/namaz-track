import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Content-Type": "application/json",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
  }

  try {
    const vapidPublic = Deno.env.get("VAPID_PUBLIC_KEY") ?? "";
    const vapidPrivate = Deno.env.get("VAPID_PRIVATE_KEY") ?? "";
    const vapidSubject = Deno.env.get("VAPID_SUBJECT") ?? "mailto:admin@journeytoallah.app";

    if (!vapidPublic || !vapidPrivate) {
      return new Response(
        JSON.stringify({ ok: false, reason: "VAPID secrets not configured yet" }),
        { status: 200, headers: CORS_HEADERS }
      );
    }

    webpush.setVapidDetails(vapidSubject, vapidPublic, vapidPrivate);

    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const authHeader = req.headers.get("Authorization") ?? "";

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData } = await userClient.auth.getUser();
    const callerId = userData?.user?.id;
    if (!callerId) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: CORS_HEADERS,
      });
    }

    const body = (await req.json()) as {
      title?: string;
      body?: string;
      tag?: string;
      url?: string;
      icon?: string;
      image?: string;
      actions?: Array<{ action: string; title: string }>;
      target?: "partner" | "self";
    };

    const admin = createClient(supabaseUrl, serviceRoleKey);
    const query = admin.from("push_subscriptions").select("id, endpoint, p256dh, auth, user_id");
    const { data: subs, error } =
      body.target === "self"
        ? await query.eq("user_id", callerId)
        : await query.neq("user_id", callerId);

    if (error || !subs || subs.length === 0) {
      return new Response(JSON.stringify({ ok: true, sent: 0 }), {
        status: 200,
        headers: CORS_HEADERS,
      });
    }

    const payload = JSON.stringify({
      title: body.title ?? "My Journey to Allah",
      body: body.body ?? "You have a new update.",
      tag: body.tag ?? "journey-push",
      url: body.url ?? "/",
      icon: body.icon ?? "/pwa-192x192.png",
      ...(body.image ? { image: body.image } : {}),
      ...(Array.isArray(body.actions) && body.actions.length > 0 ? { actions: body.actions } : {}),
    });

    let sent = 0;
    const staleIds: string[] = [];

    await Promise.all(
      subs.map(async (sub) => {
        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: { p256dh: sub.p256dh, auth: sub.auth },
            },
            payload
          );
          sent++;
        } catch (err: unknown) {
          const statusCode = (err as { statusCode?: number })?.statusCode;
          if (statusCode === 404 || statusCode === 410) {
            staleIds.push(sub.id);
          }
        }
      })
    );

    if (staleIds.length > 0) {
      await admin.from("push_subscriptions").delete().in("id", staleIds);
    }

    return new Response(JSON.stringify({ ok: true, sent, pruned: staleIds.length }), {
      status: 200,
      headers: CORS_HEADERS,
    });
  } catch (err) {
    return new Response(JSON.stringify({ ok: false, error: String(err) }), {
      status: 500,
      headers: CORS_HEADERS,
    });
  }
});
