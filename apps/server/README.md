# Server

## Bark agent connection

Set `AGENT_API_URL` to the agent service and set `AGENT_SHARED_SECRET` to the same random 32+ character value configured on that service. The secret is an application-to-application bearer token: it belongs only in this server's environment and must never use a `VITE_` prefix or be sent to the browser.

Generate a local value with:

```sh
openssl rand -hex 32
```

Production startup fails when this secret is missing or too short. Authenticated OIDC subjects are deterministically hashed before being sent to the agent, so the browser cannot select or enumerate another user's memory namespace.

The memory manager exposes only durable learned facts and facts the user explicitly asked Bark to remember. It never returns raw chat turns.

## Agent pull request previews

Set `AGENT_PREVIEW_SHARED_SECRET` on staging to enable per-browser routing to Agent pull request previews. This adds two endpoints:

- `GET /api/dev/agent?pr=<number>` checks `/api/health` on the Agent preview at `https://cmugpt-agent-agent-pr-<number>.scottylabs.net`. If the check passes, the server sets an `agent_preview` cookie valid for 12 hours and redirects to the web app. Pass an empty `pr` to clear the selection. Each Agent preview's root URL redirects to this endpoint.
- `GET /api/dev/agent/status` reports the selected PR, its deployed commit, and whether the preview passes the same health check. The web app uses this information to display the active preview with a link back to the staging Agent.

With preview routing enabled, requests carrying a valid `agent_preview` cookie use the selected Agent deployment and `AGENT_PREVIEW_SHARED_SECRET`. Other requests use `AGENT_API_URL`. Chat history remains in the Surface database when switching between the staging Agent and a preview.

Both endpoints return 404 when `AGENT_PREVIEW_SHARED_SECRET` is unset. Production and Surface preview deployments leave it unset, so preview selection is disabled there.
