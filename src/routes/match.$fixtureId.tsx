import { PuntAiLink } from "@/components/punt-ai";
import { PslHubBanner } from "@/components/competitions/psl-hub-banner";
import { PslPreviewCard } from "@/components/competitions/psl-preview";
import { PSL_NAME } from "@/lib/competitions/directory";
import { RequireAuth } from "@/components/require-auth";
import { DiscoverCta } from "@/components/growth/discover-cta";
import { MatchWriteupCard } from "@/components/match/match-writeup";
import { PuntPicksPrompt } from "@/components/puntpicks/puntpicks-prompt";
import { BuilderDrawer } from "@/components/slips/betslip-builder";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { setPuntAiPageMatch } from "@/lib/punt-ai-events";
import { EmptyState } from "@/components/empty-state";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { BrainCircuit } from "lucide-react";

import { CrowdSplit } from "@/components/crowd-split";
import { AffiliateBanner } from "@/components/affiliate";
import { AppShell } from "@/components/layout/app-shell";
import { PickCard } from "@/components/pick-card";
import { PickForm } from "@/components/pick-form";
import { MatchScoreBox } from "@/components/leagues/match-score-box";
import { getPuntPicksAssisted } from "@/lib/puntpicks.functions";
import { FirstPickCoach } from "@/components/first-pick-coach";
import { FestiveJoin￿￿￿ֻǱ˞￿￿￿