// Stands in for Supabase Auth in the end-to-end tests and `npm run dev:offline`. It signs in the
// made-up people in people.json with a key made fresh each time it starts. It isn't part of the app:
// the app only ever trusts the address in SUPABASE_URL (X15).
import { createHash, generateKeyPairSync, randomUUID, sign } from "node:crypto";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";

const port = Number(process.env.AUTH_STAND_IN_PORT ?? 8790);
const issuer = `http://127.0.0.1:${port}/auth/v1`;
const { password, people } = JSON.parse(readFileSync(new URL("people.json", import.meta.url), "utf8"));

const { publicKey, privateKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
const jwk = publicKey.export({ format: "jwk" });
const kid = createHash("sha256").update(jwk.x).digest("hex").slice(0, 16);
const refreshTokens = new Map();

const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");

function accessToken(person, now) {
  const claims = {
    iss: issuer,
    aud: "authenticated",
    role: "authenticated",
    sub: person.id,
    email: person.email,
    iat: now,
    exp: now + 3600,
  };
  const content = `${encode({ alg: "ES256", kid, typ: "JWT" })}.${encode(claims)}`;
  const signature = sign("sha256", Buffer.from(content), { key: privateKey, dsaEncoding: "ieee-p1363" });
  return `${content}.${signature.toString("base64url")}`;
}

function session(person) {
  const now = Math.floor(Date.now() / 1000);
  const refreshToken = randomUUID();
  refreshTokens.set(refreshToken, person);
  return {
    access_token: accessToken(person, now),
    token_type: "bearer",
    expires_in: 3600,
    expires_at: now + 3600,
    refresh_token: refreshToken,
    user: { id: person.id, aud: "authenticated", role: "authenticated", email: person.email },
  };
}

function signIn(grant, body) {
  const person =
    grant === "refresh_token"
      ? refreshTokens.get(body.refresh_token)
      : body.password === password && people.find(({ email }) => email === body.email?.toLowerCase());
  if (person) return [200, session(person)];
  return [400, { code: 400, error_code: "invalid_credentials", msg: "Invalid login credentials" }];
}

async function readJson(request) {
  let text = "";
  for await (const chunk of request) text += chunk;
  return text ? JSON.parse(text) : {};
}

async function answer(request) {
  const url = new URL(request.url, issuer);
  if (request.method === "OPTIONS") return [204];
  if (url.pathname === "/auth/v1/.well-known/jwks.json")
    return [200, { keys: [{ ...jwk, kid, alg: "ES256", use: "sig" }] }];
  if (url.pathname === "/auth/v1/token")
    return signIn(url.searchParams.get("grant_type"), await readJson(request));
  if (url.pathname === "/auth/v1/logout") return [204];
  return [404, { msg: "Not found" }];
}

createServer(async (request, response) => {
  const [status, body] = await answer(request).catch(() => [400, { msg: "Bad request" }]);
  response.writeHead(status, {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": request.headers["access-control-request-headers"] ?? "*",
    "Access-Control-Allow-Methods": "GET, POST",
    "Content-Type": "application/json",
  });
  response.end(body && JSON.stringify(body));
  // Shows whether the browser got through. The body holds a password, so it isn't logged.
  console.log(`${request.method} ${request.url} from ${request.headers.origin ?? "no page"}: ${status}`);
}).listen(port, "127.0.0.1", () => {
  console.log(`Offline sign-in: ${people.map(({ email }) => email).join(" or ")}, password ${password}`);
});
