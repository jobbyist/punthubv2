import { createFileRoute } from "@tanstack/react-router";
import { AdminDashboardWorkspace } from "@/components/admin/admin-workspaces";

export const Route = createFileRoute("/admin/")({
  head: () => ({
    meta: [{ title: "Admin Dashboard | Puntr" }, { name: "robots", content: "noindex, nofollow" }],
  }),
  component: AdminDashboardWorkspace,
});
