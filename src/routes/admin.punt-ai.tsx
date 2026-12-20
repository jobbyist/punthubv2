import { createFileRoute } from "@tanstack/react-router";
import { PuntAiWorkspace } from "@/components/admin/admin-workspaces";
export const Route = createFileRoute("/admin/punt-ai")({ component: PuntAiWorkspace });
