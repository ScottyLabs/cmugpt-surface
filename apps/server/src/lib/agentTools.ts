/**
 * CMU tool groups that users can disable in Settings. Each ID matches the
 * prefix of the group's MCP tool names (`maps_get_path`, `eats_get_all_...`).
 * The Agent excludes disabled groups from the tools it binds to the model.
 *
 * Keep these IDs in sync with the Settings toggles defined in
 * `apps/web/src/components/chat/tools.ts`. The server discards unrecognized
 * tool IDs before forwarding requests to the Agent.
 */
export const AGENT_TOOL_IDS = ["maps", "courses", "eats", "guide", "bus"] as const;

export type AgentToolId = (typeof AGENT_TOOL_IDS)[number];

function isAgentToolId(value: unknown): value is AgentToolId {
  return typeof value === "string" && AGENT_TOOL_IDS.some((id) => id === value);
}

/**
 * Normalize a client-supplied disabled-tool list: keep only known IDs, drop
 * duplicates. Unknown entries are ignored rather than rejected: a stale client
 * naming a tool this server hasn't heard of should still get an answer.
 */
export function sanitizeDisabledToolIds(value: unknown): AgentToolId[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const seen = new Set<AgentToolId>();
  for (const entry of value) {
    if (isAgentToolId(entry)) {
      seen.add(entry);
    }
  }
  return [...seen];
}
