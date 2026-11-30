import { Hono } from "hono";
import { cors } from "hono/cors";
import { routePartykitRequest } from "partyserver";
import { ObservatoryRoom } from "./room";

export { ObservatoryRoom };

export interface Env {
  ObservatoryRoom: DurableObjectNamespace<ObservatoryRoom>;
  DB: D1Database;
}

const app = new Hono<{ Bindings: Env }>();

app.use("/api/*", cors());

app.get("/api/health", (c) => {
  return c.json({ ok: true, service: "starlight-rooftop-server" });
});

app.get("/api/dialamoon", async (c) => {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const defaultUtc = `${now.getUTCFullYear()}-${pad(now.getUTCMonth() + 1)}-${pad(
    now.getUTCDate()
  )}T${pad(now.getUTCHours())}:${pad(now.getUTCMinutes())}`;
  const at = (c.req.query("at") || defaultUtc).replace(/[^0-9T:\-]/g, "").slice(0, 16);

  try {
    const res = await fetch(`https://svs.gsfc.nasa.gov/api/dialamoon/${at}`);
    if (!res.ok) {
      return c.json({ error: "NASA Dial-a-Moon API error" }, 502);
    }
    const data = (await res.json()) as {
      image?: { url?: string; alt_text?: string };
      phase?: number;
      age?: number;
      diameter?: number;
      distance?: number;
      time?: string;
    };
    const rawUrl = data.image?.url || "";
    const imageUrl = rawUrl.replace(/^http:\/\//i, "https://");
    return c.json({
      imageUrl,
      altText: data.image?.alt_text ?? "",
      phase: data.phase,
      age: data.age,
      diameter: data.diameter,
      distance: data.distance,
      time: data.time,
    });
  } catch {
    return c.json({ error: "Failed to reach NASA Dial-a-Moon" }, 502);
  }
});

app.get("/api/profile/:id", async (c) => {
  const id = c.req.param("id");
  const row = await c.env.DB.prepare(
    "SELECT id, nickname, ear_style, body_color, scarf_color, accessory, updated_at FROM profiles WHERE id = ?"
  )
    .bind(id)
    .first();

  if (!row) {
    return c.json({ profile: null });
  }
  return c.json({
    profile: {
      id: row.id,
      nickname: row.nickname,
      earStyle: row.ear_style,
      bodyColor: row.body_color,
      scarfColor: row.scarf_color,
      accessory: row.accessory,
    },
  });
});

app.put("/api/profile/:id", async (c) => {
  const id = c.req.param("id").slice(0, 64);
  const body = await c.req.json<{
    nickname: string;
    earStyle: string;
    bodyColor: string;
    scarfColor: string;
    accessory: string;
  }>();

  const nickname = (body.nickname || "별빛친구").trim().slice(0, 14) || "별빛친구";

  await c.env.DB.prepare(
    `INSERT INTO profiles (id, nickname, ear_style, body_color, scarf_color, accessory, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
     ON CONFLICT(id) DO UPDATE SET
       nickname = excluded.nickname,
       ear_style = excluded.ear_style,
       body_color = excluded.body_color,
       scarf_color = excluded.scarf_color,
       accessory = excluded.accessory,
       updated_at = datetime('now')`
  )
    .bind(id, nickname, body.earStyle, body.bodyColor, body.scarfColor, body.accessory)
    .run();

  return c.json({ ok: true });
});

app.get("/api/guestbook", async (c) => {
  const { results } = await c.env.DB.prepare(
    "SELECT id, profile_id, nickname, star_name, mood, message, created_at FROM guestbook_notes ORDER BY id DESC LIMIT 30"
  ).all();

  return c.json({ notes: results ?? [] });
});

app.post("/api/guestbook", async (c) => {
  const body = await c.req.json<{
    profileId: string;
    nickname: string;
    starName?: string;
    mood?: string;
    message: string;
  }>();

  const message = (body.message || "").trim().slice(0, 200);
  if (!message) {
    return c.json({ error: "메시지를 입력해 주세요." }, 400);
  }

  const nickname = (body.nickname || "별빛친구").trim().slice(0, 14) || "별빛친구";
  const starName = body.starName ? body.starName.trim().slice(0, 48) : null;
  const mood = body.mood ? body.mood.slice(0, 4) : "✨";

  const result = await c.env.DB.prepare(
    "INSERT INTO guestbook_notes (profile_id, nickname, star_name, mood, message) VALUES (?, ?, ?, ?, ?) RETURNING *"
  )
    .bind(body.profileId.slice(0, 64), nickname, starName, mood, message)
    .first();

  return c.json({ note: result }, 201);
});

app.post("/api/observations", async (c) => {
  const body = await c.req.json<{
    profileId: string;
    nickname: string;
    targetName: string;
    targetType: string;
    note?: string;
  }>();

  const targetName = (body.targetName || "").trim().slice(0, 48);
  if (!targetName) {
    return c.json({ error: "관측 대상이 필요합니다." }, 400);
  }

  const row = await c.env.DB.prepare(
    "INSERT INTO observation_logs (profile_id, nickname, target_name, target_type, note) VALUES (?, ?, ?, ?, ?) RETURNING *"
  )
    .bind(
      body.profileId.slice(0, 64),
      (body.nickname || "별빛친구").trim().slice(0, 14),
      targetName,
      body.targetType || "star",
      body.note ? body.note.trim().slice(0, 160) : null
    )
    .first();

  return c.json({ observation: row }, 201);
});

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const partyResponse = await routePartykitRequest(request, env);
    if (partyResponse) return partyResponse;

    return app.fetch(request, env, ctx);
  },
} satisfies ExportedHandler<Env>;
