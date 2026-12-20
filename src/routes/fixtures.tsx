import { BuilderPrompt } from "@/components/slips/builder-prompt";
import { PslHubBanner } from "@/components/competitions/psl-hub-banner";
import { PslScoreboardEntry } from "@/components/leagues/psl-scoreboard-entry";
import { RequireAuth } from "@/components/require-auth";
import { FestiveJoinCard } from "@/components/growth/festive-join-card";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { AnimatePresence, LayoutGroup, MotionConfig, motion } from "motion/react";
import { ArrowRight, LayoutGrid, List, Search, X, Radar } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { EmptyState } from "@/components/empty-state";
import { AffiliateBanner } from "@/components/affiliate";
import { AppShell, PageHeading } from "@/components/layout/app-shell";
import { AnalyticsDrawer } from "@/components/match/analytics-drawer";
import { CompetitionBadge } from "@/components/match/competition-badge";
import { PslFlagBadges } from "@/components/psl/flag-badges";
import { pinPslFirst } from "@/lib/psl/flags";
import { FilterChips, type FilterChip } from "@/components/match/filter-chips";
import { FormGuide } from "@/components/match/form-guide";
import { KickoffPill } from "@/components/match/kickoff-pill";
import { LiveMatchCard } from "@/components/match/live-match-card";
import { TeamLogo } from "@/components/team-logo";
import { Button } from "@/components/ui/butto￿￿￿ֻǱ˞￿￿￿