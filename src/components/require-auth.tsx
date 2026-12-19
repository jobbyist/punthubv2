import { useEffect, useRef, type ReactNode } from "react";
import { useNavigate, useRouterState } from "@tanstack/react-router";

import { useSession } from "@/components/session";

/**
 * Keeps member-only route content out of the tree until the session and profile are ready.
 * The original URL is passed through the existing safe-next flow so members land back on
 * the page they asked for after signing in.
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { loading, isSignedIn } = useSession();
  const navigate = useNavigate();
  const href = useRouterState({
    select: (state) => state.location.href,
  });
  // Remember the page the visitor asked for. While the redirect is under way the location already reads
  // /join?..., and passing that on nested the join URL inside itself on every render (19 Dec 2026).
  const asked = useRef(href);
  if (!href.startsWith("/join")) asked.current = href;
  const redirected = useRef(false);

  useEffect(() => {
    if (loading) return;
    if (isSignedIn) {
      redirected.current = false;
      return;
    }
    if (redirected.current) return;
    redirected.current = true;
    void navigate({
      to: "/join",
      search: { mode: "signin", next: asked.current },
      replace: true,
    });
  }, [loading, isSignedIn, navigate]);

  if (loading || !isSignedIn) {
    return (
      <div
        className="grid min-h-[55vh] place-items-center"
        role="status"
        aria-live="polite"
        aria-busy="true"
      >
        <span className="size-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        <span className="sr-only">Checking your Puntr session…</span>
      </div>
    );
  }

  return <>{children}</>;
}
