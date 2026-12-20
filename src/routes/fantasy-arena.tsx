import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight, CircleDot, ShieldCheck, Sparkles, Swords, Trophy, Users } from "lucide-react";
import { AppShell, PageHeading } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { NotifyMeButton } from "@/components/notify-me-button";
import { RequireMember } from "@/components/account-gate";
import { RgNotice } from "@/components/rg-notice";

const SPORTS = [
  { name: "Soccer", format: "Build a squad. Own every matchday.", code: "01" },
  { name: "Rugby", format: "Pick your XV. Make every phase count.", code: "02" },
  { name: "Basketball", format: "Draft your lineup. Run the court.", code: "03" },
  { name: "Cricket", format: "Select your XI. Play the long game.", code: "04" },
];

export const Route = createFileRoute("/fantasy-arena")({
  head: () => ({
    meta: [
      { title: "Fantasy Arena 3.0 — Early Access | Puntr" },
      {
        name: "description",
        content:
          "Request early access to Puntr Fantasy Arena 3.0: original fantasy competitions across soccer, rugby, basketball and cricket.",
      },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: FantasyArenaPage,
});

function FantasyArenaPage() {
  return (
    <RequireMember>
      {() => (
        <AppShell>
          <PageHeading
            art="arena"
            title="Fantasy Arena 3.0"
            subtitle="Four sports. One competitive universe. Your next season starts here."
          />
          <div className="mx-auto max-w-5xl space-y-8">
            <section className="relative isolate overflow-hidden border border-primary/30 bg-card px-5 py-9 sm:px-9 sm:py-12">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-24 -top-24 -z-10 size-80 rounded-full bg-primary/15 blur-3xl"
              />
              <div className="flex flex-wrap items-center gap-2">
                <span className="border border-primary/50 bg-primary/10 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.2em] text-primary">
                  Member early access
                </span>
                <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
                  In development
                </span>
              </div>
              <h2 className="mt-5 max-w-3xl text-4xl font-black leading-[1.02] tracking-tight sm:text-6xl">
                The game is bigger
                <span className="block text-primary">than the score.</span>
              </h2>
              <p className="mt-5 max-w-2xl text-sm leading-7 text-muted-foreground sm:text-base">
                Build your fantasy identity, manage your squad and compete across a world of
                original clubs, leagues and athletes. Bring your people with you through Puntr
                Mini Leagues and chase a place at the top of the Arena.
              </p>
              <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
                <NotifyMeButton
                  feature="fantasy_arena"
                  ctaLabel="Request early access"
                  doneLabel="Early access requested"
                />
                <Button asChild size="lg" variant="outline">
                  <Link to="/leagues">
                    Explore Mini Leagues <ArrowUpRight className="ml-2 size-4" aria-hidden />
                  </Link>
                </Button>
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                Early access requests are tied to your Puntr account. No payment or points stake is required.
              </p>
            </section>

            <section aria-labelledby="sports-title">
              <div className="mb-4 flex items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-primary">
                    Four sports at launch
                  </p>
                  <h2 id="sports-title" className="mt-1 text-2xl font-black tracking-tight sm:text-3xl">
                    Choose your arena.
                  </h2>
                </div>
                <span className="hidden text-xs text-muted-foreground sm:block">One account. Multiple competitions.</span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {SPORTS.map((sport) => (
                  <article key={sport.name} className="card-surface group relative overflow-hidden p-5 sm:p-6">
                    <span className="absolute right-4 top-3 text-4xl font-black tracking-tighter text-foreground/[0.06]">
                      {sport.code}
                    </span>
                    <CircleDot className="size-5 text-primary" aria-hidden />
                    <h3 className="mt-4 text-xl font-extrabold">{sport.name}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">{sport.format}</p>
                    <p className="mt-4 text-xs leading-5 text-muted-foreground">
                      Original fictional teams, leagues and player rosters created for Fantasy Arena.
                    </p>
                  </article>
                ))}
              </div>
            </section>

            <section className="grid gap-3 md:grid-cols-2">
              <article className="card-surface p-5 sm:p-6">
                <div className="flex size-10 items-center justify-center border border-primary/30 bg-primary/10 text-primary">
                  <Users className="size-5" aria-hidden />
                </div>
                <h3 className="mt-4 text-lg font-extrabold">Your Mini Leagues. Your Arena.</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  Bring Fantasy Arena into the Puntr Mini Leagues you already use. Compete in
                  Arena-only or multi-format league experiences without splitting your community.
                </p>
              </article>
              <article className="card-surface p-5 sm:p-6">
                <div className="flex size-10 items-center justify-center border border-primary/30 bg-primary/10 text-primary">
                  <Swords className="size-5" aria-hidden />
                </div>
                <h3 className="mt-4 text-lg font-extrabold">Squads, duels and season tables.</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  Shape your squad, take on head-to-head challenges and follow your progress
                  through matchdays, seasons and community rankings.
                </p>
              </article>
              <article className="card-surface p-5 sm:p-6">
                <div className="flex size-10 items-center justify-center border border-primary/30 bg-primary/10 text-primary">
                  <Trophy className="size-5" aria-hidden />
                </div>
                <h3 className="mt-4 text-lg font-extrabold">A separate Arena Points system.</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  Earn recognition through fantasy performance. Arena Points are distinct from
                  PuntPoints and have no cash value.
                </p>
              </article>
              <article className="card-surface p-5 sm:p-6">
                <div className="flex size-10 items-center justify-center border border-primary/30 bg-primary/10 text-primary">
                  <ShieldCheck className="size-5" aria-hidden />
                </div>
                <h3 className="mt-4 text-lg font-extrabold">Built as its own competition engine.</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  Dedicated fantasy scoring, transparent rules and auditable results—separate
                  from Puntr’s betting prediction systems.
                </p>
              </article>
            </section>

            <section className="relative overflow-hidden border border-border bg-muted/30 p-5 sm:p-7">
              <div className="flex flex-wrap items-center gap-2 text-primary">
                <Sparkles className="size-4" aria-hidden />
                <span className="text-xs font-extrabold uppercase tracking-[0.18em]">
                  Basketball expansion
                </span>
              </div>
              <h2 className="mt-3 text-xl font-black sm:text-2xl">Bring your Yahoo Fantasy league into the conversation.</h2>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
                We’re planning an optional Yahoo Sports Fantasy integration for basketball, with
                Yahoo sign-in through OAuth and member-authorised league access. You’ll be able to
                keep your fictional Arena basketball experience while exploring connected Yahoo
                league data where the API and account permissions allow.
              </p>
              <p className="mt-3 text-xs text-muted-foreground">
                Yahoo connection is planned and is not available yet. No Yahoo credentials are requested on this page.
              </p>
            </section>

            <section className="border border-primary/25 bg-card p-5 sm:p-7">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-primary">Get in early</p>
                  <h2 className="mt-1 text-2xl font-black">Be part of the first Arena season.</h2>
                  <p className="mt-2 max-w-xl text-sm text-muted-foreground">
                    Request access now. We’ll use your Puntr account to associate your request and share launch updates.
                  </p>
                </div>
                <NotifyMeButton
                  feature="fantasy_arena"
                  ctaLabel="Join the early access list"
                  doneLabel="You're on the list"
                />
              </div>
            </section>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5 text-xs text-muted-foreground">
              <span>Fantasy Arena 3.0 is in development. Features and competition rules may change before beta.</span>
              <Link to="/support" className="font-semibold text-foreground underline-offset-4 hover:underline">
                Questions? Contact support
              </Link>
            </div>
            <RgNotice variant="compact" />
          </div>
        </AppShell>
      )}
    </RequireMember>
  );
}
