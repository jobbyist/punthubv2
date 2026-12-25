import { DrawRules } from "@/components/draw-rules";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { Bug, Lightbulb, MessageSquare, ShieldAlert, Send, CheckCircle2 } from "lucide-react";

import { RgNotice } from "@/components/rg-notice";
import { useSession } from "@/components/session";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { submitForm } from "@/lib/forms.functions";
import { headT } from "@/lib/i18n/head";

export const Route = createFileRoute("/feedback")({
  // A feature can open this form with its own name filled in, for example ?page=Fantasy%20Arena.
  validateSearch: (search: Record<string, unknown>): { page?: string } =>
    typeof search["page"] === "string" ? { page: search["page"].slice(0, 180) } : {},
  head: ({ match }) => {
    const t = headT(match.context.locale, "feedback");
    return {
      links: [{ rel: "canonical", href: "https://puntr.co.za/feedback" }],
      meta: [
        { title: "Feedback & Support | Puntr" },
        {
          name: "description",
          content:
            "Share feedback, report a bug or abuse, raise a complaint, and help improve Puntr.",
        },
        { property: "og:title", content: "Feedback & Support | Puntr" },
        { property: "og:description", content: "Help us make Puntr better." },
      ],
    };
  },
  component: Feedback,
});

const TYPES = [
  {
    id: "general",
    title: "General feedback",
    detail: "Tell us what is working and what could be better.",
    icon: MessageSquare,
  },
  {
    id: "bug",
    title: "Report a bug",
    detail: "Something is broken, behaving unexpectedly or displaying incorrect information.",
    icon: Bug,
  },
  {
    id: "feature",
    title: "Suggest a feature",
    detail: "Share an idea, improvement or capability you would like to see.",
    icon: Lightbulb,
  },
  {
    id: "complaint",
    title: "Complaint or service issue",
    detail: "Raise a concern about your experience with Puntr.",
    icon: MessageSquare,
  },
  {
    id: "abuse",
    title: "Report abuse or misconduct",
    detail: "Report harassment, impersonation, suspicious activity or harmful content.",
    icon: ShieldAlert,
  },
] as const;

type FeedbackType = (typeof TYPES)[number]["id"];

