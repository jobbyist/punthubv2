import { useNavigate } from "@tanstack/react-router";
import { ArrowRight, ShieldCheck } from "lucide-react";

import { useSession } from "@/components/session";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";

export function AuthBottomSheet({ open, next }: { open: boolean; next?: string }) {
  const { loading, isSignedIn } = useSession();
  const navigate = useNavigate();
  const visible = open && !loading && !isSignedIn;

  const continueTo = (mode: "signin" | "create") => {
    void navigate({ to: "/join", search: { mode, ...(next ? { next } : {}) } });
  };

  return (
    <Drawer
      open={visible}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && visible) void navigate({ to: "/discover" });
      }}
    >
      <DrawerContent className="max-h-[88dvh] rounded-t-[28px] border-border bg-background px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <DrawerHeader className="mx-auto w-full max-w-md gap-3 px-1 pb-2 pt-7 text-left">
          <div
            className="grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary"
            aria-hidden="true"
          >
            <ShieldCheck className="size-6" />
          </div>
          <DrawerTitle className="text-2xl font-bold tracking-tight">
            Your matchday starts here
          </DrawerTitle>
          <DrawerDescription className="text-base leading-relaxed">
            Sign in or create a free Puntr account to make picks, save your favourites and join the
            conversation.
          </DrawerDescription>
        </DrawerHeader>
        <DrawerFooter className="mx-auto w-full max-w-md gap-3 px-1 pt-4">
          <Button className="h-12 w-full" onClick={() => continueTo("create")}>
            Create your free account <ArrowRight data-icon="inline-end" />
          </Button>
          <Button className="h-12 w-full" variant="outline" onClick={() => continueTo("signin")}>
            I already have an account
          </Button>
          <p className="pt-1 text-center text-xs leading-relaxed text-muted-foreground">
            By continuing, you agree to our terms and confirm you are 18 or older.
          </p>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}
