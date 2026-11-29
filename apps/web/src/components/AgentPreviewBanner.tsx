import { useEffect, useState } from "react";
import { API_BASE_URL } from "@/lib/api/base.ts";

interface AgentPreviewStatus {
  pr: number;
  commit: string | null;
  running: boolean;
}

function parseStatus(body: unknown): AgentPreviewStatus | null {
  if (typeof body !== "object" || body === null || !("pr" in body) || typeof body.pr !== "number") {
    return null;
  }
  const commit = "commit" in body && typeof body.commit === "string" ? body.commit : null;
  const running = "running" in body && body.running === true;
  return { pr: body.pr, commit, running };
}

/** Show which agent pull request preview this browser uses, with a link back to the default agent. */
export function AgentPreviewBanner() {
  const [status, setStatus] = useState<AgentPreviewStatus | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    // Deployments without agent previews return 404, so the banner stays hidden.
    void fetch(`${API_BASE_URL}/api/dev/agent/status`, {
      credentials: "include",
      signal: controller.signal,
    })
      .then(async (response) => (response.ok ? parseStatus(await response.json()) : null))
      .then(setStatus)
      .catch(() => {
        setStatus(null);
      });
    return () => {
      controller.abort();
    };
  }, []);

  if (status === null) return null;
  const commit = status.commit === null ? "" : ` at ${status.commit.slice(0, 7)}`;
  return (
    <output className="fixed top-2 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-full bg-amber-100 px-4 py-1.5 text-xs text-amber-950 shadow">
      <span>
        {status.running
          ? `Agent from PR #${status.pr}${commit}`
          : `The agent preview for PR #${status.pr} is not responding`}
      </span>
      <a href={`${API_BASE_URL}/api/dev/agent?pr=`} className="font-medium underline">
        Use the staging agent
      </a>
    </output>
  );
}
