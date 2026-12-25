import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { MessageCircle, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import {
  ArenaFailed,
  ArenaLoading,
  bigButton,
  quietButton,
  useWhen,
} from "@/components/fantasy-arena/arena-parts";
import {
  CallPitch,
  Challenge,
  ChallengeSheet,
  Countdown,
  useRivalryLine,
} from "@/components/fantasy-arena/faceoff-parts";
import { Backdrop, storyTitle } from "@/components/fantasy-arena/story/story-parts";
import { useSession } from "@/components/session";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { UserAvatar } from "@/components/user-avatar";
import { arenaRpc } from "@/lib/fantasy-access";
import { arenaErrorKey, useArena } from "@/lib/fantasy-arena";
import {
  ATTACKS,
  DEFENCES,
  faceoffRefresh,
  QUICK_LINES,
  scoreAfter,
  type FaceoffCall,
  type FaceoffHome,
  type FaceoffMatch,
  type FaceoffMoment,
} from "@/lib/faceoff";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/fantasy-arena/play/face-off/$id")({ component: MatchPage });

const OUTCOME_COLOR = (m: FaceoffMoment) =>
  m.outcome === "half"
    ? "text-[var(--arena-gold)]"
    : (m.outcome === "goal") === m.attacking
      ? "text-primary"
      : "text-[#FF9B7A]";

function MatchPage() {
  const { t } = useTranslation("fantasy-arena");
  const { id } = Route.useParams();
  const { data, failed, reload } = useArena(
    () => arenaRpc<FaceoffMatch>("fantasy_faceoff", { p_id: id }),
    `faceoff-${id}`,
    faceoffRefresh,
  );
  // What a tap sent back is newer than the last read until the next one lands.
  const [local, setLocal] = useState<FaceoffMatch | null>(null);
  if (failed)
    return (
      <div className="space-y-4">
        <ArenaFailed onRetry={reload} />
        <Link to="/fantasy-arena/play/face-off" className={cn(quietButton, "w-full")}>
          {t("faceoff.back")}
        </Link>
      </div>
    );
  if (!data) return <ArenaLoading />;
  const match =
    local && local.id === data.id && Date.parse(local.now) > Date.parse(data.now) ? local : data;
  return <Match key={id} match={match} onChange={setLocal} reload={reload} />;
}

function Match({
  match,
  onChange,
  reload,
}: {
  match: FaceoffMatch;
  onChange: (m: FaceoffMatch) => void;
  reload: () => void;
}) {
  const { t } = useTranslation("fantasy-arena");
  const { profile } = useSession();
  // Moments this member has already watched. A new one is shown before anything else.
  const [seen, setSeen] = useState(match.moments.length);
  const [busy, setBusy] = useState(false);
  const [talk, setTalk] = useState(false);
  const [read, setRead] = useState(match.lines.at(-1)?.id ?? 0);
  const them = match.them ? `@${match.them.username}` : t("faceoff.practiceSide");
  const reveal = match.moments[seen] ?? null;
  const score = scoreAfter(match.moments, reveal ? seen + 1 : seen);
  const unread = match.lines.some((l) => !l.mine && l.id > read);

  async function act(fn: string, args: Record<string, unknown>) {
    setBusy(true);
    try {
      onChange(await arenaRpc<FaceoffMatch>(fn, { p_id: match.id, ...args }));
      return true;
    } catch (e) {
      toast.error(t(arenaErrorKey(e)));
      reload();
      return false;
    } finally {
      setBusy(false);
    }
  }

  const over = match.status !== "active" && !reveal;
  if (match.status === "pending")
    return <Pending match={match} act={act} busy={busy} them={them} />;
  if (over && match.status !== "finished") return <CalledOff match={match} them={them} />;
  const last = reveal ?? null;
  const side = last ? last.attacking : match.attacking;
  const state = (mine: boolean) =>
    last
      ? t(last.attacking === mine ? "faceoff.attacking" : "faceoff.defending")
      : (mine ? match.my_call : match.their_call_in)
        ? t("faceoff.callMade")
        : t("faceoff.choosing");
  return (
    <div className="mx-auto max-w-[520px] space-y-4">
      <header className="flex items-center justify-between gap-3">
        <Link
          to="/fantasy-arena/play/face-off"
          aria-label={t("faceoff.leave")}
          className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-card hover:bg-muted"
        >
          <X className="size-5" aria-hidden />
        </Link>
        <p className="text-sm font-semibold text-muted-foreground">
          {over
            ? t(match.kind === "practice" ? "faceoff.practice" : "faceoff.title")
            : t(side ? "faceoff.momentAttack" : "faceoff.momentDefend", {
                n: last ? last.moment : match.moment,
              })}
        </p>
        {match.can_talk ? (
          <button
            type="button"
            onClick={() => {
              setTalk(true);
              setRead(match.lines.at(-1)?.id ?? 0);
            }}
            aria-label={t(unread ? "faceoff.talkNew" : "faceoff.talk")}
            className="relative grid size-11 shrink-0 place-items-center rounded-[14px] bg-card hover:bg-muted"
          >
            <MessageCircle className="size-5" aria-hidden />
            {unread && (
              <span className="absolute right-2 top-2 size-2.5 rounded-full bg-[var(--arena-gold)]" />
            )}
          </button>
        ) : (
          <span className="size-11" />
        )}
      </header>
      {over ? (
        <Result match={match} them={them} />
      ) : (
        <>
          <div className="flex items-start justify-between">
            <Side name={t("faceoff.you")} note={state(true)}>
              <UserAvatar
                username={profile?.username ?? "?"}
                url={profile?.avatar_url}
                alt=""
                className="size-14 rounded-[18px]"
              />
            </Side>
            <p
              key={`${score.me}-${score.them}`}
              aria-live="polite"
              aria-label={t("story.score", { us: score.me, them: score.them })}
              className="arena-pop font-display text-[54px] font-black leading-[64px] tracking-[-0.055em] tnum"
            >
              {score.me} – {score.them}
            </p>
            <Side name={them} note={state(false)}>
              <UserAvatar
                username={match.them?.username ?? "P"}
                url={match.them?.avatar_url}
                alt=""
                className="size-14 rounded-[18px]"
              />
            </Side>
          </div>
          {last ? (
            <Reveal
              moment={last}
              them={them}
              final={seen + 1 >= match.moments.length && match.status === "finished"}
              onNext={() => setSeen(seen + 1)}
            />
          ) : match.my_call ? (
            <Waiting match={match} them={them} reload={reload} />
          ) : (
            <Choose
              key={match.moment}
              match={match}
              busy={busy}
              reload={reload}
              onLock={(call) =>
                void act("fantasy_faceoff_call", { p_moment: match.moment, p_call: call })
              }
            />
          )}
        </>
      )}
      <TunnelTalk
        match={match}
        them={them}
        open={talk}
        onClose={() => {
          setTalk(false);
          setRead(match.lines.at(-1)?.id ?? 0);
        }}
        say={(line) => act("fantasy_faceoff_say", { p_line: line })}
      />
    </div>
  );
}

function Side({ name, note, children }: { name: string; note: string; children: React.ReactNode }) {
  return (
    <div className="flex w-[104px] flex-col items-center gap-1 text-center">
      {children}
      <span className="max-w-full truncate text-[15px] font-bold">{name}</span>
      <span className="text-[13px] text-muted-foreground">{note}</span>
    </div>
  );
}

function Choose({
  match,
  busy,
  onLock,
  reload,
}: {
  match: FaceoffMatch;
  busy: boolean;
  onLock: (call: FaceoffCall) => void;
  reload: () => void;
}) {
  const { t } = useTranslation("fantasy-arena");
  const calls: readonly FaceoffCall[] = match.attacking ? ATTACKS : DEFENCES;
  const [pick, setPick] = useState<FaceoffCall | null>(null);
  return (
    <>
      <CallPitch
        attack={match.attacking ? pick : null}
        defence={match.attacking ? null : pick}
        className="h-[250px]"
      />
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h1 className={cn(storyTitle, "text-[25px] font-extrabold")}>
            {t(match.attacking ? "faceoff.askAttack" : "faceoff.askDefend")}
          </h1>
          {match.deadline && (
            <Countdown deadline={match.deadline} now={match.now} onDone={reload} />
          )}
        </div>
        {match.my_missed > 0 && (
          <p role="status" className="rounded-2xl bg-muted px-4 py-3 text-sm">
            {t("faceoff.warned")}
          </p>
        )}
        <div role="radiogroup" aria-label={t("story.yourCall")} className="grid grid-cols-3 gap-2">
          {calls.map((c) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={pick === c}
              onClick={() => setPick(c)}
              className={cn(
                "min-h-[92px] rounded-[18px] border-2 p-2 font-bold leading-tight transition-colors",
                pick === c ? "border-primary bg-[#143321]" : "border-input bg-muted",
              )}
            >
              {t(`faceoff.call.${c}`)}
            </button>
          ))}
        </div>
        <p aria-live="polite" className="min-h-[45px] text-[15px] leading-relaxed text-[#D5DDD7]">
          {pick ? t(`faceoff.tip.${pick}`) : t("faceoff.secret")}
        </p>
        <button
          type="button"
          disabled={!pick || busy}
          className={cn(bigButton, "!w-full")}
          onClick={() => pick && onLock(pick)}
        >
          {t("faceoff.lock")}
        </button>
      </div>
    </>
  );
}

