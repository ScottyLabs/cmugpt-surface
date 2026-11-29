import assert from "node:assert/strict";
import type { Server } from "node:http";
import { test } from "node:test";
import express from "express";
import { createAgentPreviewRouter } from "./agentPreviewRoutes.ts";

const APP_URL = "https://cmugpt-surface-api-staging.scottylabs.net";
const WEB_ORIGIN = "https://cmugpt-surface-web-staging.scottylabs.net";

async function listen(app: express.Express): Promise<{ url: string; server: Server }> {
  const server = app.listen(0);
  await new Promise<void>((resolve) => {
    server.once("listening", resolve);
  });
  const address = server.address();
  assert.ok(address !== null && typeof address === "object");
  return { url: `http://127.0.0.1:${address.port}`, server };
}

async function close(server: Server): Promise<void> {
  // Close idle keep-alive connections, which would otherwise keep the server open.
  server.closeAllConnections();
  await new Promise<void>((resolve) => {
    server.close(() => {
      resolve();
    });
  });
}

// Fake responses from the agent previews.
// PR 37 is running. PR 38 has no deployment, so its host returns HTTP 200 with an empty body.
const realFetch = globalThis.fetch;
const previewFetch: typeof fetch = (input, init) => {
  const url = input instanceof Request ? input.url : String(input);
  if (url === "https://cmugpt-agent-agent-pr-37.scottylabs.net/api/health") {
    return Promise.resolve(Response.json({ status: "ok", commit: "abc1234def5678" }));
  }
  if (url === "https://cmugpt-agent-agent-pr-38.scottylabs.net/api/health") {
    return Promise.resolve(new Response("", { status: 200 }));
  }
  return realFetch(input, init);
};

function startRouter(previewSecret: string): Promise<{ url: string; server: Server }> {
  return listen(express().use(createAgentPreviewRouter({ previewSecret, appUrl: APP_URL })));
}

function get(url: string, path: string, cookie?: string): Promise<Response> {
  const headers: Record<string, string> = cookie === undefined ? {} : { cookie };
  return realFetch(`${url}${path}`, { headers, redirect: "manual" });
}

await test("the agent preview routes do not exist without a preview secret", async () => {
  const { url, server } = await startRouter("");
  try {
    const responses = await Promise.all([
      get(url, "/api/dev/agent?pr=37"),
      get(url, "/api/dev/agent/status"),
    ]);
    await Promise.all(responses.map((response) => response.text()));
    assert.deepEqual(
      responses.map((response) => response.status),
      [404, 404],
    );
    assert.ok(responses.every((response) => response.headers.get("set-cookie") === null));
  } finally {
    await close(server);
  }
});

await test("the switch sets a cookie only for a running agent preview", async () => {
  globalThis.fetch = previewFetch;
  const { url, server } = await startRouter("preview-secret");
  try {
    const selected = await get(url, "/api/dev/agent?pr=37");
    await selected.body?.cancel();
    assert.equal(selected.status, 302);
    assert.equal(selected.headers.get("location"), `${WEB_ORIGIN}/`);
    const cookie = selected.headers.get("set-cookie") ?? "";
    assert.match(cookie, /^agent_preview=37;/u);
    for (const attribute of ["Max-Age=43200", "Path=/", "HttpOnly", "Secure", "SameSite=None"]) {
      assert.ok(cookie.includes(attribute), `cookie has ${attribute}: ${cookie}`);
    }

    const rejected = await Promise.all([
      get(url, "/api/dev/agent?pr=38"),
      get(url, "/api/dev/agent?pr=abc"),
      get(url, "/api/dev/agent?pr=37&pr=38"),
      get(url, "/api/dev/agent?pr=evil.example"),
    ]);
    await Promise.all(rejected.map((response) => response.text()));
    assert.deepEqual(
      rejected.map((response) => response.status),
      [404, 400, 400, 400],
    );
    assert.ok(rejected.every((response) => response.headers.get("set-cookie") === null));

    const cleared = await get(url, "/api/dev/agent?pr=", "agent_preview=37");
    await cleared.body?.cancel();
    assert.equal(cleared.status, 302);
    assert.equal(cleared.headers.get("location"), `${WEB_ORIGIN}/`);
    assert.match(
      cleared.headers.get("set-cookie") ?? "",
      /^agent_preview=;.*Expires=Thu, 01 Jan 1970/u,
    );
  } finally {
    globalThis.fetch = realFetch;
    await close(server);
  }
});

await test("the status endpoint reports the selected agent preview", async () => {
  globalThis.fetch = previewFetch;
  const { url, server } = await startRouter("preview-secret");
  const status = async (cookieHeader?: string): Promise<unknown> =>
    (await get(url, "/api/dev/agent/status", cookieHeader)).json();
  try {
    const [running, missing, none] = await Promise.all([
      status("agent_preview=37"),
      status("agent_preview=38"),
      status(),
    ]);
    assert.deepEqual(running, { pr: 37, commit: "abc1234def5678", running: true });
    assert.deepEqual(missing, { pr: 38, commit: null, running: false });
    assert.deepEqual(none, { pr: null, commit: null, running: false });
  } finally {
    globalThis.fetch = realFetch;
    await close(server);
  }
});
