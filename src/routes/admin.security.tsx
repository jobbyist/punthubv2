import { createFileRoute } from "@tanstack/react-router";
import { SecurityWorkspace } from "@/components/admin/admin-workspaces";
export const Route = createFileRoute("/admin/security")({ component: SecurityWorkspace });
