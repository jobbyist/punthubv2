import { Link, useNavigate } from "@tanstack/react-router";
import { Mail, ShieldCheck, X } from "lucide-react";
import { toast } from "sonner";

import { useSession } from "@/components/session";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { supabase } from "@/integrations/supabase/client";

function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" className="size-[18px]" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.2C12.4 13.6 17.7 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.1 24.6c0-1.6-.1-3.1-.4-4.6H24v9h12.4c-.5 2.9-2.1 5.3-4.5 6.9l7.3 5.7c4.3-4 6.9-9.9 6.9-17z"
      />
      <path
        fill="#FBBC05"
        d="M10.5 28.6A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.1.8-4.6l-7.9-6.2A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.9-6.2z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.3-5.7c-2 1.4-4.6 2.3-8.6 2.3-6.3 0-11.6-4.1-13.5-9.9l-7.9 6.2C6.5 42.6 14.6 48 24 48z"
      />
    </svg>
  );
}

/**
 * Shared Vaul auth entry point. It never opens for a member with a loaded session.
 * Email verification, account creation and the existing onboarding steps remain on /join.
 */
export function AuthBottomSheet({
  open,
  next,
  onClose,
}: {
  open: boolean;
  next?: string;
  onClose?: () => void;
}) {
  const { loading, isSignedIn } = useSession();
  const navigate = useNavigate();
  const visible = open && !loading && !isSignedIn;
  const returnTo = next?.startsWith("/") && !next.startsWith("//") ? next : "/discover";

  const continueWithGoogle = async () => {
    const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(returnTo)}`;
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo },
    });
    if (error) toast.error("Google sign-in could not start. Please try email instead.");
  };

  const continueWithEmail = (mode: "signin" | "create") => {
    void navigate({ to: "/join", search: { mode, next: returnTo } });
  };

  return (
    <Drawer
      open={visible}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && visible) {
          if (onClose) onClose();
          else void navigate({ to: "/discover" });
        }
      }}
    >
      <DrawerContent className="mx-auto max-h-[88dvh] w-full max-w-xl rounded-t-[30px] border-border bg-background px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:px-8">
        <DrawerHeader className="mx-auto w-full max-w-md items-center gap-0 px-1 pb-2 pt-7 text-center">
          <DrawerClose asChild>
            <button
              type="button"
              aria-label="Close sign in"
              className="absolute right-5 top-7 grid size-9 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <X className="size-5" aria-hidden="true" />
            </button>
          </DrawerClose>
          <div
            className="mb-7 grid size-20 place-items-center rounded-[22px] bg-gradient-to-br from-emerald-400 to-emerald-600 text-2xl font-black italic tracking-tight text-white shadow-lg shadow-emerald-600/20"
            aria-hidden="true"
          >
            p.
          </div>
          <DrawerTitle className="font-display text-[25px] font-extrabold tracking-tight sm:text-[28px]">
            Sign in to make picks
          </DrawerTitle>
          <DrawerDescription className="mt-2 max-w-sm text-[15px] leading-relaxed">
            Save your predictions, build stacked picks, and follow the crowd.
          </DrawerDescription>
        </DrawerHeader>

        <div className="mx-auto mt-6 flex w-full max-w-md flex-col gap-3">
          <Button
            type="button"
            onClick={() => void continueWithGoogle()}
            className="h-[52px] w-full rounded-xl bg-[#202124] text-[15px] font-semibold text-white shadow-sm hover:bg-[#303134]"
          >
            <GoogleMark />
            Continue with Google
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => continueWithEmail("create")}
            className="h-[52px] w-full rounded-xl border-border bg-background text-[15px] font-semibold"
          >
            <Mail className="size-5" aria-hidden="true" />
            Continue with Email
          </Button>
          <p className="pt-1 text-center text-sm text-muted-foreground">
            Already a member?{" "}
            <button
              type="button"
              onClick={() => continueWithEmail("signin")}
              className="font-semibold text-foreground underline underline-offset-4 hover:text-primary"
            >
              Sign in
            </button>
          </p>
        </div>

        <div className="mx-auto mt-6 flex w-full max-w-md items-start justify-center gap-2 text-center">
          <ShieldCheck
            className="mt-0.5 size-4 shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            By continuing, you confirm that you are 18 or older and agree to Puntr’s{" "}
            <Link to="/terms" target="_blank" className="underline underline-offset-2">
              terms
            </Link>
            . Review our{" "}
            <Link to="/privacy" target="_blank" className="underline underline-offset-2">
              privacy notice
            </Link>
            .
          </p>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
