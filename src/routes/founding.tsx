import { createFileRoute, redirect } from "@tanstack/react-router";

/**
 * Founding Member sign-ups are closed (owner decision, 13 Dec 2026), so /founding no longer has a page: it sends
 * visitors home. Existing Founding Members keep their badges, numbers and benefits. The Annual Pass now lives on
 * /pricing#annual-pass; older links to /founding#annual-pass arrive home with the hash and are sent on from there.
 */
export const Route = createFileRoute("/founding")({
  beforeLoad: () => {
    throw redirect({ to: "/", statusCode: 301 });
  },
});
