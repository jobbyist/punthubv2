import { useEffect, type ReactNode } from "react";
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
  const next = useRouterState({
    select: (state) => state.location.href,
  });

  useEffect(() => {
    if (loading || isSignedIn) return;
    void navigate({
      to: "/join",
      search: { mode: "signin", next },
      replace: true,
    });
  }, [loading, isSignedIn, navigate, next]);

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
