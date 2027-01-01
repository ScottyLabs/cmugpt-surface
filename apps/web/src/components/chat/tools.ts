/**
 * `CHAT_TOOLS` defines the CMU tools shown in Settings.
 *
 * The IDs of disabled tools are sent with each message. The server filters out
 * unknown IDs and forwards the rest to the Agent as `disabled_tools`. The Agent
 * then excludes those tool groups from the tools available to the model.
 *
 * Each tool ID must also appear in the server's `AGENT_TOOL_IDS` allowlist
 * (`apps/server/src/lib/agentTools.ts`).
 */
export interface ChatToolOption {
  id: string;
  label: string;
}

export const CHAT_TOOLS: readonly ChatToolOption[] = [
  { id: "maps", label: "CMUMaps" },
  { id: "courses", label: "CMUCourses" },
  { id: "eats", label: "CMUEats" },
  { id: "guide", label: "CMUGuide" },
  { id: "bus", label: "PRT Buses" },
] as const;
