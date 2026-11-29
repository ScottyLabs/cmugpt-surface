import assert from "node:assert/strict";
import type { Server } from "node:http";
import { test } from "node:test";
import express from "express";
import {
  type AgentTarget,
  parsePrNumber,
  previewAgentUrl,
  selectAgentPreview,
  selectedAgentTarget,
} from "./agentTarget.ts";

const PREVIEW_SECRET = "preview-secret";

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

function preview(pr: number): AgentTarget {
  return { baseUrl: previewAgentUrl(pr), sharedSecret: PREVIEW_SECRET };
}

// Register the middleware in the same order as server.ts, after the JSON body parser.
// The handler awaits a timer and a network request before it reads the selection, as chat handlers do.
function selectionApp(upstreamUrl: string, previewSecret?: string): express.Express {
  const app = express();
  app.use(express.json());
  app.use(selectAgentPreview(previewSecret));
  app.post("/target", (_req, res, next) => {
    void (async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 5);
      });
      await (await fetch(`${upstreamUrl}/ping`)).json();
      res.status(200).json(selectedAgentTarget() ?? null);
    })().catch(next);
  });
  return app;
}

async function selectionFor(url: string, cookie?: string): Promise<unknown> {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (cookie !== undefined) headers["cookie"] = cookie;
  const response = await fetch(`${url}/target`, {
    method: "POST",
    headers,
    body: JSON.stringify({ query: "hello" }),
  });
  return response.json();
}

await test("only plain pull request numbers select a preview", () => {
  assert.equal(parsePrNumber("37"), 37);
  assert.equal(parsePrNumber("999999"), 999999);
  const rejected: unknown[] = [
    "",
    "0",
    "037",
    "37a",
    "-1",
    "1e3",
    " 37",
    "1000000",
    "evil.example",
    undefined,
    37,
    ["37"],
  ];
  for (const value of rejected) {
    assert.equal(parsePrNumber(value), null, `rejects ${JSON.stringify(value)}`);
  }
  assert.equal(previewAgentUrl(37), "https://cmugpt-agent-agent-pr-37.scottylabs.net");
});

await test("the preview cookie selects the agent only when a preview secret is set", async () => {
  const upstream = await listen(
    express().get("/ping", (_req, res) => {
      res.status(200).json({ ok: true });
    }),
  );
  const enabled = await listen(selectionApp(upstream.url, PREVIEW_SECRET));
  const disabled = await listen(selectionApp(upstream.url));

  try {
    assert.deepEqual(await selectionFor(enabled.url, "sid=abc; agent_preview=37"), preview(37));
    assert.equal(await selectionFor(enabled.url), null);
    assert.equal(await selectionFor(enabled.url, "agent_preview=evil.example"), null);
    assert.equal(await selectionFor(disabled.url, "agent_preview=37"), null);

    // Concurrent requests keep their own selections.
    const results = await Promise.all([
      selectionFor(enabled.url, "agent_preview=37"),
      selectionFor(enabled.url),
      selectionFor(enabled.url, "agent_preview=38"),
    ]);
    assert.deepEqual(results, [preview(37), null, preview(38)]);
  } finally {
    await close(enabled.server);
    await close(disabled.server);
    await close(upstream.server);
  }
});
