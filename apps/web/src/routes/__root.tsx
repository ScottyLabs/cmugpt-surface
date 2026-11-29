import { createRootRoute, Outlet } from "@tanstack/react-router";
import { AgentPreviewBanner } from "@/components/AgentPreviewBanner.tsx";
import { AuthProviderIntegration } from "@/integrations/auth/AuthProvider.tsx";

export const Route = createRootRoute({
  component: () => (
    <AuthProviderIntegration>
      <Outlet />
      <AgentPreviewBanner />
    </AuthProviderIntegration>
  ),
});
