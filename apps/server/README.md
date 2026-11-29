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

On staging, `AGENT_PREVIEW_SHARED_SECRET` holds the shared secret of the agent's preview deployments. With it set, the server can send a browser's agent calls to the agent preview of a pull request:

- `GET /api/dev/agent?pr=<number>` checks that `https://cmugpt-agent-agent-pr-<number>.scottylabs.net` is running, sets a 12-hour `agent_preview` cookie, and redirects to the web app. An empty `pr` clears the cookie. Each agent preview's root URL redirects here.
- `GET /api/dev/agent/status` reports the selected pull request, its deployed commit, and whether it is running. The web app uses it to show a banner with a link back to the staging agent.

Requests with the cookie send every agent call to the preview, authenticated with `AGENT_PREVIEW_SHARED_SECRET`. Other requests keep using `AGENT_API_URL`. Chats are stored in this server's database, so the staging agent and the preview share them. Both routes return 404 when `AGENT_PREVIEW_SHARED_SECRET` is unset, as it is in production and in Surface previews.
