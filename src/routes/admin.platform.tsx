import { createFileRoute } from "@tanstack/react-router";
import { PlatformWorkspace } from "@/components/admin/admin-workspaces";
export const Route = createFileRoute("/admin/platform")({ component: PlatformWorkspace });