function Waiting({
  match,
  them,
  reload,
}: {
  match: FaceoffMatch;
  them: string;
  reload: () => void;
}) {
  const { t } = useTranslation("fantasy-arena");
  return (
    <>
      <CallPitch
        attack={match.attacking ? match.my_call : null}
        defence={match.attacking ? null : match.my_call}
        className="h-[250px]"
      />
      <div role="status" className="space-y-3 text-center">
        <h1 className={cn(storyTitle, "text-[25px] font-extrabold")}>
          {t("faceoff.locked", { call: t(`faceoff.call.${match.my_call!}`) })}
        </h1>
        <p className="text-[#D5DDD7]">
          {t(match.speed === "live" ? "faceoff.waitLive" : "faceoff.waitSlow", { name: them })}
        </p>
        {match.deadline && <Countdown deadline={match.deadline} now={match.now} onDone={reload} />}
      </div>
    </>
  );
}

function Reveal({
  moment,
  them,
  final,
  onNext,
}: {
  moment: FaceoffMoment;
  them: string;
  final: boolean;
  onNext: () => void;
}) {
  const { t } = useTranslation("fantasy-arena");
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus({ preventScroll: true }), [moment.moment]);
  const attack = moment.attacking ? moment.mine : moment.theirs;
  const defence = moment.attacking ? moment.theirs : moment.mine;
  const side = moment.attacking ? "attack" : "defend";
  return (
    <>
      <CallPitch attack={attack} defence={defence} className="h-[230px]" />
      <div className="arena-pop space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <p className="rounded-[18px] border-2 border-primary bg-[#143321] px-3.5 py-2.5">
            <span className="block text-[13px] text-[#D5DDD7]">
              {t(moment.my_auto ? "faceoff.autoCall" : "story.yourCall")}
            </span>
            <strong className="block text-[17px]">{t(`faceoff.call.${moment.mine}`)}</strong>
          </p>
          <p className="rounded-[18px] border-2 border-[var(--arena-gold)] bg-[#2A230B] px-3.5 py-2.5">
            <span className="block truncate text-[13px] text-[#D5DDD7]">
              {t("faceoff.theyChose", { name: them })}
            </span>
            <strong className="block text-[17px]">{t(`faceoff.call.${moment.theirs}`)}</strong>
          </p>
        </div>
        <div aria-live="polite" className="space-y-1">
          <h1
            ref={heading}
            tabIndex={-1}
            className={cn(storyTitle, "text-[44px] outline-none", OUTCOME_COLOR(moment))}
          >
            {t(`faceoff.outcome.${side}.${moment.outcome}`)}
          </h1>
          <p className="leading-relaxed text-[#D5DDD7]">
            {t(`faceoff.why.${side}.${attack}.${defence}`)}
          </p>
        </div>
        <button type="button" className={cn(bigButton, "!w-full")} onClick={onNext}>
          {t(final ? "faceoff.seeResult" : "story.nextMoment")}
        </button>
      </div>
    </>
  );
}

