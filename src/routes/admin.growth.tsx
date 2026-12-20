import { createFileRoute } from "@tanstack/react-router";
import { GrowthWorkspace } from "@/components/admin/admin-workspaces";
export const Route = createFileRoute("/admin/growth")({ component: GrowthWorkspace });
