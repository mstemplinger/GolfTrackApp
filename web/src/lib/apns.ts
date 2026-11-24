import "server-only";
import { createPrivateKey, sign, type KeyObject } from "node:crypto";
import { readFileSync } from "node:fs";
import { connect, type ClientHttp2Session } from "node:http2";

/**
 * Push-Mitteilungen an die iOS-App über Apples APNs (HTTP/2, Token-Anmeldung
 * mit dem .p8-Schlüssel aus dem Developer-Portal).
 *
 * Einstellungen (nur auf dem Server, `.env.production`):
 *   APNS_KEY_ID    Key-ID des Schlüssels (10 Zeichen)
 *   APNS_TEAM_ID   Team-ID
 *   APNS_KEY_FILE  Pfad zur .p8-Datei – oder APNS_KEY mit dem Inhalt (\n erlaubt)
 *   APNS_TOPIC     Bundle-ID der App (Standard: die GolfTrack-App)
 *
 * Fehlt etwas, ist Push einfach aus: Die App holt Nachrichten dann beim
 * nächsten Lebenszeichen ab (`lib/presence.ts`).
 */

const DEFAULT_TOPIC = "com.TobiasAufschlaeger.GolfTrackandwatch";
const HOSTS = {
  production: "https://api.push.apple.com",
  sandbox: "https://api.sandbox.push.apple.com",
} as const;

export type PushEnv = keyof typeof HOSTS;
/** `gone` = Gerät/App nimmt diesen Token nicht mehr – nicht wieder benutzen. */
export type PushResult = "ok" | "gone" | "failed";

export interface PushTarget {
  token: string;
  env: PushEnv;
}

/** APNs-Token: Hex, heute 64 Zeichen, Apple behält sich längere vor. */
export const PUSH_TOKEN_PATTERN = /^[0-9a-f]{64,200}$/;

interface Config {
  keyId: string;
  teamId: string;
  key: KeyObject;
  topic: string;
}

let config: Config | null | undefined;

function loadConfig(): Config | null {
  if (config !== undefined) return config;
  const keyId = process.env.APNS_KEY_ID?.trim();
  const teamId = process.env.APNS_TEAM_ID?.trim();
  let pem = process.env.APNS_KEY?.replace(/\\n/g, "\n").trim();
  const file = process.env.APNS_KEY_FILE?.trim();
  try {
    if (!pem && file) pem = readFileSync(file, "utf8");
    config = keyId && teamId && pem
      ? { keyId, teamId, key: createPrivateKey(pem), topic: process.env.APNS_TOPIC?.trim() || DEFAULT_TOPIC }
      : null;
  } catch (error) {
    console.error("[apns] Schlüssel nicht lesbar:", (error as Error).message);
    config = null;
  }
  return config;
}

export function pushConfigured(): boolean {
  return loadConfig() !== null;
}

const base64url = (input: Buffer | string) => Buffer.from(input).toString("base64url");

// Apple will höchstens alle 20 Minuten einen neuen Token, gültig ist er eine Stunde.
const TOKEN_LIFETIME_MS = 50 * 60_000;
let providerToken: { value: string; at: number } | null = null;

function bearer(cfg: Config): string {
  const now = Date.now();
  if (providerToken && now - providerToken.at < TOKEN_LIFETIME_MS) return providerToken.value;
  const header = base64url(JSON.stringify({ alg: "ES256", kid: cfg.keyId }));
  const claims = base64url(JSON.stringify({ iss: cfg.teamId, iat: Math.floor(now / 1000) }));
  const signature = sign("sha256", Buffer.from(`${header}.${claims}`), { key: cfg.key, dsaEncoding: "ieee-p1363" });
  providerToken = { value: `${header}.${claims}.${base64url(signature)}`, at: now };
  return providerToken.value;
}

const REQUEST_TIMEOUT_MS = 10_000;

function sendOne(
  session: ClientHttp2Session,
  cfg: Config,
  target: PushTarget,
  body: string,
  expiresAt: number,
): Promise<PushResult> {
  return new Promise((resolve) => {
    let settled = false;
    const done = (result: PushResult) => {
      if (!settled) {
        settled = true;
        resolve(result);
      }
    };
    try {
      const request = session.request({
        ":method": "POST",
        ":path": `/3/device/${target.token}`,
        authorization: `bearer ${bearer(cfg)}`,
        "apns-topic": cfg.topic,
        "apns-push-type": "alert",
        "apns-priority": "10",
        "apns-expiration": String(expiresAt),
        "content-type": "application/json",
      });
      request.setTimeout(REQUEST_TIMEOUT_MS, () => {
        request.close();
        done("failed");
      });
      let status = 0;
      let response = "";
      request.on("response", (headers) => {
        status = Number(headers[":status"] ?? 0);
      });
      request.setEncoding("utf8");
      request.on("data", (chunk: string) => {
        response += chunk;
      });
      request.on("end", () => {
        if (status === 200) return done("ok");
        let reason = "";
        try {
          reason = (JSON.parse(response) as { reason?: string }).reason ?? "";
        } catch {}
        // Token gehört nicht (mehr) zu dieser App/Umgebung – nie wieder versuchen.
        if (status === 410 || reason === "BadDeviceToken" || reason === "DeviceTokenNotForTopic") return done("gone");
        console.error(`[apns] ${status} ${reason}`);
        done("failed");
      });
      request.on("error", () => done("failed"));
      request.end(body);
    } catch {
      done("failed");
    }
  });
}

/**
 * Dieselbe Mitteilung an viele Geräte. Je Umgebung eine Verbindung, die nach
 * dem Versand wieder geschlossen wird – Nachrichten sind selten, eine
 * dauerhaft offene Verbindung lohnt nicht.
 *
 * `expiresInSeconds`: Ist das Gerät so lange nicht erreichbar, verwirft Apple
 * die Mitteilung (eine Gewitterwarnung von gestern hilft niemandem).
 */
export async function sendPushes(
  targets: PushTarget[],
  payload: Record<string, unknown>,
  expiresInSeconds = 60 * 60,
): Promise<PushResult[]> {
  const cfg = loadConfig();
  if (!cfg) return targets.map(() => "failed");
  const body = JSON.stringify(payload);
  const expiresAt = Math.floor(Date.now() / 1000) + expiresInSeconds;
  const results: PushResult[] = new Array(targets.length).fill("failed");

  for (const env of Object.keys(HOSTS) as PushEnv[]) {
    const indices = targets.map((t, i) => (t.env === env ? i : -1)).filter((i) => i >= 0);
    if (indices.length === 0) continue;
    let session: ClientHttp2Session | null = null;
    try {
      session = connect(HOSTS[env]);
      session.on("error", () => {});
      // Höchstens 20 gleichzeitig – APNs verträgt viel mehr, wir brauchen es nicht.
      for (let start = 0; start < indices.length; start += 20) {
        const chunk = indices.slice(start, start + 20);
        const sent = await Promise.all(chunk.map((i) => sendOne(session!, cfg, targets[i], body, expiresAt)));
        chunk.forEach((i, k) => {
          results[i] = sent[k];
        });
      }
    } catch (error) {
      console.error(`[apns] Verbindung ${env}:`, (error as Error).message);
    } finally {
      session?.close();
    }
  }
  return results;
}