function Feedback() {
  const { user, profile, isSignedIn } = useSession();
  const [type, setType] = useState<FeedbackType>("general");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const search = Route.useSearch();
  const [page, setPage] = useState(search.page ?? "");
  const [severity, setSeverity] = useState("normal");
  const [name, setName] = useState(profile?.display_name ?? profile?.username ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [followUp, setFollowUp] = useState(true);
  const [rating, setRating] = useState(0);
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [errorText, setErrorText] = useState("");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (message.trim().length < 10) {
      setErrorText("Please provide a little more detail (at least 10 characters).");
      return;
    }
    setState("sending");
    setErrorText("");
    const isReport = type === "bug" || type === "abuse";
    const result = await submitForm({
      data: {
        form: isReport ? "report" : type === "general" ? "survey" : "other",
        name: name.trim() || undefined,
        email: email.trim() || undefined,
        message: message.trim().slice(0, 4000),
        meta: {
          category: type,
          subject: subject.trim().slice(0, 180) || "No subject",
          page_or_feature: page.trim().slice(0, 180) || "Not specified",
          severity: isReport ? severity : "not_applicable",
          username: profile?.username ?? "guest",
          rating: rating ? String(rating) : "not_provided",
          follow_up_requested: followUp && !!email.trim() ? "yes" : "no",
          source: "platform_feedback_centre",
        },
      },
    }).catch(() => ({ ok: false, error: "save_failed" }));
    if (!result.ok) {
      setState("error");
      setErrorText(
        result.error === "rate_limited"
          ? "Too many submissions. Please try again later."
          : "We could not submit this yet. Please try again.",
      );
      return;
    }
    setState("done");
    setSubject("");
    setMessage("");
    setPage("");
    setRating(0);
  }

  if (state === "done") {
    return (
      <main className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
        <div className="card-surface p-8 text-center sm:p-10">
          <CheckCircle2 className="mx-auto size-12 text-primary" />
          <p className="mt-5 text-xs font-bold text-primary">Puntr feedback loop</p>
          <h1 className="mt-2 text-3xl font-extrabold">Thanks for helping us improve.</h1>
          <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-muted-foreground">
            Your submission has been recorded and routed to the Puntr team. If you requested a
            response and supplied your email address, we can follow up with you.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button onClick={() => setState("idle")}>Send another</Button>
            <Button asChild variant="outline">
              <Link to="/">Back to Puntr</Link>
            </Button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <div className="max-w-2xl">
        <p className="text-xs font-bold text-primary">Your voice shapes Puntr</p>
        <h1 className="mt-3 text-[clamp(2.2rem,6vw,3.5rem)] font-extrabold leading-[1.03]">
          Help us make <span className="text-primary">Puntr better.</span>
        </h1>
        <p className="mt-4 text-base leading-relaxed text-muted-foreground">
          Share your experience, tell us what you need, or flag something that is not right. This
          feedback centre is open to every Puntr user — not just Founding Members.
        </p>
      </div>

      <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {TYPES.map(({ id, title, detail, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setType(id)}
            aria-pressed={type === id}
            className={`rounded-xl border p-4 text-left transition-all hover:border-primary ${type === id ? "border-primary bg-primary/5 ring-1 ring-primary/20" : "border-border bg-card"}`}
          >
            <Icon className={`size-5 ${type === id ? "text-primary" : "text-muted-foreground"}`} />
            <span className="mt-3 block text-sm font-bold">{title}</span>
            <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">
              {detail}
            </span>
          </button>
        ))}
      </div>

      <form onSubmit={onSubmit} className="card-surface mt-6 space-y-5 p-5 sm:p-7">
        <div>
          <h2 className="text-xl font-bold">{TYPES.find((item) => item.id === type)?.title}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            The more context you provide, the easier it is for us to act on your submission.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="fb-subject">
              Subject <span className="text-muted-foreground">(optional)</span>
            </Label>
            <Input
              id="fb-subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              maxLength={180}
              placeholder="A short summary"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="fb-page">
              Page or feature involved <span className="text-muted-foreground">(optional)</span>
            </Label>
            <Input
              id="fb-page"
              value={page}
              onChange={(e) => setPage(e.target.value)}
              maxLength={180}
              placeholder="e.g. Predictions, Fantasy Arena, account"
            />
          </div>
        </div>
        {(type === "bug" || type === "abuse") && (
          <div className="space-y-1.5">
            <Label htmlFor="fb-severity">Priority</Label>
            <select
              id="fb-severity"
              value={severity}
              onChange={(e) => setSeverity(e.target.value)}
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="normal">Normal — limited impact</option>
              <option value="high">High — significantly affects use</option>
              <option value="urgent">
                Urgent — safety, account security or platform-wide issue
              </option>
            </select>
          </div>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="fb-message">
            {type === "feature"
              ? "Describe your idea"
              : type === "abuse"
                ? "Describe what happened and where"
                : type === "bug"
                  ? "What happened? What did you expect to happen?"
                  : "Tell us more"}
          </Label>
          <Textarea
            id="fb-message"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            required
            minLength={10}
            maxLength={4000}
            rows={6}
            placeholder={
              type === "bug"
                ? "Include the steps to reproduce the issue, what you expected, and what happened instead."
                : type === "abuse"
                  ? "Include relevant usernames, links or content locations. Do not include passwords or payment card details."
                  : "Share as much useful context as you can..."
            }
          />
          <p className="text-right text-xs text-muted-foreground">{message.length}/4000</p>
        </div>
        {type === "general" && (
          <div className="space-y-2">
            <Label>
              How is your experience with Puntr so far?{" "}
              <span className="text-muted-foreground">(optional)</span>
            </Label>
            <div className="flex gap-2" role="radiogroup" aria-label="Experience rating">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={rating === n}
                  onClick={() => setRating(n)}
                  className={`size-11 rounded-lg border text-sm font-bold ${rating === n ? "border-primary bg-primary text-primary-foreground" : "border-border hover:border-primary"}`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="fb-name">
              Name <span className="text-muted-foreground">(optional)</span>
            </Label>
            <Input
              id="fb-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={120}
              autoComplete="name"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="fb-email">
              Email{" "}
              {followUp && <span className="text-muted-foreground">(needed for a reply)</span>}
            </Label>
            <Input
              id="fb-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              maxLength={254}
              autoComplete="email"
              placeholder="you@example.com"
            />
          </div>
        </div>
        <label className="flex items-start gap-2 text-sm text-muted-foreground">
          <input
            type="checkbox"
            className="mt-1"
            checked={followUp}
            onChange={(e) => setFollowUp(e.target.checked)}
          />
          I am happy for the Puntr team to contact me about this submission.
        </label>
        <p className="text-xs leading-relaxed text-muted-foreground">
          Please do not submit passwords, full payment details or other sensitive information.
          Reports are reviewed by the Puntr team. For urgent personal safety or responsible-gambling
          support, use our{" "}
          <Link to="/responsible-play" className="text-primary underline">
            Responsible Play resources
          </Link>
          .
        </p>
        {errorText && (
          <p role="alert" className="text-sm text-destructive">
            {errorText}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={state === "sending"}>
            <Send className="mr-2 size-4" />
            {state === "sending" ? "Submitting..." : "Submit to Puntr"}
          </Button>
          <Link to="/privacy" className="text-xs text-muted-foreground underline">
            Privacy policy
          </Link>
        </div>
      </form>
      <div className="mt-6 rounded-xl border border-border p-5">
        <h2 className="font-bold">Need help with something else?</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          For account and general support, visit the Help Centre.
        </p>
        <Button asChild variant="outline" className="mt-3">
          <Link to="/support">Visit Help Centre</Link>
        </Button>
      </div>
      <RgNotice variant="compact" className="mt-10" />
      <DrawRules />
    </main>
  );
}
