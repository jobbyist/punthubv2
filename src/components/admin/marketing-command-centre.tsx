import { useCallback, useEffect, useMemo, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  BarChart3,
  CalendarDays,
  Copy,
  ExternalLink,
  FileText,
  Handshake,
  Mail,
  Megaphone,
  Plus,
  RefreshCw,
  Search,
  Target,
  Upload,
  Users,
} from "lucide-react";
import { toast } from "sonner";

import { AmbassadorAdmin } from "@/components/admin/ambassador-admin";
import { Partnerships } from "@/components/admin/partnerships";
import { NorthStarPanel } from "@/components/admin/north-star-panel";
import { SignupAttributionCard } from "@/components/admin/signup-attribution-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";

type Row = Record<string, unknown>;
type Section =
  | "overview"
  | "partners"
  | "campaigns"
  | "assets"
  | "ambassadors"
  | "email"
  | "seo"
  | "measurement"
  | "operations";
type Ambassador = {
  id: string;
  full_name: string;
  email: string | null;
  x_handle: string | null;
  status: string;
  trial_started_at: string | null;
  trial_ends_at: string | null;
  recurring_pro_commission: number;
  payg_commission: number;
  discount_code: string | null;
  discount_max_redemptions: number;
  discount_redemptions: number;
  discount_active: boolean;
  discount_expires_at: string | null;
  is_demo: boolean;
  referral_code: string | null;
  agreement_status: string;
  goals: Record<string, number>;
};
type Campaign = {
  id: string;
  name: string;
  channel: string;
  campaign_type: string;
  objective: string;
  status: string;
  budget_amount: number | null;
  budget_currency: string;
  starts_at: string | null;
  ends_at: string | null;
  destination_url: string | null;
  notes: string;
};
type Asset = {
  id: string;
  name: string;
  asset_type: string;
  channel: string;
  storage_path: string | null;
  external_url: string | null;
  attribution: string;
  usage_instructions: string;
  tags: string[];
  created_at: string;
};
type WorkItem = {
  id: string;
  title: string;
  category: string;
  status: string;
  priority: string;
  due_date: string | null;
  details: string;
};
type Integration = {
  id: string;
  provider: string;
  purpose: string;
  status: string;
  account_label: string | null;
  notes: string;
};
type ActivityRow = {
  id: string;
  ambassador_id: string;
  activity_date: string;
  activity_type: string;
  platform: string;
  description: string;
  evidence_url: string | null;
  verified: boolean;
};
type LinkRow = {
  id: string;
  label: string;
  link_type: string;
  destination_url: string;
  tracking_url: string | null;
  clicks: number;
  conversions: number;
  revenue_zar: number;
  active: boolean;
};
type CampaignMetric = {
  id: string;
  campaign_id: string;
  metric_date: string;
  source: string;
  spend_amount: number;
  currency: string;
  impressions: number;
  reach: number;
  clicks: number;
  landing_page_views: number;
  registrations: number;
  paid_conversions: number;
  revenue_zar: number;
  notes: string;
};
type AttributionRow = {
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  utm_content: string;
  event: string;
  visitors: number;
  authenticated_users: number;
  events: number;
};
type RawAttributionEvent = {
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
  event: string;
  visitor: string;
  user_id: string | null;
};
type Commission = {
  id: string;
  ambassador_id: string;
  commission_type: string;
  period_start: string;
  period_end: string;
  qualifying_revenue: number;
  commission_rate: number;
  commission_amount: number;
  currency: string;
  status: string;
  transaction_reference: string | null;
  notes: string;
};
type Keyword = {
  id: string;
  keyword: string;
  intent: string;
  topic_cluster: string;
  priority: string;
  status: string;
  notes: string;
};
type EmailCampaign = {
  id: string;
  name: string;
  audience: string;
  subject: string;
  status: string;
  scheduled_at: string | null;
  sent_count: number;
  open_count: number;
  click_count: number;
  notes: string;
};
type Lighthouse = {
  id: string;
  report_month: string;
  page_url: string;
  performance_score: number | null;
  accessibility_score: number | null;
  best_practices_score: number | null;
  seo_score: number | null;
  report_url: string | null;
  notes: string;
};
const db = supabase as unknown as SupabaseClient;
/** A trial runs this many days, counting the start day. */
const TRIAL_DAYS = 30;
/** The API returns at most this many rows per request. */
const PAGE = 1000;

/** Every attribution event of the last 30 days, read in pages so none are silently cut off. */
async function attributionEvents() {
  const since = new Date(Date.now() - 30 * 86400000).toISOString();
  const rows: unknown[] = [];
  for (let from = 0; from < 50 * PAGE; from += PAGE) {
    const { data, error } = await db
      .from("campaign_events")
      .select("event, visitor, user_id, utm_source, utm_medium, utm_campaign, utm_content")
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .range(from, from + PAGE - 1);
    if (error) return { data: null, error };
    rows.push(...(data ?? []));
    if ((data?.length ?? 0) < PAGE) break;
  }
  return { data: rows, error: null };
}
const panel = "card-surface rounded-2xl p-4 sm:p-5";
const field = "h-10 w-full rounded-lg border border-input bg-background px-3 text-sm";
const nav: { id: Section; label: string; icon: typeof BarChart3 }[] = [
  { id: "overview", label: "Overview", icon: BarChart3 },
  { id: "partners", label: "Partners", icon: Handshake },
  { id: "campaigns", label: "Campaigns", icon: Megaphone },
  { id: "assets", label: "Asset library", icon: FileText },
  { id: "ambassadors", label: "Ambassadors", icon: Users },
  { id: "email", label: "Email", icon: Mail },
  { id: "seo", label: "SEO & keywords", icon: Search },
  { id: "measurement", label: "Measurement", icon: Target },
  { id: "operations", label: "Operations", icon: CalendarDays },
];
const providerNames: Record<string, string> = {
  meta_pixel: "Meta Pixel",
  meta_ads: "Meta Ads",
  x: "X",
  brevo: "Brevo",
  resend: "Resend",
  google_lighthouse: "Google Lighthouse",
  keyword_ai: "AI keyword research",
};
const channelNames: Record<string, string> = {
  instagram: "Instagram",
  facebook: "Facebook",
  x: "X",
  whatsapp: "WhatsApp",
  youtube: "YouTube",
  telegram: "Telegram",
  website: "Website",
  email: "Email",
  other: "Other",
  all: "All channels",
};
const initialGoals = {
  posts_per_month: 12,
  qualified_registrations: 20,
  pro_conversions: 5,
  community_contributions_per_week: 5,
  helpful_replies_per_week: 10,
  community_days_per_week: 3,
};

