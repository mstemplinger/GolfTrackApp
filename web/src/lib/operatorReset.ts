import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { query, queryOne } from "./db";
import { ensureSchema } from "./migrations";
import { sendPasswordResetMail } from "./operatorMail";
import { getOperator, resetOperatorPassword, type Operator } from "./operators";

/**
 * „Passwort vergessen“ im Betreiber-Portal.
 *
 * Der Betreiber gibt seine E-Mail ein und bekommt einen Link auf
 * `/reset/<token>`. Der Token ist 32 Zufallsbytes lang; in der Datenbank liegt
 * nur sein SHA-256. Ein Link gilt eine Stunde und nur einmal. Er verfällt
 * außerdem, sobald das Passwort auf anderem Weg geändert wurde (Konto,
 * Adminpanel) oder ein neuer Link angefordert wird.
 *
 * Ob es zur Adresse ein Konto gibt, verrät die Antwort nie – das Formular
 * sagt immer dasselbe.
 */

const VALID_MINUTES = 60;
/** Frühestens nach dieser Pause geht für dasselbe Konto eine weitere Mail raus. */
const RESEND_PAUSE_SECONDS = 120;

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");
const looksLikeToken = (token: string) => /^[A-Za-z0-9_-]{43}$/.test(token);

/** Link anfordern. Kein Konto, gesperrt oder gerade erst angefordert: still nichts tun. */
export async function requestPasswordReset(email: string, lang: "de" | "en"): Promise<void> {
  await ensureSchema();
  const row = await queryOne<{ id: string; recent: boolean }>(
    `SELECT o.id,
            EXISTS (SELECT 1 FROM operator_password_resets r
                     WHERE r.operator_id = o.id
                       AND r.created_at > now() - make_interval(secs => $2)) AS recent
       FROM operators o
      WHERE o.email = $1 AND o.active`,
    [email.trim().toLowerCase(), RESEND_PAUSE_SECONDS],
  );
  // Abgelaufene Links aller Konten bei der Gelegenheit wegräumen.
  await query(`DELETE FROM operator_password_resets WHERE expires_at < now()`);
  if (!row || row.recent) return;

  const op = await getOperator(String(row.id));
  if (!op) return;
  const token = randomBytes(32).toString("base64url");
  // Nur der neueste Link gilt.
  await query(`DELETE FROM operator_password_resets WHERE operator_id = $1`, [op.id]);
  await query(
    `INSERT INTO operator_password_resets (token_hash, operator_id, expires_at)
     VALUES ($1, $2, now() + make_interval(mins => $3))`,
    [hashToken(token), op.id, VALID_MINUTES],
  );
  await sendPasswordResetMail(lang, op.name, op.email, token, VALID_MINUTES);
}

type TokenRow = {
  operator_id: string;
  created_at: string | Date;
};

/** Konto zu einem gültigen Link – sonst `null`. */
async function operatorFor(row: TokenRow | null): Promise<Operator | null> {
  if (!row) return null;
  const op = await getOperator(String(row.operator_id));
  if (!op || !op.active) return null;
  // Passwort seit dem Anfordern geändert? Dann gilt der Link nicht mehr.
  if (new Date(op.passwordChangedAt).getTime() > new Date(row.created_at).getTime()) return null;
  return op;
}

/** Für die Seite: Ist der Link (noch) gültig? Verbraucht ihn nicht. */
export async function checkResetToken(token: string): Promise<boolean> {
  if (!looksLikeToken(token)) return false;
  await ensureSchema();
  const row = await queryOne<TokenRow>(
    `SELECT operator_id, created_at FROM operator_password_resets WHERE token_hash = $1 AND expires_at > now()`,
    [hashToken(token)],
  );
  return (await operatorFor(row)) !== null;
}

/**
 * Neues Passwort mit dem Link setzen. Der Link wird dabei verbraucht – auch
 * zwei gleichzeitige Anfragen setzen das Passwort nur einmal (DELETE … RETURNING).
 * Liefert das Konto mit neuem Stand, damit gleich eine Sitzung entstehen kann.
 */
export async function completePasswordReset(token: string, password: string): Promise<Operator | null> {
  if (!looksLikeToken(token)) return null;
  await ensureSchema();
  const row = await queryOne<TokenRow>(
    `DELETE FROM operator_password_resets WHERE token_hash = $1 AND expires_at > now()
     RETURNING operator_id, created_at`,
    [hashToken(token)],
  );
  const op = await operatorFor(row);
  if (!op) return null;
  await resetOperatorPassword(op.id, password);
  await query(`DELETE FROM operator_password_resets WHERE operator_id = $1`, [op.id]);
  return getOperator(op.id);
}
