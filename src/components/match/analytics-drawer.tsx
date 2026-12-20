import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { CrowdSplit } from "@/components/crowd-split";
import { Blurred } from "@/components/intel/guest-gate";
import { IntelPanel } from "@/components/intel/intel-panel";
import { useSession } from "@/components/session";
import { AskPuntAi } from "@/components/match/ask-punt-ai";
import { CompetitionBadge } from "@/components/match/competition-badge";
import { FormGuide } from "@/components/match/form-guide";
import { MatchWriteupCard } from "@/components/match/match-writeup";
import { KickoffPill } from "@/components/match/kickoff-pill";
import { TeamLogo } from "@/components/team-logo";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-mobile";
import { formatDate, formatTime } from "@/lib/format";
import {
  fetchFinishedFor,
  headToHead,
  perMatch,
  type FinishedRow,
  type TeamForm,
} from "@/lib/match/form";
import { matchModel, type MatchModel } from "@/lib/match/model";
import type { PuntAiMatch } from "@/lib/punt-ai-events";
import { fetchPicksForFixture, type PickRow } from "@/lib/pick-data";

export function puntAiMatchOf(f: DrawerFixture): PuntAiMatch {
  return {
    id: f.id,
    home: f.home,
    away: f.away,
    competit¶»§q«^