function Result({ match, them }: { match: FaceoffMatch; them: string }) {
  const { t } = useTranslation("fantasy-arena");
  const navigate = useNavigate();
  const rivalry = useRivalryLine();
  const [entry, setEntry] = useState<FaceoffHome | null>(null);
  const [again, setAgain] = useState(false);
  const [busy, setBusy] = useState(false);
  const result = match.result ?? "draw";
  const open = (m: FaceoffMatch) =>
    void navigate({ to: "/fantasy-arena/play/face-off/$id", params: { id: m.id } });

  async function rematch() {
    setBusy(true);
    try {
      if (match.kind === "practice")
        open(await arenaRpc<FaceoffMatch>("fantasy_faceoff_create", { p_practice: true }));
      else {
        setEntry(await arenaRpc<FaceoffHome>("fantasy_faceoff_home"));
        setAgain(true);
      }
    } catch (e) {
      toast.error(t(arenaErrorKey(e)));
    } finally {
      setBusy(false);
    }
  }
  const bar = (m: FaceoffMoment) =>
    m.outcome !== "goal" ? "bg-[#55605A]" : m.attacking ? "bg-primary" : "bg-[#FF9B7A]";
  return (
    <div className="space-y-4">
      <div className="relative h-[230px] overflow-hidden rounded-3xl bg-card">
        <Backdrop set="tunnel" />
        <div className="absolute inset-x-0 bottom-5 text-center">
          <p
            aria-label={t("story.score", { us: match.my_goals, them: match.their_goals })}
            className="font-display text-[84px] font-black leading-[.9] tracking-[-0.06em] tnum"
          >
            {match.my_goals} – {match.their_goals}
          </p>
          <h1 className="pt-2 font-display text-[25px] font-extrabold tracking-tight">
            {t(`faceoff.result.${result}`, { name: them })}
          </h1>
        </div>
      </div>
      {(match.forfeit || (match.my_goals === match.their_goals && result !== "draw")) && (
        <p className="text-center text-[15px] text-[#D5DDD7]">
          {t(match.forfeit ? `faceoff.forfeit.${result}` : `faceoff.halves.${result}`)}
        </p>
      )}
      {match.moments.length > 0 && (
        <ol aria-label={t("faceoff.sixMoments")} className="flex gap-1.5">
          {match.moments.map((m) => (
            <li key={m.moment} className="flex flex-1 flex-col items-center gap-1.5">
              <span aria-hidden="true" className={cn("h-2.5 w-full rounded-full", bar(m))} />
              <span className="text-center text-xs leading-tight text-[#D5DDD7]">
                {t(
                  `faceoff.short.${m.outcome === "goal" ? (m.attacking ? "for" : "against") : m.outcome}`,
                )}
              </span>
            </li>
          ))}
        </ol>
      )}
      {match.rivalry && (
        <p className="rounded-[20px] bg-card px-4 py-4 text-center font-bold">
          {rivalry(match.rivalry)}
        </p>
      )}
      <button
        type="button"
        disabled={busy}
        className={cn(bigButton, "!w-full")}
        onClick={() => void rematch()}
      >
        {t(match.kind === "practice" ? "faceoff.practiseAgain" : "faceoff.rematch")}
      </button>
      <Link
        to="/fantasy-arena/play/face-off"
        className={cn(quietButton, "min-h-[50px] w-full text-base")}
      >
        {t("faceoff.back")}
      </Link>
      {entry && match.them && (
        <ChallengeSheet
          to={again ? match.them.username : undefined}
          entry={entry}
          onClose={() => setAgain(false)}
          onSent={open}
        />
      )}
    </div>
  );
}

