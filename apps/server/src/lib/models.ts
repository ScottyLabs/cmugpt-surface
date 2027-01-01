/**
 * Curated list of LLM models the user can pick from. The `id` is the
 * OpenRouter model slug forwarded to the Agent's `/agent/respond` endpoint.
 * Surface UX assumes 4-6 options.
 *
 * Select models that offer a good balance of cost and response quality. All
 * listed models must support tool calling, which the Agent needs to retrieve
 * campus data. The first entry is the default for new users.
 *
 * New model IDs must be included in the Agent's `ALLOWED_MODELS` setting before
 * they are exposed in Surface. Deploy the Agent update first.
 */
export interface AgentModelOption {
  id: string;
  label: string;
}

export const AGENT_MODELS: readonly AgentModelOption[] = [
  { id: "openai/gpt-6-luna", label: "GPT-6 Luna" },
  { id: "meta/muse-ember-1.1", label: "Muse Ember 1.1" },
  { id: "deepseek/deepseek-v4.1-flash-1214", label: "DeepSeek V4.1 Flash" },
  { id: "google/gemini-3.5-flash-lite", label: "Gemini 3.5 Flash Lite" },
] as const;

export const DEFAULT_MODEL_ID = AGENT_MODELS[0]?.id ?? "openai/gpt-6-luna";

export function isValidModelId(value: string): boolean {
  return AGENT_MODELS.some((m) => m.id === value);
}