function asRows<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}
function dateLabel(value: string | null | undefined) {
  return value
    ? new Date(value).toLocaleDateString("en-ZA", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "Not set";
}
function metric(value: number | null | undefined) {
  return Number(value ?? 0).toLocaleString("en-ZA");
}

function summarizeAttribution(value: unknown): AttributionRow[] {
  const groups = new Map<
    string,
    {
      utm_source: string;
      utm_medium: string;
      utm_campaign: string;
      utm_content: string;
      event: string;
      visitors: Set<string>;
      users: Set<string>;
      events: number;
    }
  >();
  for (const event of asRows<RawAttributionEvent>(value)) {
    const row = {
      utm_source: event.utm_source ?? "(direct)",
      utm_medium: event.utm_medium ?? "(none)",
      utm_campaign: event.utm_campaign ?? "(none)",
      utm_content: event.utm_content ?? "(none)",
      event: event.event,
    };
    const key = JSON.stringify([
      row.utm_source,
      row.utm_medium,
      row.utm_campaign,
      row.utm_content,
      row.event,
    ]);
    const group = groups.get(key) ?? {
      ...row,
      visitors: new Set<string>(),
      users: new Set<string>(),
      events: 0,
    };
    group.visitors.add(event.visitor);
    if (event.user_id) group.users.add(event.user_id);
    group.events += 1;
    groups.set(key, group);
  }
  return [...groups.values()]
    .map((group) => ({
      utm_source: group.utm_source,
      utm_medium: group.utm_medium,
      utm_campaign: group.utm_campaign,
      utm_content: group.utm_content,
      event: group.event,
      visitors: group.visitors.size,
      authenticated_users: group.users.size,
      events: group.events,
    }))
    .sort((a, b) => b.events - a.events);
}

export function MarketingCommandCentreTab() {
  const [section, setSection] = useState<Section>("overview");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [live, setLive] = useState(false);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [ambassadors, setAmbassadors] = useState<Ambassador[]>([]);
  const [activities, setActivities] = useState<ActivityRow[]>([]);
  const [workItems, setWorkItems] = useState<WorkItem[]>([]);
  const [integrations, setIntegrations] = useState<Integration[]>([]);
  const [links, setLinks] = useState<LinkRow[]>([]);
  const [campaignMetrics, setCampaignMetrics] = useState<CampaignMetric[]>([]);
  const [attributionRows, setAttributionRows] = useState<AttributionRow[]>([]);
  const [utmLinkLabel, setUtmLinkLabel] = useState("Puntr Meta Carousel — Founding Members");
  const [utmCampaignRecord, setUtmCampaignRecord] = useState("");
  const [utmDestination, setUtmDestination] = useState("https://puntr.co.za/");
  const [utmSource, setUtmSource] = useState("meta");
  const [utmMedium, setUtmMedium] = useState("paid_social");
  const [utmCampaign, setUtmCampaign] = useState("founding_members_dec2026");
  const [utmContent, setUtmContent] = useState("carousel_01");
  const [utmTerm, setUtmTerm] = useState("");
  const [commissions, setCommissions] = useState<Commission[]>([]);
  const [metricCampaign, setMetricCampaign] = useState("");
  const [metricSpend, setMetricSpend] = useState("0");
  const [metricImpressions, setMetricImpressions] = useState("0");
  const [metricReach, setMetricReach] = useState("0");
  const [metricClicks, setMetricClicks] = useState("0");
  const [metricViews, setMetricViews] = useState("0");
  const [metricRegistrations, setMetricRegistrations] = useState("0");
  const [metricConversions, setMetricConversions] = useState("0");
  const [metricDate, setMetricDate] = useState(new Date().toISOString().slice(0, 10));
  const [commissionAmbassador, setCommissionAmbassador] = useState("");
  const [commissionType, setCommissionType] = useState("pro_recurring");
  const [commissionRevenue, setCommissionRevenue] = useState("0");
  const [commissionRate, setCommissionRate] = useState("15");
  const [commissionReference, setCommissionReference] = useState("");
  const [keywords, setKeywords] = useState<Keyword[]>([]);
  const [emails, setEmails] = useState<EmailCampaign[]>([]);
  const [reports, setReports] = useState<Lighthouse[]>([]);
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [campaignName, setCampaignName] = useState("");
  const [campaignChannel, setCampaignChannel] = useState("instagram");
  const [campaignBudget, setCampaignBudget] = useState("0");
  const [ambassadorName, setAmbassadorName] = useState("");
  const [ambassadorHandle, setAmbassadorHandle] = useState("");
  const [ambassadorEmail, setAmbassadorEmail] = useState("");
  const [activityAmbassador, setActivityAmbassador] = useState("");
  const [activityType, setActivityType] = useState("community_post");
  const [activityDescription, setActivityDescription] = useState("");
  const [activityEvidence, setActivityEvidence] = useState("");
  const [assetName, setAssetName] = useState("");
  const [assetType, setAssetType] = useState("creative");
  const [assetChannel, setAssetChannel] = useState("all");
  const [assetAttribution, setAssetAttribution] = useState("");
  const [assetUsage, setAssetUsage] = useState("");
  const [assetFile, setAssetFile] = useState<File | null>(null);
  const [keyword, setKeyword] = useState("");
  const [keywordIntent, setKeywordIntent] = useState("informational");
  const [workTitle, setWorkTitle] = useState("");
  const [emailName, setEmailName] = useState("");
  const [emailSubject, setEmailSubject] = useState("");
  const [emailBody, setEmailBody] = useState("");
  const [linkLabel, setLinkLabel] = useState("");
  const [linkDestination, setLinkDestination] = useState("");
  const [reportUrl, setReportUrl] = useState("https://puntr.co.za");
  const [reportScores, setReportScores] = useState(["", "", "", ""]);

  const load = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    else setRefreshing(true);
    try {
      const [c, a, b, act, w, i, l, k, e, r, cm, co, attribution] = await Promise.all([
        db
          .from("marketing_campaigns")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(100),
        db
          .from("marketing_assets")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(200),
        db
          .from("marketing_ambassadors")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(100),
        db
          .from("marketing_ambassador_activity")
          .select("*")
          .order("activity_date", { ascending: false })
          .limit(300),
        db
          .from("marketing_work_items")
          .select("*")
          .order("due_date", { ascending: true, nullsFirst: false })
          .limit(200),
        db.from("marketing_integrations").select("*").order("provider"),
        db.from("marketing_links").select("*").order("created_at", { ascending: false }).limit(200),
        db
          .from("marketing_keyword_research")
          .select("*")
          .order("researched_at", { ascending: false })
          .limit(200),
        db
          .from("marketing_email_campaigns")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(100),
        db
          .from("marketing_lighthouse_reports")
          .select("*")
          .order("report_month", { ascending: false })
          .limit(100),
        db
          .from("marketing_campaign_metrics")
          .select("*")
          .order("metric_date", { ascending: false })
          .limit(500),
        db
          .from("marketing_ambassador_commissions")
          .select("*")
          .order("period_start", { ascending: false })
          .limit(500),
        attributionEvents(),
      ]);
      // A failed request keeps its own section's last data; everything else still updates.
      const apply = <T,>(result: { data: unknown; error: unknown }, set: (rows: T[]) => void) => {
        if (!result.error) set(asRows<T>(result.data));
      };
      apply<Campaign>(c, setCampaigns);
      apply<Asset>(a, setAssets);
      apply<Ambassador>(b, setAmbassadors);
      apply<ActivityRow>(act, setActivities);
      apply<WorkItem>(w, setWorkItems);
      apply<Integration>(i, setIntegrations);
      apply<LinkRow>(l, setLinks);
      apply<Keyword>(k, setKeywords);
      apply<EmailCampaign>(e, setEmails);
      apply<Lighthouse>(r, setReports);
      apply<CampaignMetric>(cm, setCampaignMetrics);
      apply<Commission>(co, setCommissions);
      if (!attribution.error) setAttributionRows(summarizeAttribution(attribution.data));
      const failed = [c, a, b, act, w, i, l, k, e, r, cm, co, attribution].find(
        (result) => result.error,
      )?.error;
      if (failed) toast.error(`Some marketing data could not be loaded: ${failed.message}`);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Marketing workspace could not be loaded.",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    const channel = db
      .channel("marketing-command-centre")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "marketing_campaigns" },
        () => void load(true),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "marketing_assets" },
        () => void load(true),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "marketing_ambassadors" },
        () => void load(true),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "marketing_ambassador_activity" },
        () => void load(true),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "marketing_work_items" },
        () => void load(true),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "marketing_integrations" },
        () => void load(true),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "marketing_links" },
        () => void load(true),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "marketing_email_campaigns" },
        () => void load(true),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "marketing_keyword_research" },
        () => void load(true),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "marketing_lighthouse_reports" },
        () => void load(true),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "marketing_campaign_metrics" },
        () => void load(true),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "marketing_ambassador_commissions" },
        () => void load(true),
      )
      .subscribe((status) => setLive(status === "SUBSCRIBED"));
    return () => {
      void db.removeChannel(channel);
    };
  }, [load]);

  const activeCampaigns = campaigns.filter((c) => c.status === "active").length;
  const activeAmbassadors = ambassadors.filter(
    (a) => !a.is_demo && ["trial", "active"].includes(a.status),
  ).length;
  const completedWork = workItems.filter((w) => w.status === "done").length;
  const filteredAssets = useMemo(
    () =>
      assets.filter((a) =>
        [a.name, a.asset_type, a.channel, ...a.tags]
          .join(" ")
          .toLowerCase()
          .includes(search.toLowerCase()),
      ),
    [assets, search],
  );
  const generatedUtmUrl = useMemo(() => {
    try {
      const url = new URL(utmDestination.trim());
      const params: Record<string, string> = {
        utm_source: utmSource,
        utm_medium: utmMedium,
        utm_campaign: utmCampaign,
        utm_content: utmContent,
        utm_term: utmTerm,
      };
      Object.entries(params).forEach(([key, value]) => {
        if (value.trim()) url.searchParams.set(key, value.trim());
        else url.searchParams.delete(key);
      });
      return url.toString();
    } catch {
      return "";
    }
  }, [utmDestination, utmSource, utmMedium, utmCampaign, utmContent, utmTerm]);
  const filteredAmbassadors = useMemo(
    () =>
      ambassadors.filter((a) =>
        [a.full_name, a.x_handle, a.email, a.status]
          .join(" ")
          .toLowerCase()
          .includes(search.toLowerCase()),
      ),
    [ambassadors, search],
  );

  useEffect(() => {
    if (utmCampaignRecord) return;
    const campaign = campaigns.find((item) => item.name === "Meta Carousel — Founding Members");
    if (campaign) setUtmCampaignRecord(campaign.id);
  }, [campaigns, utmCampaignRecord]);

  async function insert(table: string, values: Row, success: string) {
    setBusy(true);
    const { error } = await db.from(table).insert(values);
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return false;
    }
    toast.success(success);
    await load(true);
    return true;
  }
  async function update(table: string, id: string, values: Row, success: string) {
    setBusy(true);
    const { error } = await db.from(table).update(values).eq("id", id);
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return false;
    }
    toast.success(success);
    await load(true);
    return true;
  }

  async function createCampaign(e: FormEvent) {
    e.preventDefault();
    if (!campaignName.trim()) return;
    if (
      await insert(
        "marketing_campaigns",
        {
          name: campaignName.trim(),
          channel: campaignChannel,
          campaign_type: "paid",
          objective: "Acquisition",
          status: "active",
          budget_amount: Number(campaignBudget) || 0,
          budget_currency: "USD",
          notes: "Initial Meta five-day test. Record actual results in campaign notes.",
        },
        "Campaign added",
      )
    ) {
      setCampaignName("");
    }
  }
  async function createAmbassador(e: FormEvent) {
    e.preventDefault();
    if (!ambassadorName.trim()) return;
    const handle = ambassadorHandle.trim().replace(/^@/, "");
    if (
      await insert(
        "marketing_ambassadors",
        {
          full_name: ambassadorName.trim(),
          x_handle: handle || null,
          email: ambassadorEmail.trim() || null,
          status: "prospect",
          source: "manual",
          recurring_pro_commission: 15,
          payg_commission: 10,
          discount_max_redemptions: 100,
          goals: initialGoals,
        },
        "Ambassador prospect added",
      )
    ) {
      setAmbassadorName("");
      setAmbassadorHandle("");
      setAmbassadorEmail("");
    }
  }
  async function logActivity(e: FormEvent) {
    e.preventDefault();
    if (!activityAmbassador || !activityDescription.trim()) return;
    if (
      await insert(
        "marketing_ambassador_activity",
        {
          ambassador_id: activityAmbassador,
          activity_type: activityType,
          description: activityDescription.trim(),
          evidence_url: activityEvidence.trim() || null,
          platform:
            activityType === "social_post" || activityType === "campaign_share"
              ? "x"
              : "puntr_community",
          verified: false,
        },
        "Community activity logged",
      )
    ) {
      setActivityDescription("");
      setActivityEvidence("");
    }
  }
  async function uploadAsset(e: FormEvent) {
    e.preventDefault();
    if (!assetName.trim()) return;
    let storagePath: string | null = null;
    if (assetFile) {
      const safeName = assetFile.name.replace(/[^a-zA-Z0-9._-]/g, "-");
      storagePath = `${Date.now()}-${crypto.randomUUID()}-${safeName}`;
      const { error } = await db.storage
        .from("puntr-marketing")
        .upload(storagePath, assetFile, { contentType: assetFile.type, upsert: false });
      if (error) {
        toast.error(error.message);
        return;
      }
    }
    if (
      await insert(
        "marketing_assets",
        {
          name: assetName.trim(),
          asset_type: assetType,
          channel: assetChannel,
          storage_path: storagePath,
          mime_type: assetFile?.type ?? null,
          file_size: assetFile?.size ?? null,
          attribution: assetAttribution,
          usage_instructions: assetUsage,
          tags: [],
        },
        "Asset saved to library",
      )
    ) {
      setAssetName("");
      setAssetFile(null);
      setAssetAttribution("");
      setAssetUsage("");
    }
  }
  async function addKeyword(e: FormEvent) {
    e.preventDefault();
    if (!keyword.trim()) return;
    if (
      await insert(
        "marketing_keyword_research",
        { keyword: keyword.trim(), intent: keywordIntent, priority: "medium", status: "research" },
        "Keyword added",
      )
    )
      setKeyword("");
  }
  async function addWork(e: FormEvent) {
    e.preventDefault();
    if (!workTitle.trim()) return;
    if (
      await insert(
        "marketing_work_items",
        { title: workTitle.trim(), category: "marketing", status: "todo", priority: "medium" },
        "Checklist item added",
      )
    )
      setWorkTitle("");
  }
  async function addEmail(e: FormEvent) {
    e.preventDefault();
    if (!emailName.trim() || !emailSubject.trim()) return;
    if (
      await insert(
        "marketing_email_campaigns",
        {
          name: emailName.trim(),
          subject: emailSubject.trim(),
          content: emailBody,
          audience: "consented_marketing_contacts",
          status: "draft",
        },
        "Email draft saved",
      )
    ) {
      setEmailName("");
      setEmailSubject("");
      setEmailBody("");
    }
  }
  async function addLink(e: FormEvent) {
    e.preventDefault();
    if (!linkLabel.trim() || !linkDestination.trim()) return;
    if (
      await insert(
        "marketing_links",
        { label: linkLabel.trim(), destination_url: linkDestination.trim(), link_type: "campaign" },
        "Tracking link registered",
      )
    ) {
      setLinkLabel("");
      setLinkDestination("");
    }
  }
  async function saveUtmLink(e: FormEvent) {
    e.preventDefault();
    if (!utmLinkLabel.trim() || !generatedUtmUrl) {
      toast.error("Enter a valid destination URL and campaign label.");
      return;
    }
    await insert(
      "marketing_links",
      {
        label: utmLinkLabel.trim(),
        destination_url: utmDestination.trim(),
        tracking_url: generatedUtmUrl,
        link_type: "campaign",
        source: utmSource.trim() || null,
        medium: utmMedium.trim() || null,
        campaign: utmCampaign.trim() || null,
        campaign_id: utmCampaignRecord || null,
        notes: "Generated in Marketing → Measurement. Content: " + (utmContent.trim() || "not set"),
      },
      "UTM tracking link saved",
    );
  }
  async function copyUtmLink() {
    if (!generatedUtmUrl) {
      toast.error("Enter a valid destination URL first.");
      return;
    }
    try {
      await navigator.clipboard.writeText(generatedUtmUrl);
      toast.success("UTM tracking link copied");
    } catch {
      toast.error("Clipboard access is unavailable in this browser.");
    }
  }
  async function saveCampaignMetric(e: FormEvent) {
    e.preventDefault();
    if (!metricCampaign) {
      toast.error("Select a campaign first.");
      return;
    }
    const number = (value: string) => Math.max(0, Number(value) || 0);
    await insert(
      "marketing_campaign_metrics",
      {
        campaign_id: metricCampaign,
        metric_date: metricDate,
        source: "manual",
        spend_amount: number(metricSpend),
        currency: "USD",
        impressions: number(metricImpressions),
        reach: number(metricReach),
        clicks: number(metricClicks),
        landing_page_views: number(metricViews),
        registrations: number(metricRegistrations),
        paid_conversions: number(metricConversions),
      },
      "Campaign performance recorded",
    );
  }
  async function saveCommission(e: FormEvent) {
    e.preventDefault();
    if (!commissionAmbassador) {
      toast.error("Select an ambassador.");
      return;
    }
    const revenue = Math.max(0, Number(commissionRevenue) || 0),
      rate = Math.min(100, Math.max(0, Number(commissionRate) || 0));
    const today = new Date().toISOString().slice(0, 10);
    await insert(
      "marketing_ambassador_commissions",
      {
        ambassador_id: commissionAmbassador,
        commission_type: commissionType,
        period_start: today,
        period_end: today,
        qualifying_revenue: revenue,
        commission_rate: rate,
        commission_amount: Math.round(revenue * rate) / 100,
        currency: "ZAR",
        transaction_reference: commissionReference.trim() || null,
      },
      "Commission entry recorded",
    );
    setCommissionRevenue("0");
    setCommissionReference("");
  }
  async function uploadReport(e: FormEvent) {
    e.preventDefault();
    const nums = reportScores.map((v) => (v.trim() === "" ? null : Number(v)));
    if (nums.some((v) => v !== null && (!Number.isInteger(v) || v < 0 || v > 100))) {
      toast.error("Scores must be between 0 and 100.");
      return;
    }
    await insert(
      "marketing_lighthouse_reports",
      {
        report_month: new Date().toISOString().slice(0, 7) + "-01",
        page_url: reportUrl,
        performance_score: nums[0],
        accessibility_score: nums[1],
        best_practices_score: nums[2],
        seo_score: nums[3],
      },
      "Lighthouse report recorded",
    );
  }
  async function signedAsset(asset: Asset) {
    if (asset.external_url) {
      window.open(asset.external_url, "_blank", "noopener,noreferrer");
      return;
    }
    if (!asset.storage_path) return;
    const { data, error } = await db.storage
      .from("puntr-marketing")
      .createSignedUrl(asset.storage_path, 300);
    if (error || !data?.signedUrl) {
      toast.error(error?.message ?? "Could not open asset.");
      return;
    }
    window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  }

  if (loading) return <div className={panel}>Loading Marketing Command Centre…</div>;
  return (
    <div className="space-y-5">
      <section className="overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/10 via-card to-card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[.18em] text-primary">
              Puntr / Growth operations
            </p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight">Marketing Command Centre</h2>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
              One operating system for campaigns, creative assets, ambassadors, community
              participation, email, SEO and channel performance.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className={`h-2 w-2 rounded-full ${live ? "bg-emerald-500" : "bg-amber-500"}`} />
            <span className="text-xs text-muted-foreground">
              {live ? "Live updates" : "Connecting to live updates"}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={refreshing}
              onClick={() => void load(true)}
            >
              Refresh
            </Button>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            ["Active campaigns", activeCampaigns],
            ["Ambassadors in trial / active", activeAmbassadors],
            ["Assets in library", assets.length],
            ["Marketing tasks completed", completedWork],
          ].map(([label, value]) => (
            <div
              key={String(label)}
              className="rounded-xl border border-border/70 bg-background/70 p-3"
            >
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className="mt-1 text-2xl font-bold tabular-nums">{metric(Number(value))}</p>
            </div>
          ))}
        </div>
      </section>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {nav.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition ${section === item.id ? "border-primary/40 bg-primary/10 text-primary" : "border-border bg-card text-muted-foreground hover:bg-muted"}`}
            >
              <Icon size={14} />
              {item.label}
            </button>
          );
        })}
      </div>
      {section === "overview" && (
        <div className="grid gap-4 xl:grid-cols-[1.2fr_.8fr]">
          <section className={panel}>
            <div className="flex items-center justify-between">
              <h3 className="font-semibold">Channel operating plan</h3>
              <span className="text-xs text-muted-foreground">Current strategy</span>
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {[
                ["Instagram", "Primary · Reels and paid acquisition"],
                ["Facebook", "Primary · Carousel and community"],
                ["X", "Primary · Ambassadors and conversations"],
                ["WhatsApp", "Primary · Channel and retention"],
                ["YouTube", "Dormant · Podcast distribution"],
                ["Telegram", "Dormant · Revisit later"],
                ["TikTok", "Retired · Excluded from active plans"],
              ].map(([name, desc]) => (
                <div
                  key={name}
                  className="flex items-center justify-between rounded-xl border border-border p-3"
                >
                  <div>
                    <p className="text-sm font-semibold">{name}</p>
                    <p className="text-xs text-muted-foreground">{desc}</p>
                  </div>
                  {name === "TikTok" ? (
                    <span className="text-[10px] text-muted-foreground">Retired</span>
                  ) : (
                    <span className="text-[10px] text-muted-foreground">
                      {["YouTube", "Telegram"].includes(name) ? "Dormant" : "Primary"}
                    </span>
                  )}
                </div>
              ))}
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              Initial paid test: Facebook carousel USD 2/day + Instagram Reel USD 2/day for five
              days. Record results before changing spend or creative.
            </p>
          </section>
          <section className={panel}>
            <h3 className="font-semibold">Integration health</h3>
            <div className="mt-3 space-y-3">
              {integrations.map((it) => (
                <div
                  key={it.provider}
                  className="flex items-center justify-between gap-2 border-b border-border pb-2 last:border-0"
                >
                  <div>
                    <p className="text-sm font-medium">
                      {providerNames[it.provider] ?? it.provider}
                    </p>
                    <p className="text-xs text-muted-foreground">{it.purpose}</p>
                  </div>
                  <span
                    className={`rounded-full px-2 py-1 text-[10px] font-semibold ${it.status === "connected" ? "bg-emerald-500/10 text-emerald-600" : "bg-muted text-muted-foreground"}`}
                  >
                    {it.status.replace("_", " ")}
                  </span>
                </div>
              ))}
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              Credentials are never stored in marketing records. Configure secrets as server-side
              environment variables.
            </p>
          </section>
          <section className={panel}>
            <h3 className="font-semibold">Priority actions</h3>
            <div className="mt-3 space-y-2">
              {workItems
                .filter((w) => w.status !== "done")
                .slice(0, 6)
                .map((w) => (
                  <div
                    key={w.id}
                    className="flex items-start justify-between gap-3 rounded-lg border border-border p-3"
                  >
                    <div>
                      <p className="text-sm font-medium">{w.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {w.priority} · {dateLabel(w.due_date)}
                      </p>
                    </div>
                    <select
                      aria-label={`Status for ${w.title}`}
                      className="h-8 rounded-md border border-input bg-background px-2 text-xs"
                      value={w.status}
                      onChange={(e) =>
                        void update(
                          "marketing_work_items",
                          w.id,
                          {
                            status: e.target.value,
                            completed_at:
                              e.target.value === "done" ? new Date().toISOString() : null,
                          },
                          "Task updated",
                        )
                      }
                    >
                      <option value="todo">To do</option>
                      <option value="in_progress">In progress</option>
                      <option value="blocked">Blocked</option>
                      <option value="done">Done</option>
                    </select>
                  </div>
                ))}
            </div>
            <form onSubmit={(e) => void addWork(e)} className="mt-3 flex gap-2">
              <Input
                value={workTitle}
                onChange={(e) => setWorkTitle(e.target.value)}
                placeholder="Add marketing checklist item"
              />
              <Button type="submit" disabled={busy || !workTitle.trim()} size="sm">
                <Plus size={14} />
              </Button>
            </form>
          </section>
          <section className={panel}>
            <h3 className="font-semibold">Campaign snapshot</h3>
            <div className="mt-3 space-y-2">
              {campaigns.slice(0, 5).map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between gap-2 border-b border-border pb-2 last:border-0"
                >
                  <div>
                    <p className="text-sm font-medium">{c.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {channelNames[c.channel] ?? c.channel} · {c.campaign_type}
                    </p>
                  </div>
                  <span className="text-xs text-muted-foreground">{c.status}</span>
                </div>
              ))}
              {!campaigns.length && (
                <p className="text-sm text-muted-foreground">No campaigns recorded yet.</p>
              )}
            </div>
          </section>
        </div>
      )}
      {section === "campaigns" && (
        <div className="space-y-4">
          <div className="grid gap-4 xl:grid-cols-[.8fr_1.2fr]">
            <form onSubmit={(e) => void createCampaign(e)} className={panel}>
              <h3 className="font-semibold">Add campaign</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                Record paid and organic activity, spend and attribution conventions.
              </p>
              <label className="mt-4 block text-xs font-medium">Campaign name</label>
              <Input
                className="mt-1"
                value={campaignName}
                onChange={(e) => setCampaignName(e.target.value)}
                placeholder="Instagram Reel — Founding members"
              />
              <label className="mt-3 block text-xs font-medium">Channel</label>
              <select
                className={field + " mt-1"}
                value={campaignChannel}
                onChange={(e) => setCampaignChannel(e.target.value)}
              >
                {Object.entries(channelNames)
                  .filter(([k]) => k !== "all")
                  .map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
              </select>
              <label className="mt-3 block text-xs font-medium">Daily / total budget (USD)</label>
              <Input
                className="mt-1"
                value={campaignBudget}
                onChange={(e) => setCampaignBudget(e.target.value)}
                inputMode="decimal"
              />
              <Button className="mt-4 w-full" disabled={busy}>
                Add campaign
              </Button>
            </form>
            <section className={panel}>
              <h3 className="font-semibold">Campaign register</h3>
              <div className="mt-3 space-y-2">
                {campaigns.map((c) => {
                  const m = campaignMetrics.filter((v) => v.campaign_id === c.id);
                  const total = m.reduce((s, v) => s + Number(v.spend_amount), 0);
                  return (
                    <div key={c.id} className="rounded-xl border border-border p-3">
                      <div className="flex flex-wrap justify-between gap-2">
                        <div>
                          <p className="font-medium">{c.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {channelNames[c.channel] ?? c.channel} ·{" "}
                            {c.objective || "No objective recorded"}
                          </p>
                        </div>
                        <select
                          aria-label="Campaign status"
                          className="h-8 rounded-md border border-input bg-background px-2 text-xs"
                          value={c.status}
                          onChange={(e) =>
                            void update(
                              "marketing_campaigns",
                              c.id,
                              { status: e.target.value },
                              "Campaign status updated",
                            )
                          }
                        >
                          <option value="draft">Draft</option>
                          <option value="active">Active</option>
                          <option value="paused">Paused</option>
                          <option value="completed">Completed</option>
                          <option value="archived">Archived</option>
                        </select>
                      </div>
                      <p className="mt-2 text-xs text-muted-foreground">
                        Budget: {c.budget_currency} {metric(c.budget_amount)}/day · Reported spend:
                        USD {metric(total)} · {m.length} metric records
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">{c.notes}</p>
                    </div>
                  );
                })}
                {!campaigns.length && (
                  <p className="text-sm text-muted-foreground">
                    Add your first campaign to begin tracking.
                  </p>
                )}
              </div>
            </section>
          </div>
          <section className={panel}>
            <h3 className="font-semibold">Record daily campaign performance</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Enter platform results manually until Meta/X API reporting is connected. Imported/API
              records will be labelled separately.
            </p>
            <form
              onSubmit={(e) => void saveCampaignMetric(e)}
              className="mt-3 grid gap-2 sm:grid-cols-4"
            >
              <select
                className={field}
                value={metricCampaign}
                onChange={(e) => setMetricCampaign(e.target.value)}
              >
                <option value="">Select campaign</option>
                {campaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <Input
                type="date"
                value={metricDate}
                onChange={(e) => setMetricDate(e.target.value)}
              />
              <Input
                value={metricSpend}
                onChange={(e) => setMetricSpend(e.target.value)}
                placeholder="Spend USD"
              />
              <Input
                value={metricImpressions}
                onChange={(e) => setMetricImpressions(e.target.value)}
                placeholder="Impressions"
              />
              <Input
                value={metricReach}
                onChange={(e) => setMetricReach(e.target.value)}
                placeholder="Reach"
              />
              <Input
                value={metricClicks}
                onChange={(e) => setMetricClicks(e.target.value)}
                placeholder="Link clicks"
              />
              <Input
                value={metricViews}
                onChange={(e) => setMetricViews(e.target.value)}
                placeholder="Landing page views"
              />
              <Input
                value={metricRegistrations}
                onChange={(e) => setMetricRegistrations(e.target.value)}
                placeholder="Registrations"
              />
              <Input
                value={metricConversions}
                onChange={(e) => setMetricConversions(e.target.value)}
                placeholder="Paid conversions"
              />
              <Button className="sm:col-span-4" disabled={busy || !metricCampaign}>
                Save daily metrics
              </Button>
            </form>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-muted-foreground">
                  <tr>
                    <th className="p-2">Date / campaign</th>
                    <th className="p-2">Spend</th>
                    <th className="p-2">Reach</th>
                    <th className="p-2">Clicks</th>
                    <th className="p-2">Regs</th>
                    <th className="p-2">Paid</th>
                  </tr>
                </thead>
                <tbody>
                  {campaignMetrics.slice(0, 30).map((m) => (
                    <tr key={m.id} className="border-t border-border">
                      <td className="p-2">
                        {dateLabel(m.metric_date)} ·{" "}
                        {campaigns.find((v) => v.id === m.campaign_id)?.name ?? "Campaign"}
                      </td>
                      <td className="p-2">
                        {m.currency} {metric(m.spend_amount)}
                      </td>
                      <td className="p-2">{metric(m.reach)}</td>
                      <td className="p-2">{metric(m.clicks)}</td>
                      <td className="p-2">{metric(m.registrations)}</td>
                      <td className="p-2">{metric(m.paid_conversions)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
      {section === "assets" && (
        <div className="grid gap-4 xl:grid-cols-[.8fr_1.2fr]">
          <form onSubmit={(e) => void uploadAsset(e)} className={panel}>
            <h3 className="font-semibold">Upload marketing asset</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Private storage, admin-only access, attribution and usage instructions.
            </p>
            <label className="mt-4 block text-xs font-medium">Asset name</label>
            <Input
              className="mt-1"
              value={assetName}
              onChange={(e) => setAssetName(e.target.value)}
              placeholder="Puntr Pro annual pass creative"
            />
            <label className="mt-3 block text-xs font-medium">Category</label>
            <select
              className={field + " mt-1"}
              value={assetType}
              onChange={(e) => setAssetType(e.target.value)}
            >
              {[
                "creative",
                "brand_asset",
                "playbook",
                "content_calendar",
                "market_research",
                "invoice",
                "rate_card",
                "sponsorship_prospect",
                "press_kit",
                "caption",
                "video",
                "podcast",
                "legal",
                "other",
              ].map((v) => (
                <option key={v} value={v}>
                  {v.replaceAll("_", " ")}
                </option>
              ))}
            </select>
            <label className="mt-3 block text-xs font-medium">Channel</label>
            <select
              className={field + " mt-1"}
              value={assetChannel}
              onChange={(e) => setAssetChannel(e.target.value)}
            >
              <option value="all">All channels</option>
              {Object.entries(channelNames)
                .filter(([k]) => k !== "all")
                .map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
            </select>
            <label className="mt-3 block text-xs font-medium">File (max 50 MB)</label>
            <input
              className="mt-1 block w-full text-xs"
              type="file"
              onChange={(e: ChangeEvent<HTMLInputElement>) =>
                setAssetFile(e.target.files?.[0] ?? null)
              }
            />
            <label className="mt-3 block text-xs font-medium">Attribution / source</label>
            <Input
              className="mt-1"
              value={assetAttribution}
              onChange={(e) => setAssetAttribution(e.target.value)}
              placeholder="Creator, source, licence or credit"
            />
            <label className="mt-3 block text-xs font-medium">Usage instructions</label>
            <Textarea
              className="mt-1"
              rows={3}
              value={assetUsage}
              onChange={(e) => setAssetUsage(e.target.value)}
              placeholder="Permitted use, dimensions, expiry, required disclaimers…"
            />
            <Button className="mt-4 w-full" disabled={busy || !assetName.trim()}>
              <Upload size={14} /> Save asset
            </Button>
          </form>
          <section className={panel}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold">Asset library ({assets.length})</h3>
              <Input
                className="max-w-56"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search assets"
              />
            </div>
            <div className="mt-3 space-y-2">
              {filteredAssets.map((a) => (
                <div key={a.id} className="rounded-xl border border-border p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-medium">{a.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {a.asset_type.replaceAll("_", " ")} · {channelNames[a.channel] ?? a.channel}{" "}
                        · {dateLabel(a.created_at)}
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => void signedAsset(a)}
                      disabled={!a.storage_path && !a.external_url}
                    >
                      Open
                    </Button>
                  </div>
                  {a.attribution && (
                    <p className="mt-2 text-xs text-muted-foreground">
                      Attribution: {a.attribution}
                    </p>
                  )}
                  {a.usage_instructions && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      Usage: {a.usage_instructions}
                    </p>
                  )}
                </div>
              ))}
              {!filteredAssets.length && (
                <p className="text-sm text-muted-foreground">
                  No matching assets. Upload your playbooks, creatives, media kits, receipts, rate
                  cards and brand files here.
                </p>
              )}
            </div>
          </section>
        </div>
      )}
      {section === "ambassadors" && (
        <div className="space-y-4">
          <section className={panel}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-semibold">Brand ambassador pipeline</h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  Add prospect details manually after review. Starting commercial terms: 15%
                  recurring qualifying Pro commission and 10% PAYG credit sales commission.
                </p>
              </div>
              <Input
                className="max-w-56"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ambassadors"
              />
            </div>
            <form
              onSubmit={(e) => void createAmbassador(e)}
              className="mt-4 grid gap-2 sm:grid-cols-4"
            >
              <Input
                value={ambassadorName}
                onChange={(e) => setAmbassadorName(e.target.value)}
                placeholder="Full name"
                required
              />
              <Input
                value={ambassadorHandle}
                onChange={(e) => setAmbassadorHandle(e.target.value)}
                placeholder="X handle"
              />
              <Input
                value={ambassadorEmail}
                onChange={(e) => setAmbassadorEmail(e.target.value)}
                placeholder="Email"
              />
              <Button disabled={busy || !ambassadorName.trim()}>
                <Plus size={14} /> Add prospect
              </Button>
            </form>
          </section>
          <div className="grid gap-4 lg:grid-cols-2">
            {filteredAmbassadors.map((a) => {
              const rows = activities.filter((v) => v.ambassador_id === a.id);
              const community = rows.filter((v) => v.platform === "puntr_community");
              const verified = community.filter((v) => v.verified);
              const goals = { ...initialGoals, ...a.goals };
              return (
                <section key={a.id} className={panel}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="font-semibold">
                        {a.full_name}
                        {a.is_demo && (
                          <span className="ml-2 border border-primary px-1.5 text-[10px] font-bold uppercase text-primary">
                            Demo
                          </span>
                        )}
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        {a.x_handle ? "@" + a.x_handle : "X handle pending"} ·{" "}
                        {a.email ?? "Email pending"}
                      </p>
                    </div>
                    <select
                      aria-label={`Status for ${a.full_name}`}
                      className="h-9 rounded-lg border border-input bg-background px-2 text-xs"
                      value={a.status}
                      onChange={(e) =>
                        void update(
                          "marketing_ambassadors",
                          a.id,
                          {
                            status: e.target.value,
                            activated_at:
                              e.target.value === "trial" ? new Date().toISOString() : undefined,
                            trial_started_at:
                              e.target.value === "trial"
                                ? new Date().toISOString().slice(0, 10)
                                : undefined,
                            trial_ends_at:
                              e.target.value === "trial"
                                ? new Date(Date.now() + (TRIAL_DAYS - 1) * 86400000)
                                    .toISOString()
                                    .slice(0, 10)
                                : undefined,
                          },
                          "Ambassador status updated",
                        )
                      }
                    >
                      <option value="prospect">Prospect</option>
                      <option value="invited">Invited</option>
                      <option value="trial">30-day trial</option>
                      <option value="active">Active</option>
                      <option value="paused">Paused</option>
                      <option value="declined">Declined</option>
                      <option value="completed">Completed</option>
                    </select>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <div className="rounded-lg bg-muted/50 p-3">
                      <p className="text-[10px] text-muted-foreground">
                        Community contributions (logged)
                      </p>
                      <p className="text-xl font-bold">{community.length}</p>
                    </div>
                    <div className="rounded-lg bg-muted/50 p-3">
                      <p className="text-[10px] text-muted-foreground">
                        Verified community activity
                      </p>
                      <p className="text-xl font-bold">{verified.length}</p>
                    </div>
                  </div>
                  <div className="mt-3 space-y-1 text-xs">
                    <p>
                      <strong>Trial:</strong> {dateLabel(a.trial_started_at)} –{" "}
                      {dateLabel(a.trial_ends_at)}
                    </p>
                    <p>
                      <strong>Commission:</strong> {a.recurring_pro_commission}% recurring Pro ·{" "}
                      {a.payg_commission}% PAYG
                    </p>
                    <p>
                      <strong>Discount code:</strong> {a.discount_code ?? "To be assigned"} ·{" "}
                      {a.discount_redemptions}/{a.discount_max_redemptions} ·{" "}
                      {a.discount_active ? "on" : "off"}
                    </p>
                    <p>
                      <strong>Referral code:</strong> {a.referral_code ?? "To be assigned"} ·
                      Agreement: {a.agreement_status}
                    </p>
                  </div>
                  <div className="mt-3 rounded-xl border border-primary/20 bg-primary/5 p-3">
                    <p className="text-xs font-bold">
                      Community participation is a core performance requirement
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Weekly targets: {goals.community_contributions_per_week} useful contributions,{" "}
                      {goals.helpful_replies_per_week} helpful replies and activity across{" "}
                      {goals.community_days_per_week} separate days. Community participation remains
                      a continuing requirement after the 30-day trial.
                    </p>
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    <div>
                      <label className="text-[10px] text-muted-foreground">Trial start</label>
                      <Input
                        type="date"
                        defaultValue={a.trial_started_at ?? ""}
                        onBlur={(e) => {
                          if (e.target.value !== (a.trial_started_at ?? ""))
                            void update(
                              "marketing_ambassadors",
                              a.id,
                              {
                                trial_started_at: e.target.value || null,
                                trial_ends_at: e.target.value
                                  ? new Date(
                                      new Date(e.target.value).getTime() +
                                        (TRIAL_DAYS - 1) * 86400000,
                                    )
                                      .toISOString()
                                      .slice(0, 10)
                                  : null,
                              },
                              "Trial dates saved",
                            );
                        }}
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-muted-foreground">Discount code</label>
                      <Input
                        defaultValue={a.discount_code ?? ""}
                        placeholder="Code"
                        onBlur={(e) => {
                          if (e.target.value !== (a.discount_code ?? ""))
                            void update(
                              "marketing_ambassadors",
                              a.id,
                              { discount_code: e.target.value || null },
                              "Discount code saved",
                            );
                        }}
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-muted-foreground">Referral code</label>
                      <Input
                        defaultValue={a.referral_code ?? ""}
                        placeholder="Code"
                        onBlur={(e) => {
                          if (e.target.value !== (a.referral_code ?? ""))
                            void update(
                              "marketing_ambassadors",
                              a.id,
                              { referral_code: e.target.value || null },
                              "Referral code saved",
                            );
                        }}
                      />
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button asChild size="sm">
                      <a
                        href={`/partners/dashboard?preview=${a.id}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Preview dashboard
                      </a>
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        void update(
                          "marketing_ambassadors",
                          a.id,
                          { discount_active: !a.discount_active },
                          a.discount_active
                            ? "Discount code switched off"
                            : "Discount code switched on",
                        )
                      }
                    >
                      {a.discount_active ? "Switch discount off" : "Switch discount on"}
                    </Button>
                    <label className="text-[10px] text-muted-foreground">
                      Max redemptions
                      <Input
                        type="number"
                        min={1}
                        className="h-8 w-24"
                        defaultValue={a.discount_max_redemptions}
                        onBlur={(e) => {
                          const n = Math.floor(Number(e.target.value));
                          if (n > 0 && n !== a.discount_max_redemptions)
                            void update(
                              "marketing_ambassadors",
                              a.id,
                              { discount_max_redemptions: n },
                              "Redemption limit saved",
                            );
                        }}
                      />
                    </label>
                    <label className="text-[10px] text-muted-foreground">
                      Code expires
                      <Input
                        type="date"
                        className="h-8 w-36"
                        defaultValue={a.discount_expires_at ?? ""}
                        onBlur={(e) => {
                          if (e.target.value !== (a.discount_expires_at ?? ""))
                            void update(
                              "marketing_ambassadors",
                              a.id,
                              { discount_expires_at: e.target.value || null },
                              "Code expiry saved",
                            );
                        }}
                      />
                    </label>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        void update(
                          "marketing_ambassadors",
                          a.id,
                          { agreement_status: "sent" },
                          "Agreement marked sent",
                        )
                      }
                    >
                      Mark agreement sent
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        void update(
                          "marketing_ambassadors",
                          a.id,
                          { agreement_status: "accepted" },
                          "Agreement accepted",
                        )
                      }
                    >
                      Mark accepted
                    </Button>
                  </div>
                </section>
              );
            })}
            {!filteredAmbassadors.length && (
              <p className="text-sm text-muted-foreground">
                No prospects recorded yet. Add the two registrants and the interested X prospect
                once their details are ready.
              </p>
            )}
          </div>
          <section className={panel}>
            <h3 className="font-semibold">Log ambassador community / campaign activity</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Track contributions to Puntr's own community separately from promotional posts on X.
              Verify quality before counting an activity toward goals.
            </p>
            <form onSubmit={(e) => void logActivity(e)} className="mt-3 grid gap-2 sm:grid-cols-2">
              <select
                className={field}
                value={activityAmbassador}
                onChange={(e) => setActivityAmbassador(e.target.value)}
              >
                <option value="">Select ambassador</option>
                {ambassadors.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.full_name}
                  </option>
                ))}
              </select>
              <select
                className={field}
                value={activityType}
                onChange={(e) => setActivityType(e.target.value)}
              >
                {[
                  ["community_post", "Community post"],
                  ["helpful_reply", "Helpful reply"],
                  ["discussion_started", "Discussion started"],
                  ["event_participation", "Community event"],
                  ["moderation_support", "Moderation support"],
                  ["social_post", "Social post"],
                  ["campaign_share", "Campaign share"],
                  ["referral", "Referral"],
                  ["other", "Other"],
                ].map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
              <Textarea
                className="sm:col-span-2"
                rows={2}
                value={activityDescription}
                onChange={(e) => setActivityDescription(e.target.value)}
                placeholder="Describe contribution and value to members"
              />
              <Input
                className="sm:col-span-2"
                value={activityEvidence}
                onChange={(e) => setActivityEvidence(e.target.value)}
                placeholder="Evidence URL (optional)"
              />
              <Button
                className="sm:col-span-2"
                disabled={busy || !activityAmbassador || !activityDescription.trim()}
              >
                Log activity
              </Button>
            </form>
            <div className="mt-4 space-y-2">
              {activities.slice(0, 12).map((a) => (
                <div
                  key={a.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3"
                >
                  <div>
                    <p className="text-sm">
                      {ambassadors.find((v) => v.id === a.ambassador_id)?.full_name ?? "Ambassador"}{" "}
                      · {a.activity_type.replaceAll("_", " ")}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {a.description} · {dateLabel(a.activity_date)}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant={a.verified ? "secondary" : "outline"}
                    onClick={() =>
                      void update(
                        "marketing_ambassador_activity",
                        a.id,
                        { verified: !a.verified },
                        "Activity verification updated",
                      )
                    }
                  >
                    {a.verified ? "Verified" : "Verify"}
                  </Button>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
      {section === "ambassadors" && <AmbassadorAdmin onChange={() => void load()} />}
      {section === "ambassadors" && (
        <section className={panel}>
          <h3 className="font-semibold">Ambassador commission ledger</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Record qualifying net revenue only. Refunds and chargebacks must be reversed; approve
            payouts after reconciliation.
          </p>
          <form onSubmit={(e) => void saveCommission(e)} className="mt-3 grid gap-2 sm:grid-cols-5">
            <select
              className={field}
              value={commissionAmbassador}
              onChange={(e) => setCommissionAmbassador(e.target.value)}
            >
              <option value="">Ambassador</option>
              {ambassadors.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.full_name}
                </option>
              ))}
            </select>
            <select
              className={field}
              value={commissionType}
              onChange={(e) => {
                setCommissionType(e.target.value);
                setCommissionRate(e.target.value === "pro_recurring" ? "15" : "10");
              }}
            >
              <option value="pro_recurring">Pro recurring</option>
              <option value="payg_credit">PAYG credits</option>
            </select>
            <Input
              value={commissionRevenue}
              onChange={(e) => setCommissionRevenue(e.target.value)}
              placeholder="Qualifying revenue (R)"
            />
            <Input
              value={commissionRate}
              onChange={(e) => setCommissionRate(e.target.value)}
              placeholder="Rate %"
            />
            <Button disabled={busy || !commissionAmbassador}>Add commission</Button>
            <Input
              className="sm:col-span-5"
              value={commissionReference}
              onChange={(e) => setCommissionReference(e.target.value)}
              placeholder="Transaction / reconciliation reference (optional)"
            />
          </form>
          <div className="mt-3 space-y-2">
            {commissions.slice(0, 30).map((v) => (
              <div
                key={v.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3"
              >
                <div>
                  <p className="text-sm font-medium">
                    {ambassadors.find((a) => a.id === v.ambassador_id)?.full_name ?? "Ambassador"} ·{" "}
                    {v.commission_type === "pro_recurring"
                      ? "Puntr Pro"
                      : v.commission_type === "adjustment"
                        ? "Adjustment"
                        : "PAYG credits"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    R{metric(v.qualifying_revenue)} qualifying · {v.commission_rate}% ·{" "}
                    {dateLabel(v.period_start)} · {v.transaction_reference ?? "No reference"}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <strong className="text-sm">R{Number(v.commission_amount).toFixed(2)}</strong>
                  <select
                    aria-label="Commission payout status"
                    className="h-8 rounded-md border border-input bg-background px-2 text-xs"
                    value={v.status}
                    onChange={(e) => {
                      const status = e.target.value;
                      const needsReason = status === "rejected" || status === "reversed";
                      const reason = needsReason
                        ? window.prompt("Reason (required)")?.trim()
                        : undefined;
                      if (needsReason && !reason) return;
                      void update(
                        "marketing_ambassador_commissions",
                        v.id,
                        reason ? { status, status_reason: reason } : { status },
                        "Commission status updated",
                      );
                    }}
                  >
                    <option value="pending">Pending</option>
                    <option value="approved">Approved</option>
                    <option value="paid" disabled={v.status !== "approved" && v.status !== "paid"}>
                      Paid
                    </option>
                    <option value="rejected">Rejected</option>
                    <option value="reversed">Reversed</option>
                  </select>
                </div>
              </div>
            ))}
            {!commissions.length && (
              <p className="text-sm text-muted-foreground">No commission entries yet.</p>
            )}
          </div>
        </section>
      )}
      {section === "email" && (
        <div className="grid gap-4 xl:grid-cols-[.8fr_1.2fr]">
          <form onSubmit={(e) => void addEmail(e)} className={panel}>
            <h3 className="font-semibold">Marketing email draft</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Brevo will send marketing campaigns. Resend remains reserved for
              transactional/internal email. Drafts are stored here; sending is not enabled until
              Brevo credentials and consent checks are configured.
            </p>
            <label className="mt-3 block text-xs">Internal campaign name</label>
            <Input
              className="mt-1"
              value={emailName}
              onChange={(e) => setEmailName(e.target.value)}
              placeholder="Founding member welcome"
            />
            <label className="mt-3 block text-xs">Subject</label>
            <Input
              className="mt-1"
              value={emailSubject}
              onChange={(e) => setEmailSubject(e.target.value)}
            />
            <label className="mt-3 block text-xs">Email content</label>
            <Textarea
              className="mt-1"
              rows={8}
              value={emailBody}
              onChange={(e) => setEmailBody(e.target.value)}
              placeholder="Draft email content…"
            />
            <Button
              className="mt-3 w-full"
              disabled={busy || !emailName.trim() || !emailSubject.trim()}
            >
              Save draft
            </Button>
          </form>
          <section className={panel}>
            <h3 className="font-semibold">Email campaign register</h3>
            <div className="mt-3 space-y-2">
              {emails.map((e) => (
                <div key={e.id} className="rounded-xl border border-border p-3">
                  <div className="flex justify-between gap-2">
                    <div>
                      <p className="font-medium">{e.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {e.subject} · {e.audience}
                      </p>
                    </div>
                    <span className="text-xs text-muted-foreground">{e.status}</span>
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Sent {e.sent_count} · Opens {e.open_count} · Clicks {e.click_count}
                  </p>
                </div>
              ))}
              {!emails.length && (
                <p className="text-sm text-muted-foreground">No email campaigns drafted.</p>
              )}
            </div>
          </section>
        </div>
      )}
      {section === "seo" && (
        <div className="grid gap-4 xl:grid-cols-[.8fr_1.2fr]">
          <form onSubmit={(e) => void addKeyword(e)} className={panel}>
            <h3 className="font-semibold">Keyword research backlog</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Capture target phrases, intent and content opportunities. AI research generation is
              not activated until a free-tier model is configured server-side.
            </p>
            <Input
              className="mt-4"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="e.g. South African football predictions"
            />
            <select
              className={field + " mt-2"}
              value={keywordIntent}
              onChange={(e) => setKeywordIntent(e.target.value)}
            >
              <option value="informational">Informational</option>
              <option value="commercial">Commercial</option>
              <option value="navigational">Navigational</option>
              <option value="transactional">Transactional</option>
            </select>
            <Button className="mt-3 w-full" disabled={busy || !keyword.trim()}>
              Add keyword
            </Button>
            <div className="mt-5 border-t border-border pt-4">
              <h4 className="text-sm font-semibold">SEO workflow</h4>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-muted-foreground">
                <li>Map one primary intent to each target page.</li>
                <li>Build topic clusters and internal links.</li>
                <li>Prioritise helpful sports analysis and original content.</li>
                <li>Review titles, metadata, schema and indexability.</li>
                <li>Measure organic visits and assisted registrations.</li>
              </ul>
            </div>
          </form>
          <section className={panel}>
            <h3 className="font-semibold">Keyword register</h3>
            <div className="mt-3 space-y-2">
              {keywords.map((k) => (
                <div
                  key={k.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3"
                >
                  <div>
                    <p className="text-sm font-medium">{k.keyword}</p>
                    <p className="text-xs text-muted-foreground">
                      {k.intent} · {k.topic_cluster || "Unassigned cluster"}
                    </p>
                  </div>
                  <select
                    className="h-8 rounded-md border border-input bg-background px-2 text-xs"
                    value={k.status}
                    onChange={(e) =>
                      void update(
                        "marketing_keyword_research",
                        k.id,
                        { status: e.target.value },
                        "Keyword status updated",
                      )
                    }
                  >
                    <option value="research">Research</option>
                    <option value="prioritised">Prioritised</option>
                    <option value="content_planned">Content planned</option>
                    <option value="published">Published</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>
              ))}
              {!keywords.length && (
                <p className="text-sm text-muted-foreground">No keywords saved.</p>
              )}
            </div>
          </section>
        </div>
      )}
      {section === "measurement" && (
        <div className="space-y-4">
          <NorthStarPanel />
          <SignupAttributionCard />
          <section className={panel}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-semibold">Campaign UTM link builder</h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  Build and save the exact landing-page URL used by the Meta carousel. The browser
                  stores the UTM source for the session and first-party analytics records events
                  only after Analytics consent.
                </p>
              </div>
              <span className="rounded-full bg-emerald-500/10 px-2.5 py-1 text-[10px] font-semibold text-emerald-600">
                First-party attribution active
              </span>
            </div>
            <form onSubmit={(e) => void saveUtmLink(e)} className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium">Link label</label>
                <Input
                  value={utmLinkLabel}
                  onChange={(e) => setUtmLinkLabel(e.target.value)}
                  placeholder="Meta Carousel — Founding Members"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium">Destination URL</label>
                <Input
                  value={utmDestination}
                  onChange={(e) => setUtmDestination(e.target.value)}
                  placeholder="https://puntr.co.za/"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium">Link to campaign record</label>
                <select
                  className={field}
                  value={utmCampaignRecord}
                  onChange={(e) => setUtmCampaignRecord(e.target.value)}
                >
                  {campaigns.map((campaign) => (
                    <option key={campaign.id} value={campaign.id}>
                      {campaign.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">utm_source</label>
                <Input
                  value={utmSource}
                  onChange={(e) => setUtmSource(e.target.value)}
                  placeholder="meta"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">utm_medium</label>
                <Input
                  value={utmMedium}
                  onChange={(e) => setUtmMedium(e.target.value)}
                  placeholder="paid_social"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">utm_campaign</label>
                <Input
                  value={utmCampaign}
                  onChange={(e) => setUtmCampaign(e.target.value)}
                  placeholder="founding_members_dec2026"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">utm_content</label>
                <Input
                  value={utmContent}
                  onChange={(e) => setUtmContent(e.target.value)}
                  placeholder="carousel_01"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium">utm_term (optional)</label>
                <Input
                  value={utmTerm}
                  onChange={(e) => setUtmTerm(e.target.value)}
                  placeholder="Optional audience / keyword identifier"
                />
              </div>
              <div className="sm:col-span-2 rounded-xl border border-border bg-muted/30 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  Generated tracking URL
                </p>
                <p className="mt-2 break-all font-mono text-xs">
                  {generatedUtmUrl || "Enter a valid destination URL to generate the link."}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => void copyUtmLink()}
                    disabled={!generatedUtmUrl}
                  >
                    <Copy size={13} /> Copy URL
                  </Button>
                  {generatedUtmUrl && (
                    <a
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-medium hover:bg-muted"
                      href={generatedUtmUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <ExternalLink size={13} /> Test destination
                    </a>
                  )}
                  <Button
                    type="submit"
                    size="sm"
                    disabled={busy || !utmLinkLabel.trim() || !generatedUtmUrl}
                  >
                    Save to tracking registry
                  </Button>
                </div>
              </div>
            </form>
          </section>
          <section className={panel}>
            <h3 className="font-semibold">Tracking link registry</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              First-party events are recorded after Analytics consent. Paid-media spend, impressions
              and click totals remain manual until channel reporting APIs are connected.
            </p>
            <form
              onSubmit={(e) => void addLink(e)}
              className="mt-3 grid gap-2 sm:grid-cols-[1fr_2fr_auto]"
            >
              <Input
                value={linkLabel}
                onChange={(e) => setLinkLabel(e.target.value)}
                placeholder="Link label"
              />
              <Input
                value={linkDestination}
                onChange={(e) => setLinkDestination(e.target.value)}
                placeholder="https://puntr.co.za/..."
              />
              <Button disabled={busy || !linkLabel.trim() || !linkDestination.trim()}>
                Add link
              </Button>
            </form>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-muted-foreground">
                  <tr>
                    <th className="p-2">Name</th>
                    <th className="p-2">Tracking URL</th>
                    <th className="p-2">Clicks</th>
                    <th className="p-2">Conversions</th>
                    <th className="p-2">Revenue</th>
                  </tr>
                </thead>
                <tbody>
                  {links.map((l) => (
                    <tr key={l.id} className="border-t border-border">
                      <td className="p-2 font-medium">{l.label}</td>
                      <td className="max-w-56 truncate p-2">
                        {l.tracking_url ?? l.destination_url}
                      </td>
                      <td className="p-2 tabular-nums">{metric(l.clicks)}</td>
                      <td className="p-2 tabular-nums">{metric(l.conversions)}</td>
                      <td className="p-2 tabular-nums">R{metric(l.revenue_zar)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <section className={panel}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-semibold">First-party campaign attribution</h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  Last 30 days · grouped by source, campaign, ad content and event. Authenticated
                  users are deduplicated account IDs observed on those events; counts are
                  consent-dependent.
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => void load(true)}
                disabled={refreshing}
              >
                <RefreshCw size={13} className={refreshing ? "animate-spin" : ""} /> Refresh
              </Button>
            </div>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-muted-foreground">
                  <tr>
                    <th className="p-2">Source</th>
                    <th className="p-2">Medium</th>
                    <th className="p-2">Campaign ID / name</th>
                    <th className="p-2">Ad / content ID</th>
                    <th className="p-2">Event</th>
                    <th className="p-2">Visitors</th>
                    <th className="p-2">Authenticated users</th>
                    <th className="p-2">Events</th>
                  </tr>
                </thead>
                <tbody>
                  {attributionRows.slice(0, 60).map((row, index) => (
                    <tr
                      key={row.utm_source + row.utm_campaign + row.utm_content + row.event + index}
                      className="border-t border-border"
                    >
                      <td className="p-2">{row.utm_source}</td>
                      <td className="p-2">{row.utm_medium}</td>
                      <td className="p-2 font-mono">{row.utm_campaign}</td>
                      <td className="p-2 font-mono">{row.utm_content}</td>
                      <td className="p-2">{row.event}</td>
                      <td className="p-2 tabular-nums">{metric(row.visitors)}</td>
                      <td className="p-2 tabular-nums">{metric(row.authenticated_users)}</td>
                      <td className="p-2 tabular-nums">{metric(row.events)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!attributionRows.length && (
              <p className="mt-3 text-sm text-muted-foreground">
                No consented campaign events have been recorded in the last 30 days yet.
              </p>
            )}
            <p className="mt-3 text-[11px] text-muted-foreground">
              Meta may append its own campaign and ad IDs as UTM values. Those IDs are retained here
              for ad-level attribution; your custom campaign name and carousel label remain
              available in the UTM builder.
            </p>
          </section>
          <section className={panel}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold">Meta Pixel event map</h3>
              <span className="rounded-full bg-muted px-2.5 py-1 text-[10px] font-semibold text-muted-foreground">
                Pixel not connected
              </span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              These are the intended Meta standard events and their existing first-party analytics
              equivalents. Meta Pixel delivery remains pending until the Pixel is configured and
              verified.
            </p>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-muted-foreground">
                  <tr>
                    <th className="p-2">Meta event</th>
                    <th className="p-2">Puntr first-party event</th>
                    <th className="p-2">Meta Pixel</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ["PageView", "page_viewed", "Pending"],
                    ["ViewContent", "landing_viewed / newsroom_article_viewed", "Pending"],
                    ["Lead", "early_access_submitted / feedback_submitted", "Pending"],
                    ["CompleteRegistration", "signup_completed / profile_created", "Pending"],
                    [
                      "InitiateCheckout",
                      "payment_initiated / subscription_checkout_started",
                      "Pending",
                    ],
                    ["Purchase", "payment_completed / wallet_topup_completed", "Pending"],
                  ].map(([event, source, status]) => (
                    <tr key={event} className="border-t border-border">
                      <td className="p-2 font-semibold">{event}</td>
                      <td className="p-2 font-mono">{source}</td>
                      <td className="p-2 text-muted-foreground">{status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              The first-party event pipeline already stores UTM attribution with consent. Next step:
              configure the public Pixel ID, event matching and browser/server deduplication. Never
              store Meta access tokens in browser code.
            </p>
          </section>
        </div>
      )}
      {section === "partners" && <Partnerships />}
      {section === "operations" && (
        <div className="space-y-4">
          <section className={panel}>
            <h3 className="font-semibold">Integration registry</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Operational status only. API credentials must be added as server-side secrets and
              never pasted into this interface.
            </p>
            <div className="mt-3 grid gap-3 md:grid-cols-2">
              {integrations.map((it) => (
                <div key={it.id} className="rounded-xl border border-border p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold">{providerNames[it.provider] ?? it.provider}</p>
                    <select
                      aria-label={`Status for ${it.provider}`}
                      className="h-8 rounded-md border border-input bg-background px-2 text-xs"
                      value={it.status}
                      onChange={(e) =>
                        void update(
                          "marketing_integrations",
                          it.id,
                          { status: e.target.value, last_checked_at: new Date().toISOString() },
                          "Integration status updated",
                        )
                      }
                    >
                      <option value="not_connected">Not connected</option>
                      <option value="configured">Configured</option>
                      <option value="connected">Connected</option>
                      <option value="attention">Needs attention</option>
                      <option value="not_applicable">Not applicable</option>
                    </select>
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">{it.purpose}</p>
                  <p className="mt-2 text-xs text-muted-foreground">{it.notes}</p>
                </div>
              ))}
            </div>
          </section>
          <section className={panel}>
            <h3 className="font-semibold">Monthly Lighthouse report register</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Store monthly Google Lighthouse / PageSpeed reports. Scheduling and automated
              collection require the server-side job and provider configuration.
            </p>
            <form onSubmit={(e) => void uploadReport(e)} className="mt-3 grid gap-2 sm:grid-cols-2">
              <Input
                value={reportUrl}
                onChange={(e) => setReportUrl(e.target.value)}
                placeholder="Page URL"
              />
              {["Performance", "Accessibility", "Best practices", "SEO"].map((label, i) => (
                <Input
                  key={label}
                  value={reportScores[i]}
                  onChange={(e) =>
                    setReportScores((old) => old.map((v, j) => (i === j ? e.target.value : v)))
                  }
                  placeholder={label + " score (0–100)"}
                  inputMode="numeric"
                />
              ))}
              <Button className="sm:col-span-2">Save monthly report</Button>
            </form>
            <div className="mt-3 space-y-2">
              {reports.map((r) => (
                <div key={r.id} className="rounded-lg border border-border p-3">
                  <p className="text-sm font-medium">{r.page_url}</p>
                  <p className="text-xs text-muted-foreground">
                    {dateLabel(r.report_month)} · Performance {r.performance_score ?? "–"} ·
                    Accessibility {r.accessibility_score ?? "–"} · Best practices{" "}
                    {r.best_practices_score ?? "–"} · SEO {r.seo_score ?? "–"}
                  </p>
                  {r.report_url && (
                    <a
                      className="text-xs text-primary underline"
                      href={r.report_url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Open report
                    </a>
                  )}
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
      <p className="text-center text-[10px] text-muted-foreground">
        Admin-only workspace · Updates sync through Supabase Realtime · Changes are also written to
        Admin → Platform Updates.
      </p>
    </div>
  );
}