function Pending({
  match,
  act,
  busy,
  them,
}: {
  match: FaceoffMatch;
  act: (fn: string, args: Record<string, unknown>) => Promise<boolean>;
  busy: boolean;
  them: string;
}) {
  const { t } = useTranslation("fantasy-arena");
  const when = useWhen();
  const link = match.invite
    ? `https://puntr.co.za/fantasy-arena/play/face-off/invite/${match.invite}`
    : null;
  const share = async () => {
    if (!link) return;
    try {
      if (navigator.share) await navigator.share({ text: t("faceoff.shareText"), url: link });
      else {
        await navigator.clipboard.writeText(link);
        toast.success(t("story.copied"));
      }
    } catch {
      /* closed the share sheet */
    }
  };
  if (!match.mine)
    return (
      <Challenge
        name={them}
        speed={match.speed}
        busy={busy}
        onAccept={() => act("fantasy_faceoff_answer", { p_answer: "accept" })}
        onDecline={() => act("fantasy_faceoff_answer", { p_answer: "decline" })}
      />
    );
  return (
    <div className="mx-auto max-w-[520px] space-y-4 text-center">
      <div className="relative h-[230px] overflow-hidden rounded-3xl bg-card">
        <Backdrop set="tunnel" />
      </div>
      <h1 className={cn(storyTitle, "text-3xl")}>
        {link ? t("faceoff.linkReady") : t("faceoff.sentTo", { name: them })}
      </h1>
      <p className="leading-relaxed text-[#D5DDD7]">
        {t(link ? "faceoff.linkBody" : "faceoff.sentBody", {
          when: match.expires_at ? when(match.expires_at) : "",
        })}
      </p>
      {link && (
        <button type="button" className={cn(bigButton, "!w-full")} onClick={() => void share()}>
          {t("faceoff.shareLink")}
        </button>
      )}
      <button
        type="button"
        disabled={busy}
        className={cn(quietButton, "min-h-[50px] w-full text-base")}
        onClick={() => void act("fantasy_faceoff_answer", { p_answer: "cancel" })}
      >
        {t("faceoff.cancel")}
      </button>
      <Link
        to="/fantasy-arena/play/face-off"
        className={cn(quietButton, "min-h-[50px] w-full text-base")}
      >
        {t("faceoff.back")}
      </Link>
    </div>
  );
}

