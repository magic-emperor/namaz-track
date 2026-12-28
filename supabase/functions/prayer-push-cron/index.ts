import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const CORS_HEADERS = {
  "Content-Type": "application/json",
};

const PRAYERS: Array<{ name: string; key: "fajr" | "dhuhr" | "asr" | "maghrib" | "isha"; idx: number }> = [
  { name: "Fajr", key: "fajr", idx: 0 },
  { name: "Dhuhr", key: "dhuhr", idx: 1 },
  { name: "Asr", key: "asr", idx: 2 },
  { name: "Maghrib", key: "maghrib", idx: 3 },
  { name: "Isha", key: "isha", idx: 4 },
];

const OVERDUE_MIN = 30;
const OVERDUE_MAX = 90;

interface ScheduleRow {
  user_id: string;
  fajr: string;
  dhuhr: string;
  asr: string;
  maghrib: string;
  isha: string;
  timezone?: string | null;
}

interface EntryRow {
  user_id: string;
  day: string;
  data: {
    p?: Array<number | boolean | null>;
    x?: boolean;
  } | null;
}

interface PlanRow {
  id: string;
  user_id: string;
  day: string;
  title: string;
  alarm_time: string | null;
  alarm_enabled: boolean;
  completed: boolean;
}

interface PushSubRow {
  id: string;
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

function parseMinutes(hhmm?: string | null): number | null {
  if (!hhmm) return null;
  const m = /^(\d{1,2}):(\d{2})/.exec(hhmm.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (!Number.isFinite(h) || !Number.isFinite(min) || h < 0 || h > 23 || min < 0 || min > 59) {
    return null;
  }
  return h * 60 + min;
}

function format12Hour(hhmm: string): string {
  const m = /^(\d{1,2}):(\d{2})/.exec(hhmm.trim());
  if (!m) return hhmm;
  const h24 = Number(m[1]);
  const min = Number(m[2]);
  const period = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(min).padStart(2, "0")} ${period}`;
}

function getLocalClock(now: Date, timeZone: string): { day: string; hhmm: string; minutes: number } {
  const safeTz = (() => {
    try {
      new Intl.DateTimeFormat("en-US", { timeZone });
      return timeZone;
    } catch {
      return "Asia/Kolkata";
    }
  })();

  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: safeTz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);

  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  const day = `${get("year")}-${get("month")}-${get("day")}`;
  const hour = Number(get("hour"));
  const minute = Number(get("minute"));
  const hhmm = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
  return { day, hhmm, minutes: hour * 60 + minute };
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: CORS_HEADERS,
    });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const admin = createClient(supabaseUrl, serviceRoleKey);

  // Verify shared cron secret stored in Supabase Vault (constant-time inside Postgres)
  const candidate = req.headers.get("x-cron-secret") ?? "";
  const { data: isValid, error: authErr } = await admin.rpc("verify_cron_push_secret", {
    candidate,
  });
  if (authErr || isValid !== true) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: CORS_HEADERS,
    });
  }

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

  // Fast exit when nobody has subscribed yet
  const { data: subsData, error: subsErr } = await admin
    .from("push_subscriptions")
    .select("id, user_id, endpoint, p256dh, auth");

  if (subsErr || !subsData || subsData.length === 0) {
    return new Response(JSON.stringify({ ok: true, checked: 0, sent: 0 }), {
      status: 200,
      headers: CORS_HEADERS,
    });
  }

  const subsByUser = new Map<string, PushSubRow[]>();
  for (const s of subsData as PushSubRow[]) {
    const arr = subsByUser.get(s.user_id) ?? [];
    arr.push(s);
    subsByUser.set(s.user_id, arr);
  }

  const userIds = Array.from(subsByUser.keys());
  const now = new Date();

  const { data: schedulesData } = await admin
    .from("prayer_schedules")
    .select("user_id, fajr, dhuhr, asr, maghrib, isha, timezone")
    .in("user_id", userIds);

  const schedules = (schedulesData ?? []) as ScheduleRow[];
  const localByUser = new Map<string, { day: string; hhmm: string; minutes: number }>();
  const uniqueDays = new Set<string>();

  for (const s of schedules) {
    const clk = getLocalClock(now, s.timezone || "Asia/Kolkata");
    localByUser.set(s.user_id, clk);
    uniqueDays.add(clk.day);
  }

  // Ensure users with subscriptions but no schedule row still get plan alarms using IST
  for (const uid of userIds) {
    if (!localByUser.has(uid)) {
      const clk = getLocalClock(now, "Asia/Kolkata");
      localByUser.set(uid, clk);
      uniqueDays.add(clk.day);
    }
  }

  const daysArr = Array.from(uniqueDays);

  const [{ data: entriesData }, { data: plansData }] = await Promise.all([
    admin.from("entries").select("user_id, day, data").in("user_id", userIds).in("day", daysArr),
    admin
      .from("daily_plans")
      .select("id, user_id, day, title, alarm_time, alarm_enabled, completed")
      .in("user_id", userIds)
      .in("day", daysArr)
      .eq("alarm_enabled", true)
      .eq("completed", false),
  ]);

  const entryMap = new Map<string, EntryRow>();
  for (const e of (entriesData ?? []) as EntryRow[]) {
    entryMap.set(`${e.user_id}:${e.day}`, e);
  }

  interface AlertItem {
    userId: string;
    day: string;
    eventKey: string;
    title: string;
    body: string;
    tag: string;
    url: string;
  }

  const alerts: AlertItem[] = [];

  // 1. Check 5 Salah on-time start & 30–90 min gentle overdue check-ins
  for (const sched of schedules) {
    const clk = localByUser.get(sched.user_id)!;
    const entry = entryMap.get(`${sched.user_id}:${clk.day}`);
    if (entry?.data?.x) continue; // Excused day (period) -> skip all prayer reminders

    for (let i = 0; i < PRAYERS.length; i++) {
      const p = PRAYERS[i];
      if (entry?.data?.p?.[p.idx]) continue; // Already prayed!

      const schedTime = sched[p.key];
      const schedMin = parseMinutes(schedTime);
      if (schedMin === null) continue;

      const nextMin =
        i + 1 < PRAYERS.length
          ? (parseMinutes(sched[PRAYERS[i + 1].key]) ?? 24 * 60)
          : 24 * 60;
      const diff = clk.minutes - schedMin;
      const t12 = format12Hour(schedTime);

      // Exact prayer time start (0–1 min tolerance for cron jitter, deduped via prayer_push_log)
      if (diff >= 0 && diff <= 1) {
        alerts.push({
          userId: sched.user_id,
          day: clk.day,
          eventKey: `${p.key}:start`,
          title: `${p.name} Prayer`,
          body: `It is time for ${p.name} (${t12}).`,
          tag: `prayer-${p.name}`,
          url: "/?tab=today",
        });
      }

      // Gentle overdue check-in (30–90 min after prayer, before next prayer starts)
      if (diff >= OVERDUE_MIN && diff <= OVERDUE_MAX && clk.minutes < nextMin) {
        alerts.push({
          userId: sched.user_id,
          day: clk.day,
          eventKey: `${p.key}:overdue`,
          title: `${p.name} · Gentle Reminder`,
          body: `It's been ${diff} min since ${p.name} (${t12}). Have you prayed yet?`,
          tag: `overdue-${p.name}`,
          url: "/?tab=today",
        });
      }
    }
  }

  // 2. Check Daily Plan custom alarms (e.g. Tahajjud, Quran, work notes)
  for (const plan of (plansData ?? []) as PlanRow[]) {
    const clk = localByUser.get(plan.user_id);
    if (!clk || plan.day !== clk.day) continue;
    const alarmMin = parseMinutes(plan.alarm_time);
    if (alarmMin === null) continue;
    const diff = clk.minutes - alarmMin;
    if (diff >= 0 && diff <= 1) {
      const t12 = plan.alarm_time ? format12Hour(plan.alarm_time) : "";
      alerts.push({
        userId: plan.user_id,
        day: clk.day,
        eventKey: `plan:${plan.id}`,
        title: `Reminder: ${plan.title}`,
        body: t12 ? `Scheduled for ${t12}` : "Open Journey to mark it done.",
        tag: `plan-${plan.id}`,
        url: "/?tab=today",
      });
    }
  }

  let sent = 0;
  let skippedDup = 0;
  const staleIds = new Set<string>();

  for (const alert of alerts) {
    // Atomic dedup: claim (user_id, day, event_key) BEFORE sending push
    const { error: logErr } = await admin.from("prayer_push_log").insert({
      user_id: alert.userId,
      day: alert.day,
      event_key: alert.eventKey,
    });
    if (logErr) {
      skippedDup++;
      continue;
    }

    const userSubs = subsByUser.get(alert.userId) ?? [];
    const payload = JSON.stringify({
      title: alert.title,
      body: alert.body,
      tag: alert.tag,
      url: alert.url,
      icon: "/pwa-192x192.png",
    });

    await Promise.all(
      userSubs.map(async (sub) => {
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
            staleIds.add(sub.id);
          }
        }
      })
    );
  }

  if (staleIds.size > 0) {
    await admin.from("push_subscriptions").delete().in("id", Array.from(staleIds));
  }

  return new Response(
    JSON.stringify({
      ok: true,
      users: userIds.length,
      alertsFound: alerts.length,
      sent,
      skippedDup,
      pruned: staleIds.size,
    }),
    { status: 200, headers: CORS_HEADERS }
  );
});
