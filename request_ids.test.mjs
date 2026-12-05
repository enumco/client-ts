import assert from "node:assert/strict";
import { test } from "node:test";

import { createClient } from "./dist/index.js";

function captureBodies() {
  const bodies = [];

  globalThis.fetch = async (_url, init) => {
    bodies.push(JSON.parse(new TextDecoder().decode(init.body)));

    return new Response("{}", { status: 200, headers: { "Content-Type": "application/json" } });
  };

  return bodies;
}

test("writes get a request id, reads do not", async () => {
  const bodies = captureBodies();
  const { serviceAccounts, apiKeys, dns } = createClient({ baseUrl: "http://enum.test" });

  await serviceAccounts.createServiceAccount({ projectId: "p", name: "n" });
  await apiKeys.deleteApiKey({ id: "k" });
  await dns.zones.listDnsZones({ projectId: "p" });

  assert.ok(bodies[0].requestId);
  assert.ok(bodies[1].requestId);
  assert.equal(bodies[2].requestId, undefined);
});

test("the generated request id stays off the caller's object", async () => {
  const bodies = captureBodies();
  const { serviceAccounts } = createClient({ baseUrl: "http://enum.test" });

  const req = { projectId: "p", name: "a" };

  await serviceAccounts.createServiceAccount(req);
  assert.equal(req.requestId, undefined);

  req.name = "b";
  await serviceAccounts.createServiceAccount(req);
  assert.notEqual(bodies[1].requestId, bodies[0].requestId);
  assert.equal(bodies[1].name, "b");

  await serviceAccounts.createServiceAccount({ projectId: "p", name: "c", requestId: "mine" });
  assert.equal(bodies[2].requestId, "mine");
});
