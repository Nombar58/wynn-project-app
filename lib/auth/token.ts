import { jwtVerify, SignJWT } from "jose";

export const SESSION_COOKIE = "session";

function key() {
  const s = process.env.SESSION_SECRET;
  if (!s) throw new Error("SESSION_SECRET is not set");
  return new TextEncoder().encode(s);
}

/** `stamp` ties the session to the password it was opened with. */
export async function signSession(userId: string, stamp: string, maxAgeSec: number): Promise<string> {
  return new SignJWT({ stamp })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${maxAgeSec}s`)
    .sign(key());
}

export async function verifySession(token: string): Promise<{ userId: string; stamp: unknown } | null> {
  try {
    const { payload } = await jwtVerify(token, key(), { algorithms: ["HS256"] });
    return payload.sub ? { userId: payload.sub, stamp: payload.stamp } : null;
  } catch {
    return null;
  }
}
