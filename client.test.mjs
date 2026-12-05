import assert from "node:assert/strict";
import { test } from "node:test";

import { createClient } from "./dist/index.js";

test("the token is sent, and own interceptors run after it", async () => {
  let sent;
  globalThis.fetch = async (_url, init) => {
    sent = new Headers(init.headers);

    return new Response("{}", { status: 200, headers: { "Content-Type": "application/json" } });
  };

  let seen;
  const mark = (next) => (req) => {
    seen = req.header.get("Authorization");
    req.header.set("X-Mark", "1");

    return next(req);
  };

  const { dns } = createClient({ token: "secret", baseUrl: "http://enum.test", interceptors: [mark] });
  await dns.zones.listDnsZones({ projectId: "p" });

  assert.equal(seen, "Bearer secret");
  assert.equal(sent.get("Authorization"), "Bearer secret");
  assert.equal(sent.get("X-Mark"), "1");
});

test("without a token no Authorization header is sent, own interceptors still run", async () => {
  let sent;
  globalThis.fetch = async (_url, init) => {
    sent = new Headers(init.headers);

    return new Response("{}", { status: 200, headers: { "Content-Type": "application/json" } });
  };

  const mark = (next) => (req) => {
    req.header.set("X-Mark", "1");

    return next(req);
  };

  const { dns } = createClient({ baseUrl: "http://enum.test", interceptors: [mark] });
  await dns.zones.listDnsZones({ projectId: "p" });

  assert.equal(sent.get("Authorization"), null);
  assert.equal(sent.get("X-Mark"), "1");
});
