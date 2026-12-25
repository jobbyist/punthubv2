import { useRouterState } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { AuthBottomSheet } from "@/components/auth-bottom-sheet";
import { useSession } from "@/components/session";

/** Keeps protected route content out of the tree until a member session is ready. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { loading, isSignedIn } = useSession();
  const href = useRouterState({ select: (state) => state.location.href });

  if (loading || !isSignedIn) {
    return (
      <>
        <div
          className="grid min-h-[55vh] place-items-center"
          role="status"
          aria-live="polite"
          aria-busy="true"
        >
          <span className="size-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <span className="sr-only">Checking your Puntr session…</span>
        </div>
        <AuthBottomSheet open={!loading && !isSignedIn} next={href} />
      </>
    );
  }

  return <>{children}</>;
}
