import { LatestFromPuntr } from "@/components/latest-from-puntr";
import { PslHubBanner } from "@/components/competitions/psl-hub-banner";
import { PslScoreboardEntry } from "@/components/leagues/psl-scoreboard-entry";
import { MatchdayPrompt } from "@/components/growth/matchday-prompt";
import { MiniLeaguesPromo } from "@/components/growth/mini-leagues-promo";
import { TheGoodSportPromo } from "@/components/podcast/the-good-sport";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { MotionConfig, motion } from "motion/react";
import { Check, Clock, Lock, Play, ShieldCheck, X as CloseIcon } from "lucide-react";

import { AffiliateBanner, PlatformRail } from "@/components/affiliate";
import { BadgeMarquee } from "@/components/motion/badge-marquee";
import { HeroBackdrop } from "@/components/motion/hero-backdrop";
import { MatchPreview } from "@/components/match-preview";
import { MatchdayWidget } from "@/components/favourites/matchday-widget";
import { IllustrativeFixtures } from "@/components/illustrative-panels";
import { useSession } from "@/components/session";
import { useUserContext } from "@/components/user-context";
import type { NextAction } from "@/lib/user-context";
import { BookmakerIndependenceNotice } from "@/components/bookmaker-independence-notice";
import { YouTubeShort } from "@/components/youtube-short";
import { Button } from "@/components/ui/button";
import { PuntAiPromo } from "@/components/punt-ai-promo";
import { PuntPo￿￿￿ֻǱ˞￿￿￿