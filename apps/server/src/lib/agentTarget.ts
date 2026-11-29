// Per-request selection of the cmugpt-agent deployment.
// On staging, a tester can use the agent preview of a pull request in place of the staging agent.
// The selection is stored in AsyncLocalStorage, so agentClient.ts reads it without extra parameters.
import { AsyncLocalStorage } from "node:async_hooks";
import type { RequestHandler } from "express";
import { readCookie } from "./cookies.ts";

export const AGENT_PREVIEW_COOKIE = "agent_preview";

export interface AgentTarget {
  /** Agent base URL, without a trailing slash. */
  baseUrl: string;
  sharedSecret: string | undefined;
}

// Only plain pull request numbers are accepted, so the cookie cannot select an arbitrary host.
const PR_NUMBER_PATTERN = /^[1-9][0-9]{0,5}$/u;

const selectedTarget = new AsyncLocalStorage<AgentTarget>();

/** Return the pull request number in `value`, or null if `value` is not one. */
export function parsePrNumber(value: unknown): number | null {
  return typeof value === "string" && PR_NUMBER_PATTERN.test(value) ? Number(value) : null;
}

/** Return the base URL of the agent preview that Kennel deploys for a pull request. */
export function previewAgentUrl(pr: number): string {
  return `https://cmugpt-agent-agent-pr-${pr}.scottylabs.net`;
}

/** Return the agent preview selected for the current request, or undefined for the default agent. */
export function selectedAgentTarget(): AgentTarget | undefined {
  return selectedTarget.getStore();
}

/**
 * Return middleware that selects the agent preview named in the agent_preview cookie.
 *
 * Without a preview secret, the middleware ignores the cookie, so production always uses
 * AGENT_API_URL.
 */
export function selectAgentPreview(previewSecret: string | undefined): RequestHandler {
  return (req, _res, next) => {
    if (previewSecret === undefined || previewSecret === "") {
      next();
      return;
    }
    const pr = parsePrNumber(readCookie(req, AGENT_PREVIEW_COOKIE));
    if (pr === null) {
      next();
      return;
    }
    selectedTarget.run({ baseUrl: previewAgentUrl(pr), sharedSecret: previewSecret }, next);
  };
}
