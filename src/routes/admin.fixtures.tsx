import { createFileRoute, redirect } from "@tanstack/react-router";

/** Legacy fixture-import URL now lands in the dedicated Football Operations workspace. */
export const Route = createFileRoute("/admin/fixtures")({
  beforeLoad: () => {
    throw redirect({ to: "/admin/football" });
  },
});
