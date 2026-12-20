import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { GoalStepper } from "@/components/leagues/score-picks";
import { TeamLogo } from "@/components/team-logo";
import { useSession } from "@/components/session";
import { trackEvent } from "@/lib/analytics";
import { leagueErrorKey } from "@/lib/leagues-data";
import {
  fetchScoreContext,
  fetchScoresDue,
  isLocked,
  saveScorePick,
  type Score,
  type ScoreContext,
} from "@/lib/score-mode";

/**
 * PSL Mini-League scoreboard. Shown only when the member belongs to a Simple score league covering this match.
 * Saves as the member taps until kick-off and never touches public picks.
 */
export function MatchScoreBox({
  fixture,
}: {
  fixture: { id: string; home: string; away: string; kickoff_at: string; status: string };
}) {
  const { t } = useTranslation("leagues");
  const { user } = useSession();
  const [ctx, setCtx] = useState<ScoreContext[] | null>(null);
  const [score, setScore] = useState<Score | null>(null);
  const [saved, setSaved] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    if (!user) return;
    let live = true;
    fetchScoreContext(fixture.id)
      .then((rows) => {
        if (!live) return;
        setCtx(rows);
        const mine = rows.find((r) => r.my_home !== null && r.my_away !== null);
  ￿￿￿ֻǱ˞￿￿￿