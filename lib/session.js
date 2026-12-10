import { createHmac, timingSafeEqual } from "node:crypto";

const COOKIE = "cr_session";
const MAX_AGE = 60 * 60 * 8;

function secret() {
  return process.env.APP_SESSION_SECRET || "";
}

function sign(value) {
  return createHmac("sha256", secret()).update(value).digest("base64url");
}

function parseCookies(header = "") {
  return Object.fromEntries(header.split(";").map(part => {
    const i = part.indexOf("=");
    return i < 0 ? ["", ""] : [part.slice(0, i).trim(), decodeURIComponent(part.slice(i + 1).trim())];
  }).filter(([key]) => key));
}

export function setSession(res, role) {
  const payload = Buffer.from(JSON.stringify({ role, exp: Date.now() + MAX_AGE * 1000 })).toString("base64url");
  const value = payload + "." + sign(payload);
  res.setHeader("Set-Cookie", `${COOKIE}=${encodeURIComponent(value)}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${MAX_AGE}`);
}

export function clearSession(res) {
  res.setHeader("Set-Cookie", `${COOKIE}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`);
}

export function getSession(req) {
  if (!secret()) return null;
  const value = parseCookies(req.headers.cookie)[COOKIE];
  if (!value) return null;
  const [payload, signature] = value.split(".");
  if (!payload || !signature) return null;
  const expected = sign(payload);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (data.exp < Date.now() || !["admin", "viewer"].includes(data.role)) return null;
    return data;
  } catch {
    return null;
  }
}

export function sameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    return new URL(origin).host === req.headers.host;
  } catch {
    return false;
  }
}

export function passwordRole(password) {
  const admin = process.env.APP_ADMIN_PASSWORD || "";
  const viewer = process.env.APP_VIEWER_PASSWORD || "";
  if (!password) return null;
  const matches = candidate => {
    const a = Buffer.from(password);
    const b = Buffer.from(candidate);
    return candidate && a.length === b.length && timingSafeEqual(a, b);
  };
  if (matches(admin)) return "admin";
  if (matches(viewer)) return "viewer";
  return null;
}
