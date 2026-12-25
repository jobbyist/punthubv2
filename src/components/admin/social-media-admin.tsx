import { useMemo, useState } from "react";
import { toast } from "sonner";
import { ImagePlus, Plus, Save, Sparkles, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAsync } from "@/hooks/use-async";
import {
  adminSocialMediaDailyFixture,
  adminSocialMediaDelete,
  adminSocialMediaDesk,
  adminSocialMediaGenerateCaption,
  adminSocialMediaGenerateCreative,
  adminSocialMediaSave,
  type SocialPost,
  type SocialMediaFixture,
} from "@/lib/social-media-admin.functions";

const panel = "card-surface rounded-2xl p-4 sm:p-5";
const platformOptions = [
  { value: "instagram", label: "Instagram" },
  { value: "facebook", label: "Facebook" },
  { value: "x", label: "X" },
];
const formatOptions = [
  { value: "square", label: "Square · 1080 × 1080" },
  { value: "portrait", label: "Portrait · 1080 × 1350" },
  { value: "landscape", label: "Landscape · 1200 × 675" },
  { value: "story", label: "Story · 1080 × 1350" },
];
const CONTENT_IDEAS = [
  [
    "Matchday watchlist",
    "Build a preview around confirmed upcoming fixtures. Use current verified fixture data only.",
    "Sports intelligence",
  ],
  [
    "Puntr product spotlight",
    "Explain how Puntr helps members compare information and make more informed decisions.",
    "Product education",
  ],
  [
    "Community question",
    "Ask the community which fixture or football storyline they are following this week.",
    "Community",
  ],
  [
    "Stat of the week",
    "Share one verified football statistic with its source and a short explanation.",
    "Sports intelligence",
  ],
  [
    "Responsible play reminder",
    "Create a positive reminder about limits, breaks and keeping sport enjoyable.",
    "Responsible play",
  ],
  [
    "Feature walkthrough",
    "Show one useful Puntr feature in a short step-by-step carousel.",
    "Product education",
  ],
  [
    "Weekend fixture guide",
    "Highlight notable confirmed fixtures across covered competitions without predictions or guarantees.",
    "Sports intelligence",
  ],
  [
    "Behind the numbers",
    "Explain how verified results and transparent records support better sports discussion.",
    "PFIE and trust",
  ],
  [
    "Fan poll",
    "Invite followers to vote on a football debate that does not involve staking money.",
    "Community",
  ],
  [
    "Myth vs fact",
    "Correct a common misconception about football statistics or betting probabilities.",
    "Education",
  ],
  [
    "New member welcome",
    "Introduce the Puntr community and explain how new members can get started.",
    "Community",
  ],
  [
    "Match recap",
    "Summarise a completed match using confirmed score and key match facts.",
    "Sports intelligence",
  ],
  [
    "PUNT AI explainer",
    "Show how PUNT AI can help interpret match information while explaining its limitations.",
    "Product education",
  ],
  [
    "Mini-league spotlight",
    "Explain how members can compete with friends in prediction mini-leagues.",
    "Community",
  ],
  [
    "Responsible play resources",
    "Point followers towards South Africa's responsible-gambling support resources.",
    "Responsible play",
  ],
  [
    "Bookmaker comparison tip",
    "Explain how to compare published markets and terms without endorsing a wager.",
    "Education",
  ],
  [
    "Football glossary",
    "Explain one useful football or statistical term in plain language.",
    "Education",
  ],
  [
    "Weekend community roundup",
    "Highlight positive community activity and useful discussions from the week.",
    "Community",
  ],
  [
    "Behind the build",
    "Share a verified product-development update from the Puntr team.",
    "Brand story",
  ],
  [
    "Prediction integrity",
    "Explain why transparent records and settled outcomes matter more than bold claims.",
    "PFIE and trust",
  ],
  [
    "Fixture focus",
    "Choose a confirmed upcoming fixture and share neutral context from reliable data.",
    "Sports intelligence",
  ],
  [
    "Fan debate",
    "Start a respectful football discussion about teams, tactics or players.",
    "Community",
  ],
  [
    "How it works",
    "Break down one step in the Puntr member experience with a clear CTA.",
    "Product education",
  ],
  [
    "Results round-up",
    "Recap verified completed results and remind users that past performance is not predictive.",
    "Sports intelligence",
  ],
  [
    "Creator spotlight",
    "Recognise a community contributor or ambassador with permission.",
    "Community",
  ],
  [
    "Data literacy",
    "Explain a probability, form or performance metric and what it cannot tell us.",
    "Education",
  ],
  [
    "Matchday checklist",
    "Share a simple checklist for following fixtures and enjoying the match responsibly.",
    "Responsible play",
  ],
  [
    "Product feedback",
    "Ask members which part of Puntr they would most like improved next.",
    "Community",
  ],
  [
    "Month in review",
    "Summarise verified product, community and sports-content highlights from the month.",
    "Brand story",
  ],
  [
    "Next month preview",
    "Invite the community to share the competitions and features they want covered next.",
    "Community",
  ],
].map(([title, topic, campaign]) => ({ title, topic, campaign }));
const dateKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const localInput = (iso: string) => {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const dateLabel = (d: Date) =>
  new Intl.DateTimeFormat("en-ZA", { weekday: "short", day: "numeric", month: "short" }).format(d);
const blank = () => ({
  id: undefined as string | undefined,
  title: "",
  topic: "",
  caption: "",
  platform: "instagram",
  format: "square",
  status: "draft",
  scheduledAt: "",
  campaign: "",
  hashtags: [] as string[],
  creativeUrl: "",
});

export function SocialMediaAdminTab() {
  const [nonce, setNonce] = useState(0);
  const desk = useAsync(() => adminSocialMediaDesk(), [nonce]);
  const [draft, setDraft] = useState(blank());
  const [tone, setTone] = useState("Confident, witty, distinctly South African");
  const [objective, setObjective] = useState("Engagement and brand awareness");
  const [busy, setBusy] = useState<"caption" | "creative" | "save" | null>(null);
  const [selectedFixture, setSelectedFixture] = useState<SocialMediaFixture | null>(null);
  const posts = desk.data?.posts ?? [];
  const days = useMemo(
    () =>
      Array.from({ length: 30 }, (_, i) => {
        const d = new Date();
        d.setHours(0, 0, 0, 0);
        d.setDate(d.getDate() + i);
        return d;
      }),
    [],
  );
  const postForDay = (key: string) =>
    posts.filter((p) => p.scheduledAt && dateKey(new Date(p.scheduledAt)) === key);
  function startNew(day?: Date, idea?: { title: string; topic: string; campaign: string }) {
    setSelectedFixture(null);
    setDraft({
      ...blank(),
      title: idea?.title ?? "",
      topic: idea?.topic ?? "",
      campaign: idea?.campaign ?? "",
      scheduledAt: day
        ? localInput(
            new Date(day.getFullYear(), day.getMonth(), day.getDate(), 10, 0).toISOString(),
          )
        : "",
    });
  }
  async function startDailyPrediction(day: Date) {
    setBusy("caption");
    setSelectedFixture(null);
    try {
      const r = await adminSocialMediaDailyFixture({ data: { day: dateKey(day) } });
      if (!r.ok || !r.data) throw new Error(r.message ?? "Fixture lookup failed");
      if (!r.data.fixture) {
        toast.warning(
          "No verified upcoming fixture is available for this date. Choose a manual content idea instead.",
        );
        return;
      }
      const f = r.data.fixture;
      setSelectedFixture(f);
      setDraft({
        ...blank(),
        title: `Daily Score Prediction · ${f.home} vs ${f.away}`,
        topic: `Promote the free PSL Score Predictor mini league and private mini-leagues. Verified fixture: ${f.home} vs ${f.away}. Competition: ${f.competition}. Kick-off: ${new Date(f.kickoffAt).toLocaleString("en-ZA", { timeZone: "Africa/Johannesburg" })} SAST. Mention the monthly voucher giveaway: individual members of qualifying Festive League/private mini-leagues earn 1 entry (4–7 members), 2 (8–14), or 3 (15+), maximum 3 per person. Public PSL Season Mini League excluded. Prizes up to R250; full rules and Ts & Cs on Puntr website.`,
        campaign: "Daily Score Prediction",
        scheduledAt: localInput(
          new Date(day.getFullYear(), day.getMonth(), day.getDate(), 10, 0).toISOString(),
        ),
      });
      toast.success(`Verified fixture loaded · ${f.home} vs ${f.away}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Fixture lookup failed");
    } finally {
      setBusy(null);
    }
  }
  function edit(p: SocialPost) {
    setSelectedFixture(null);
    setDraft({
      id: p.id,
      title: p.title,
      topic: p.topic,
      caption: p.caption,
      platform: p.platform,
      format: p.format,
      status: p.status,
      scheduledAt: p.scheduledAt ? localInput(p.scheduledAt) : "",
      campaign: p.campaign ?? "",
      hashtags: p.hashtags,
      creativeUrl: p.creativeUrl ?? "",
    });
  }
  async function generateCaption() {
    if (!draft.topic.trim()) {
      toast.error("Add a topic first.");
      return;
    }
    setBusy("caption");
    try {
      const r = await adminSocialMediaGenerateCaption({
        data: {
          topic: draft.topic,
          fixtureId: selectedFixture?.id,
          platform: draft.platform,
          tone,
          objective,
        },
      });
      if (!r.ok || !r.data) throw new Error(r.message ?? "Caption generation failed");
      setDraft((v) => ({ ...v, caption: r.data!.caption, hashtags: r.data!.hashtags }));
      toast.success(`Caption generated · ${r.data.model}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Caption generation failed");
    } finally {
      setBusy(null);
    }
  }
  async function generateCreative() {
    if (!draft.title.trim() || !draft.topic.trim()) {
      toast.error("Add a title and topic first.");
      return;
    }
    setBusy("creative");
    try {
      const r = await adminSocialMediaGenerateCreative({
        data: {
          title: draft.title,
          topic: draft.topic,
          fixtureId: selectedFixture?.id,
          platform: draft.platform,
          format: draft.format,
        },
      });
      if (!r.ok || !r.data) throw new Error(r.message ?? "Creative generation failed");
      setDraft((v) => ({ ...v, creativeUrl: r.data!.url }));
      toast.success(`Creative ready · ${r.data.width} × ${r.data.height}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Creative generation failed");
    } finally {
      setBusy(null);
    }
  }
  async function save() {
    if (!draft.title.trim() || !draft.topic.trim() || !draft.caption.trim()) {
      toast.error("Title, topic and caption are required.");
      return;
    }
    setBusy("save");
    try {
      const r = await adminSocialMediaSave({
        data: {
          id: draft.id,
          title: draft.title,
          topic: draft.topic,
          caption: draft.caption,
          platform: draft.platform,
          format: draft.format,
          status: draft.status,
          scheduledAt: draft.scheduledAt ? new Date(draft.scheduledAt).toISOString() : null,
          campaign: draft.campaign,
          hashtags: draft.hashtags,
          creativeUrl: draft.creativeUrl,
        },
      });
      if (!r.ok) throw new Error(r.message ?? "Save failed");
      toast.success("Social post saved.");
      setNonce((n) => n + 1);
      setDraft(blank());
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Save failed");
    } finally {
      setBusy(null);
    }
  }
  async function remove() {
    if (!draft.id || !window.confirm("Delete this social post?")) return;
    try {
      const r = await adminSocialMediaDelete({ data: { id: draft.id } });
      if (!r.ok) throw new Error(r.message ?? "Delete failed");
      toast.success("Post deleted.");
      setNonce((n) => n + 1);
      setDraft(blank());
      setSelected(null);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Delete failed");
    }
  }
  if (desk.loading && !desk.data)
    return (
      <div
        className="h-48 animate-pulse rounded-2xl bg-muted"
        aria-label="Loading social calendar"
      />
    );
  if (desk.failed || !desk.data)
    return (
      <p className="text-sm text-destructive">
        Unable to load the social media workspace. Refresh and try again.
      </p>
    );
  return (
    <div className="space-y-5">
      {desk.data.migrationPending && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 text-sm">
          <strong>Preview setup pending:</strong> The Social Media database migration has not been
          applied to this environment. The interface and content plan are available to review;
          saving posts requires applying <code>20261220000000_social_media_studio.sql</code>.
        </div>
      )}
      <section className="grid gap-3 sm:grid-cols-3">
        {[
          ["30 days", "Rolling planning window"],
          [String(posts.length), "Saved posts"],
          [String(posts.filter((p) => p.status === "scheduled").length), "Scheduled drafts"],
        ].map(([v, l]) => (
          <div key={l} className={panel}>
            <p className="text-2xl font-bold tabular-nums">{v}</p>
            <p className="mt-1 text-xs text-muted-foreground">{l}</p>
          </div>
        ))}
      </section>
      <section className={panel}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[.16em] text-primary">
              Publishing planner
            </p>
            <h3 className="mt-1 text-xl font-bold">Next 30 days</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Plan a balanced mix of product, sports culture, community and responsible-play
              content.
            </p>
          </div>
          <Button onClick={() => startNew()}>
            <Plus className="mr-2 size-4" />
            Create post
          </Button>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
          {days.map((day, index) => {
            const key = dateKey(day);
            const items = postForDay(key);
            const idea = CONTENT_IDEAS[index]!;
            return (
              <div
                key={key}
                className="min-h-28 rounded-xl border border-border bg-background p-3 text-left transition hover:border-primary/50 hover:bg-primary/[.03]"
              >
                <span className="flex items-center justify-between text-xs font-semibold">
                  {dateLabel(day)}
                  <Plus className="size-3.5 text-muted-foreground" />
                </span>
                {items.length ? (
                  items.map((p) => (
                    <button
                      type="button"
                      key={p.id}
                      onClick={() => edit(p)}
                      className="mt-2 block w-full truncate rounded-md bg-primary/10 px-2 py-1 text-left text-[11px] font-semibold text-primary"
                    >
                      {p.platform.toUpperCase()} · {p.title}
                    </button>
                  ))
                ) : (
                  <span className="mt-3 block text-[11px] font-semibold leading-snug text-foreground/80">
                    {idea.title}
                    <span className="mt-1 block text-[10px] font-normal text-muted-foreground">
                      {idea.campaign}
                    </span>
                  </span>
                )}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    void startDailyPrediction(day);
                  }}
                  className="mt-3 w-full rounded-lg border border-primary/40 bg-primary/10 px-2 py-2 text-[10px] font-bold text-primary hover:bg-primary/15"
                >
                  + Daily score prediction
                </button>
              </div>
            );
          })}
        </div>
      </section>
      <section className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.1fr)_minmax(320px,.9fr)]">
        <div className={panel}>
          <div className="flex items-center gap-2">
            <Sparkles className="size-4 text-primary" />
            <h3 className="text-lg font-bold">
              {draft.id ? "Edit social post" : "Caption studio"}
            </h3>
          </div>
          <div className="mt-4 space-y-3">
            <label className="block text-xs font-semibold">
              Post title
              <Input
                className="mt-1"
                value={draft.title}
                onChange={(e) => setDraft((v) => ({ ...v, title: e.target.value }))}
                placeholder="e.g. The matchday conversation starts here"
              />
            </label>
            {selectedFixture && (
              <div className="rounded-xl border border-primary/30 bg-primary/5 p-3 text-xs">
                <p className="font-bold text-primary">Verified Puntr fixture selected</p>
                <p className="mt-1 font-semibold">
                  {selectedFixture.home} vs {selectedFixture.away}
                </p>
                <p className="text-muted-foreground">
                  {selectedFixture.competition} ·{" "}
                  {new Date(selectedFixture.kickoffAt).toLocaleString("en-ZA", {
                    timeZone: "Africa/Johannesburg",
                  })}{" "}
                  SAST
                </p>
                <p className="mt-1 text-muted-foreground">
                  The fixture is revalidated on the server when captions and creatives are
                  generated.
                </p>
              </div>
            )}
            <label className="block text-xs font-semibold">
              Content topic / brief
              <Textarea
                className="mt-1"
                rows={3}
                value={draft.topic}
                onChange={(e) => setDraft((v) => ({ ...v, topic: e.target.value }))}
                placeholder="What should this post communicate? Add verified details and the intended call to action."
              />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs font-semibold">
                Platform
                <select
                  className="mt-1 h-10 w-full rounded-lg border border-border bg-background px-3 text-sm"
                  value={draft.platform}
                  onChange={(e) => setDraft((v) => ({ ...v, platform: e.target.value }))}
                >
                  {platformOptions.map((x) => (
                    <option key={x.value} value={x.value}>
                      {x.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-semibold">
                Creative format
                <select
                  className="mt-1 h-10 w-full rounded-lg border border-border bg-background px-3 text-sm"
                  value={draft.format}
                  onChange={(e) => setDraft((v) => ({ ...v, format: e.target.value }))}
                >
                  {formatOptions.map((x) => (
                    <option key={x.value} value={x.value}>
                      {x.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs font-semibold">
                Writing tone
                <Input className="mt-1" value={tone} onChange={(e) => setTone(e.target.value)} />
              </label>
              <label className="block text-xs font-semibold">
                Objective
                <Input
                  className="mt-1"
                  value={objective}
                  onChange={(e) => setObjective(e.target.value)}
                />
              </label>
            </div>
            <Button
              variant="outline"
              disabled={busy !== null}
              onClick={() => void generateCaption()}
            >
              <Sparkles className="mr-2 size-4" />
              {busy === "caption" ? "Generating…" : "Generate caption with Gemini"}
            </Button>
            <label className="block text-xs font-semibold">
              Caption
              <Textarea
                className="mt-1"
                rows={7}
                value={draft.caption}
                onChange={(e) => setDraft((v) => ({ ...v, caption: e.target.value }))}
                placeholder="Your generated or edited caption appears here."
              />
            </label>
            {draft.hashtags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {draft.hashtags.map((tag) => (
                  <span key={tag} className="rounded-full bg-muted px-2 py-1 text-[11px]">
                    {tag.startsWith("#") ? tag : "#" + tag}
                  </span>
                ))}
              </div>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs font-semibold">
                Campaign / pillar
                <Input
                  className="mt-1"
                  value={draft.campaign}
                  onChange={(e) => setDraft((v) => ({ ...v, campaign: e.target.value }))}
                  placeholder="Matchday / Community / Product"
                />
              </label>
              <label className="block text-xs font-semibold">
                Schedule date & time
                <input
                  type="datetime-local"
                  className="mt-1 h-10 w-full rounded-lg border border-border bg-background px-3 text-sm"
                  value={draft.scheduledAt}
                  onChange={(e) => setDraft((v) => ({ ...v, scheduledAt: e.target.value }))}
                />
              </label>
            </div>
            <label className="block text-xs font-semibold">
              Workflow status
              <select
                className="mt-1 h-10 w-full rounded-lg border border-border bg-background px-3 text-sm"
                value={draft.status}
                onChange={(e) => setDraft((v) => ({ ...v, status: e.target.value }))}
              >
                <option value="draft">Draft</option>
                <option value="scheduled">Scheduled (internal planner)</option>
                <option value="published">Published (mark manually)</option>
                <option value="archived">Archived</option>
              </select>
            </label>
            <div className="flex flex-wrap gap-2">
              <Button disabled={busy !== null} onClick={() => void save()}>
                <Save className="mr-2 size-4" />
                {busy === "save" ? "Saving…" : "Save post"}
              </Button>
              <Button
                variant="outline"
                disabled={busy !== null}
                onClick={() => void generateCreative()}
              >
                <ImagePlus className="mr-2 size-4" />
                {busy === "creative" ? "Creating…" : "Generate creative"}
              </Button>
              {draft.id && (
                <Button variant="destructive" onClick={() => void remove()}>
                  <Trash2 className="mr-2 size-4" />
                  Delete
                </Button>
              )}
            </div>
          </div>
        </div>
        <div className={panel}>
          <h3 className="text-lg font-bold">Creative preview</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Puntr-branded SVG artwork, rendered at the selected output dimensions.
          </p>
          {draft.creativeUrl ? (
            <div className="mt-4 space-y-3">
              <img
                src={draft.creativeUrl}
                alt="Generated Puntr social creative"
                className="w-full rounded-xl border border-border"
              />
              <a
                href={draft.creativeUrl}
                target="_blank"
                rel="noreferrer"
                className="text-sm font-semibold text-primary underline"
              >
                Open full-resolution creative
              </a>
            </div>
          ) : (
            <div className="mt-4 grid aspect-square place-items-center rounded-xl border border-dashed border-border bg-muted/30 p-8 text-center">
              <div>
                <ImagePlus className="mx-auto size-8 text-muted-foreground" />
                <p className="mt-3 text-sm font-semibold">Your creative will appear here</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Generate a caption and visual, then save the post.
                </p>
              </div>
            </div>
          )}
          <div className="mt-4 rounded-xl bg-muted/50 p-3 text-xs text-muted-foreground">
            Publishing integrations are not connected in this release. Scheduled posts are managed
            in the Puntr content calendar and must be published through the relevant platform until
            official account permissions are configured.
          </div>
        </div>
      </section>
      <section className={panel}>
        <h3 className="font-bold">Recent content</h3>
        {posts.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">
            No posts yet. Start by creating a post or planning a calendar slot.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-border">
            {posts.slice(0, 20).map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{p.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {p.platform.toUpperCase()} · {p.status} ·{" "}
                    {p.scheduledAt
                      ? new Date(p.scheduledAt).toLocaleString("en-ZA")
                      : "Unscheduled"}
                  </p>
                </div>
                <Button size="sm" variant="outline" onClick={() => edit(p)}>
                  Edit
                </Button>
                {p.creativeUrl && (
                  <a
                    href={p.creativeUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-primary underline"
                  >
                    Creative
                  </a>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
