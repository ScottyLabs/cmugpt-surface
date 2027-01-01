import assert from "node:assert/strict";
import { test } from "node:test";
import { CHAT_TOOLS } from "../../../web/src/components/chat/tools.ts";
import { AGENT_TOOL_IDS, sanitizeDisabledToolIds } from "./agentTools.ts";

await test("accepts and deduplicates the bus tool ID", () => {
  assert.deepEqual(sanitizeDisabledToolIds(["bus"]), ["bus"]);
  assert.deepEqual(sanitizeDisabledToolIds(["maps", "bus", "bus"]), ["maps", "bus"]);
});

await test("ignores unknown tool IDs and malformed input", () => {
  assert.deepEqual(sanitizeDisabledToolIds(["bus", "weather", 7]), ["bus"]);
  assert.deepEqual(sanitizeDisabledToolIds("bus"), []);
});

// The server discards unrecognized tool IDs, which would make their Settings toggles ineffective.
await test("frontend and server tool group IDs match", () => {
  const toggleIds = new Set(CHAT_TOOLS.map((tool) => tool.id));
  assert.deepEqual(toggleIds, new Set<string>(AGENT_TOOL_IDS));
});
