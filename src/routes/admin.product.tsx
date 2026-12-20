import { createFileRoute } from "@tanstack/react-router";
import { ProductWorkspace } from "@/components/admin/admin-workspaces";
export const Route = createFileRoute("/admin/product")({ component: ProductWorkspace });
