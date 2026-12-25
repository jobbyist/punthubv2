import { createFileRoute, Link, Navigate, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { ArenaLoading, ArenaMessage, bigButton } from "@/components/fantasy-arena/arena-parts";
import { Challenge } from "@/components/fantasy-arena/faceoff-parts";
import { arenaRpc } from "@/lib/fantasy-access";
import { arenaErrorKey, useArena } from "@/lib/fantasy-arena";
import type { FaceoffInvite } from "@/lib/faceoff";

export const Route = createFileRoute("/fantasy-arena/play/face-off/invite/$code")({
  component: InvitePage,
});

/** A challenge sent as a link: whoever has Arena access and opens it first can take it. */
function InvitePage() {
  const { t } = useTranslation("fantasy-arena");
  const { code } = Route.useParams();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const { data, failed } = useArena(
    () => arenaRpc<FaceoffInvite>("fantasy_faceoff_invite", { p_invite: code }),
    `faceoff-invite-${code}`,
  );
  if (failed)
    return (
      <ArenaMessage
        title={t("faceoff.goneTitle")}
        body={t("faceoff.goneBody")}
        action={
          <Link to="/fantasy-arena/play/face-off" className={bigButton}>
            {t("faceoff.someoneElse")}
          </Link>
        }
      />
    );
  if (!data) return <ArenaLoading />;
  if (!data.open || !data.from)
    return <Navigate to="/fantasy-arena/play/face-off/$id" params={{ id: data.id }} replace />;
  return (
    <Challenge
      name={`@${data.from.username}`}
      speed={data.speed ?? "slow"}
      busy={busy}
      onAccept={async () => {
        setBusy(true);
        try {
          await arenaRpc("fantasy_faceoff_answer", {
            p_id: data.id,
            p_answer: "accept",
            p_invite: code,
          });
          await navigate({
            to: "/fantasy-arena/play/face-off/$id",
            params: { id: data.id },
            replace: true,
          });
        } catch (e) {
          toast.error(t(arenaErrorKey(e)));
        } finally {
          setBusy(false);
        }
      }}
    />
  );
}
