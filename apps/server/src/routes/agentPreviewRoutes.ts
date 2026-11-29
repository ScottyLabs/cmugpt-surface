// Routes that switch a browser between the default agent and an agent pull request preview.
// Each agent preview redirects its root URL to /api/dev/agent?pr=N on staging.
import {
  type CookieOptions,
  type Request,
  type RequestHandler,
  type Response,
  Router,
} from "express";
import { AGENT_PREVIEW_COOKIE, parsePrNumber, previewAgentUrl } from "../lib/agentTarget.ts";
import { asyncHandler } from "../lib/asyncHandler.ts";
import { readCookie } from "../lib/cookies.ts";
import { siblingWebOrigin } from "../lib/originMatcher.ts";

// The preview selection expires after 12 hours so that testers do not keep using it by accident.
const PREVIEW_COOKIE_MAX_AGE_MS = 12 * 60 * 60 * 1000;
const HEALTH_TIMEOUT_MS = 5000;

interface PreviewHealth {
  commit: string | null;
}

/**
 * Return the health of the agent preview for a pull request, or null if it is not running.
 *
 * Kennel returns HTTP 200 with an empty body for a host without a deployment.
 * The check therefore requires the agent's JSON health response.
 */
async function readPreviewHealth(pr: number): Promise<PreviewHealth | null> {
  try {
    const response = await fetch(`${previewAgentUrl(pr)}/api/health`, {
      redirect: "error",
      signal: AbortSignal.timeout(HEALTH_TIMEOUT_MS),
    });
    if (!response.ok) return null;
    const body: unknown = await response.json();
    if (typeof body !== "object" || body === null || !("status" in body) || body.status !== "ok") {
      return null;
    }
    const commit = "commit" in body && typeof body.commit === "string" ? body.commit : null;
    return { commit };
  } catch {
    return null;
  }
}

/** Return the agent_preview cookie attributes, which match those of the session cookie. */
function previewCookieOptions(appUrl: string): CookieOptions {
  const secure = appUrl.startsWith("https");
  return { httpOnly: true, sameSite: secure ? "none" : "lax", secure, path: "/" };
}

/** Return the handler that selects an agent preview and redirects to the web app. */
function switchAgentHandler(appUrl: string): RequestHandler {
  const cookieOptions = previewCookieOptions(appUrl);
  const webOrigin = siblingWebOrigin(appUrl) ?? new URL(appUrl).origin;

  return asyncHandler(async (req: Request, res: Response) => {
    // An empty pr parameter switches back to the default agent.
    const raw = req.query["pr"];
    if (raw === undefined || raw === "") {
      res.clearCookie(AGENT_PREVIEW_COOKIE, cookieOptions);
      res.redirect(`${webOrigin}/`);
      return;
    }
    const pr = parsePrNumber(raw);
    if (pr === null) {
      res.status(400).type("text/plain").send("The pr parameter must be a pull request number.");
      return;
    }
    if ((await readPreviewHealth(pr)) === null) {
      res.status(404).type("text/plain").send(`The agent preview for PR #${pr} is not running.`);
      return;
    }
    res.cookie(AGENT_PREVIEW_COOKIE, String(pr), {
      ...cookieOptions,
      maxAge: PREVIEW_COOKIE_MAX_AGE_MS,
    });
    res.redirect(`${webOrigin}/`);
  });
}

/** Report the agent preview selected by the request's cookie and whether it is running. */
async function reportStatus(req: Request, res: Response): Promise<void> {
  const pr = parsePrNumber(readCookie(req, AGENT_PREVIEW_COOKIE));
  if (pr === null) {
    res.status(200).json({ pr: null, commit: null, running: false });
    return;
  }
  const health = await readPreviewHealth(pr);
  res.status(200).json({ pr, commit: health?.commit ?? null, running: health !== null });
}

/**
 * Return the router for /api/dev/agent and /api/dev/agent/status.
 *
 * Without a preview secret, the router has no routes, so both paths return 404.
 */
export function createAgentPreviewRouter(options: {
  previewSecret: string | undefined;
  appUrl: string;
}): Router {
  const router = Router();
  if (options.previewSecret === undefined || options.previewSecret === "") {
    return router;
  }
  router.get("/api/dev/agent", switchAgentHandler(options.appUrl));
  router.get("/api/dev/agent/status", asyncHandler(reportStatus));
  return router;
}