/** Declined, cancelled or not accepted in time: the entry is back. */
function CalledOff({ match, them }: { match: FaceoffMatch; them: string }) {
  const { t } = useTranslation("fantasy-arena");
  return (
    <div className="mx-auto max-w-[520px] space-y-4 text-center">
      <div className="relative h-[230px] overflow-hidden rounded-3xl bg-card">
        <Backdrop set="tunnel" />
      </div>
      <h1 className={cn(storyTitle, "text-3xl")}>
        {match.entry?.returned
          ? t(match.entry.free ? "faceoff.freeBack" : "faceoff.creditBack")
          : t(`faceoff.over.${match.status}`)}
      </h1>
      <p className="leading-relaxed text-[#D5DDD7]">
        {t(`faceoff.offBody.${match.status}`, {
          name: match.them ? them : t("faceoff.nobody"),
        })}
      </p>
      <Link to="/fantasy-arena/play/face-off" className={cn(bigButton, "!w-full")}>
        {t("faceoff.someoneElse")}
      </Link>
    </div>
  );
}

function TunnelTalk({
  match,
  them,
  open,
  onClose,
  say,
}: {
  match: FaceoffMatch;
  them: string;
  open: boolean;
  onClose: () => void;
  say: (line: string) => Promise<boolean>;
}) {
  const { t } = useTranslation("fantasy-arena");
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const count = match.lines.length;
  useEffect(() => {
    if (open) end.current?.scrollIntoView({ block: "end" });
  }, [open, count]);
  return (
    <Drawer open={open} onOpenChange={(o) => !o && onClose()}>
      <DrawerContent className="stage arena">
        <div className="mx-auto w-full max-w-[520px] px-4 pb-6">
          <DrawerHeader className="px-0">
            <DrawerTitle className="font-display text-xl font-extrabold">
              {t("faceoff.talk")}
            </DrawerTitle>
            <DrawerDescription>{t("faceoff.talkBody", { name: them })}</DrawerDescription>
          </DrawerHeader>
          <div
            aria-live="polite"
            className="flex max-h-[38vh] flex-col gap-2.5 overflow-y-auto pb-4"
          >
            {count === 0 && (
              <p className="py-6 text-center text-sm text-muted-foreground">
                {t("faceoff.talkEmpty")}
              </p>
            )}
            {match.lines.map((l) => (
              <p
                key={l.id}
                className={cn(
                  "max-w-[270px] px-4 py-2.5 leading-snug",
                  l.mine
                    ? "self-end rounded-[20px_20px_6px_20px] bg-primary text-primary-foreground"
                    : "self-start rounded-[20px_20px_20px_6px] bg-[#26332A]",
                )}
              >
                <span className="sr-only">{l.mine ? t("faceoff.you") : them}: </span>
                {t(`faceoff.line.${l.line}`)}
              </p>
            ))}
            <div ref={end} />
          </div>
          <div role="group" aria-label={t("faceoff.quick")} className="flex flex-wrap gap-2">
            {QUICK_LINES.map((l) => (
              <button
                key={l}
                type="button"
                disabled={busy || !match.can_talk}
                className="min-h-11 rounded-full border border-input bg-muted px-4 text-[15px] font-semibold disabled:opacity-60"
                onClick={() => {
                  setBusy(true);
                  void say(l).finally(() => setBusy(false));
                }}
              >
                {t(`faceoff.line.${l}`)}
              </button>
            ))}
          </div>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
