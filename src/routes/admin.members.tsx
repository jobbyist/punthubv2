import { createFileRoute } from "@tanstack/react-router";
import { MembersWorkspace } from "@/components/admin/admin-workspaces";
export const Route = createFileRoute("/admin/members")({ component: MembersWorkspace });
