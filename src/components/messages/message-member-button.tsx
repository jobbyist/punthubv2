import { useEffect, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { MessageCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { useSession } from "@/components/session";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Textarea } from "@/components/ui/textarea";
import {
  DM_MAX_CHARS,
  DM_RETENTION_DAYS,
  charsLeft,
  dmErrorCode,
  fetchDmStatus,
  fetchThreadWith,
  sendDm,
  type DmStatus,
} from "@/lib/direct-messages";

/**
 * Message button on a member's profile. Appears only when a message could be sent (both opted in, same Mini-League or
 * Pro and Tipster Support), or points the viewer at their own switch. Existing conversations open directly; a first
 * message is written in a bottom sheet.
 */
export function MessageMemberButton({
  profileId,
  username,
}: {
  profileId: string;
  username: string;
}) {
  const { t } = useTranslation("messages");
  const { user } = useSession();
  const navigate = useNavigate();
  const [status, setStatus] = useState<DmStatus | null>(null);
  const [threadId, setThreadId] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const isSelf = user?.id === profileId;

  useEffect(() => {
    if (!user || isSelf) return;
    let live = true;
    fetchDmStatus(profileId).then((s) => live && setStatus(s));
    fetchThreadWith(profileId).then((id) => live && setThreadId(id));
    return () => {
      live = false;
    };
  }, [user, isSelf, profileId]);

  if (!user || isSelf || status === null) return null;

  if (status === "my_setting_off") {
    return (
      <Button asChild variant="outline" className="min-h-11 rounded-full">
        <Link to="/account/privacy" hash="messages">
          <MessageCircle className="size-4" aria-hidden />
          {t("profile.turnOn")}
        </Link>
      </Button>
    );
  }
  if (status !== "ok") {
    return threadId ? (
      <Button asChild variant="outline" className="min-h-11 rounded-full">
        <Link to="/messages/$threadId" params={{ threadId }}>
          <MessageCircle className="size-4" aria-hidden />
          {t("profile.open")}
        </Link>
      </Button>
    ) : null;
  }

  async function send() {
    setBusy(true);
    try {
      const id = await sendDm(profileId, text);
      toast.success(t("profile.sent"));
      setOpen(false);
      setText("");
      void navigate({ to: "/messages/$threadId", params: { threadId: id } });
    } catch (error) {
      toast.error(t(`error.${dmErrorCode(error instanceof Error ? error.message : undefined)}`));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {threadId ? (
        <Button asChild className="min-h-11 rounded-full">
          <Link to="/messages/$threadId" params={{ threadId }}>
            <MessageCircle className="size-4" aria-hidden />
            {t("profile.open")}
          </Link>
        </Button>
      ) : (
        <Button className="min-h-11 rounded-full" onClick={() => setOpen(true)}>
          <MessageCircle className="size-4" aria-hidden />
          {t("profile.message")}
        </Button>
      )}
      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>{t("profile.sheetTitle", { username })}</DrawerTitle>
            <DrawerDescription>{t("profile.sheetLead", { username })}</DrawerDescription>
          </DrawerHeader>
          <div className="px-4 pb-6">
            <Textarea
              value={text}
              maxLength={DM_MAX_CHARS}
              rows={4}
              onChange={(e) => setText(e.target.value)}
              placeholder={t("thread.placeholder")}
              aria-label={t("thread.placeholder")}
              className="rounded-xl"
            />
            <p className="mt-2 text-xs text-muted-foreground">
              {t("thread.charsLeft", { count: charsLeft(text) })} ·{" "}
              {t("thread.rules", { days: DM_RETENTION_DAYS })}
            </p>
            <Button
              className="mt-4 min-h-11 w-full rounded-full"
              disabled={busy || !text.trim()}
              onClick={() => void send()}
            >
              {busy ? t("thread.sending") : t("thread.send")}
            </Button>
          </div>
        </DrawerContent>
      </Drawer>
    </>
  );
}
