import "server-only";
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scryptAsync = promisify(scrypt) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

export async function hashPassword(pw: string) {
  const salt = randomBytes(16);
  const key = await scryptAsync(pw, salt, 64);
  return `scrypt$${salt.toString("base64")}$${key.toString("base64")}`;
}

export async function verifyPassword(pw: string, stored: string | null) {
  if (!stored) {
    // Spend the same time either way, so timing doesn't reveal who has an account.
    await scryptAsync(pw, randomBytes(16), 64);
    return false;
  }
  const [, saltB64, keyB64] = stored.split("$");
  const key = Buffer.from(keyB64, "base64");
  const test = await scryptAsync(pw, Buffer.from(saltB64, "base64"), key.length);
  return timingSafeEqual(key, test);
}

export function newToken() {
  return randomBytes(32).toString("base64url");
}

export function sha256(t: string) {
  return createHash("sha256").update(t).digest("hex");
}
