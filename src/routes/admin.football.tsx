import { createFileRoute } from "@tanstack/react-router";
import { FootballWorkspace } from "@/components/admin/admin-workspaces";
export const Route = createFileRoute("/admin/football")({ component: FootballWorkspace });
