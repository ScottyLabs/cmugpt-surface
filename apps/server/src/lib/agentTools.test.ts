import assert from "node:assert/strict";
import { test } from "node:test";
import { CHAT_TOOLS } from "../../../web/src/components/chat/tools.ts";
import { AGENT_TOOL_IDS, sanitizeDisabledToolIds } from "./agentTools.ts";

await test("the bus group can be switched off like the other tool groups", () => {
  assert.deepEqual(sanitizeDisabledToolIds(["bus"]), ["bus"]);
  assert.deepEqual(sanitizeDisabledToolIds(["maps", "bus", "bus"]), ["maps", "bus"]);
});

await test("unknown and non-string entries are dropped", () => {
  assert.deepEqual(sanitizeDisabledToolIds(["bus", "weather", 7]), ["bus"]);
  assert.deepEqual(sanitizeDisabledToolIds("bus"), []);
});

// A toggle whose id the server does not accept would silently do nothing.
await test("every Settings toggle has a matching server tool group", () => {
  const toggleIds = new Set(CHAT_TOOLS.map((tool) => tool.id));
  assert.deepEqual(toggleIds, new Set<string>(AGENT_TOOL_IDS));
});
