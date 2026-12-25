import { createFileRoute } from "@tanstack/react-router";
import { AppShell, PageHeading } from "@/components/layout/app-shell";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useEffect, useState } from "react";
import { readConsent, writeConsent } from "@/lib/consent";
import { supabase } from "@/integrations/supabase/client";
import { setPfieLearningConsent } from "@/lib/pfie-learning.functions";
import { toast } from "sonner";

import { CookiesAf } from "@/content/legal/af/cookies";
import { useLocale } from "@/lib/i18n/provider";

export const Route = createFileRoute("/cookies")({
  head: () => ({
    links: [{ rel: "canonical", href: "https://puntr.co.za/cookies" }],
    meta: [
      { title: "Cookie Preferences | Puntr" },
      {
        name: "description",
        content:
          "Manage your cookie preferences on Puntr. Learn about the cookies we use and how to control them.",
      },
      { property: "og:title", content: "Cookie Preferences | Puntr" },
      {
        property: "og:description",
        content: "Manage how Puntr uses cookies to improve your experience.",
      },
    ],
  }),
  component: Cookies,
});

function Cookies() {
  const { locale } = useLocale();
  const [analytics, setAnalytics] = useState(false);
  const [affiliate, setAffiliate] = useState(false);
  const [pfieLearning, setPfieLearning] = useState(false);

  useEffect(() => {
    const c = readConsent();
    if (c) {
      setAnalytics(c.analytics);
      setAffiliate(c.affiliate_tracking);
      setPfieLearning(c.pfie_learning);
    }
  }, []);

  const save = async (a: boolean, f: boolean, p: boolean) => {
    setAnalytics(a);
    setAffiliate(f);
    setPfieLearning(p);
    const { data: session } = await supabase.auth.getSession();
    if (session.session) {
      try {
        await setPfieLearningConsent({ data: { granted: p } });
      } catch {
        toast.error(
          locale === "af"
            ? "Kon nie PFIE-leertoestemming stoor nie"
            : "Could not save the PFIE learning choice",
        );
        return;
      }
    }
    writeConsent({ analytics: a, affiliate_tracking: f, pfie_learning: p });
    toast.success(locale === "af" ? "Privaatheidskeuses gestoor" : "Privacy choices saved");
  };

  if (locale === "af") {
    return (
      <CookiesAf
        analytics={analytics}
        affiliate={affiliate}
        pfieLearning={pfieLearning}
        setAnalytics={setAnalytics}
        setAffiliate={setAffiliate}
        setPfieLearning={setPfieLearning}
        save={save}
      />
    );
  }

  return (
    <AppShell>
      <PageHeading
        art="shield"
        title="Privacy choices"
        subtitle="Cookies and tracking on Puntr. Everything optional is off unless you turn it on."
      />
      <div className="mx-auto max-w-3xl space-y-6 px-4 py-8">
        <p className="text-sm leading-relaxed text-muted-foreground">
          Puntr South Africa is operated by Gravitas Industries (Pty) Ltd (CK No.: 2024/596436/07),
          a company registered in South Africa.
        </p>
        <section>
          <h2 className="font-display text-lg font-bold">Essential (always on)</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Puntr cannot work without these. They are set only to run features you use, not to track
            you.
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
            <li>
              Your sign-in session, kept in your browser&apos;s storage while you are signed in (and
              cleared when you sign out).
            </li>
            <li>
              Cookie <code>puntr_consent</code> (180 days): remembers your choices on this page.
            </li>
            <li>
              Cookie <code>puntr_lang</code> (1 year): remembers the language you pick.
            </li>
            <li>
              Cookie <code>puntr_lang_preview</code> (30 days): set only when a Puntr admin previews
              a language that is still being reviewed, so the preview survives a page reload.
            </li>
            <li>
              Browser storage <code>puntr:ref</code>: the invite code from a link you opened, kept
              until you finish signing up.
            </li>
            <li>
              Browser storage <code>puntr:pending-league</code>: the Mini-League invite code from a
              link you opened before signing up, so you are added to that league when sign-up
              finishes. Cleared once you join, or after 24 hours.
            </li>
            <li>
              Browser storage <code>puntr:pending-picks</code>: the match results you tapped before
              signing up (the match and your choice), so you can lock them once you have an account.
              Nothing is sent until you lock them. Cleared when you do, at kick-off, or after 24
              hours.
            </li>
            <li>
              Browser storage <code>puntr:betslip</code>: the picks on the slip you are putting
              together in the Betslip Builder (the match and your choice), so it is still there when
              you come back. Nothing is sent until you analyse, save or lock the slip. Each pick is
              cleared at kick-off, and all of them when you clear or lock the slip.
            </li>
            <li>
              Browser storage <code>puntr:ambassador</code>: if you open a Puntr ambassador&apos;s
              link, the code and a reference for that visit, for up to 30 days or until you create
              an account.
            </li>
            <li>
              Browser storage <code>puntr:ambassador-visitor</code> (only if you accept Analytics):
              a random browser ID so repeat visits through ambassador links are counted once.
            </li>
            <li>
              Browser storage <code>puntr:touch</code> (session storage, this tab only): the public
              campaign tags, Puntr short-link code, league invite or referral code, landing page and
              time of the first and last campaign link you followed. It holds no personal
              information and is not sent anywhere until you create an account, when our server
              records it with your new account (see Privacy, "Campaign attribution for new
              accounts"). It is removed when you close the tab [attorney review].
            </li>
            <li>
              Browser storage <code>puntr:security-prompt</code>: remembers that you dismissed the
              account security reminder (3 days).
            </li>
            <li>
              Browser storage <code>puntr:context:v1</code>: remembers on this device how many times
              you have visited, the last few Puntr pages and match you opened, and tips you hid, so
              the Matchday Hub and the homepage can show the next step that fits you. It never
              leaves your browser.
            </li>
            <li>
              Browser storage <code>puntr:npi</code>: how many times the NO PUNT INTENDED
              waiting-list pop-up has shown, when, whether you joined, and a count of your signed-in
              visits (it opens only for returning members).
            </li>
            <li>
              Browser storage <code>puntr:promo</code>: which pop-up offers you have seen or
              completed, and when, so they are not repeated. Session storage{" "}
              <code>puntr:welcome</code> shows the welcome message once after sign-up.
            </li>
            <li>
              Browser storage <code>puntr:has-account</code>: remembers that someone has signed in
              on this device, so the sign-in form opens first.
            </li>
            <li>
              Browser storage <code>puntr:punt-ai:history:…</code> and{" "}
              <code>puntr:punt-ai:notch-dismissed</code> and{" "}
              <code>puntr:punt-ai:notch-position</code>: your PUNT AI chat history on this device
              (up to 60 messages, until you delete it), whether you collapsed the PUNT AI tab and
              where you dragged it.
            </li>
            <li>
              Browser storage <code>puntr:search:recent</code>: your last six searches on this
              device, shown when you open search. Clear them from the search window.
            </li>
            <li>
              Browser session storage <code>puntr:claim:…</code>: stops the same one-off
              Founding-spot check from running twice in a visit.
            </li>
            <li>
              Browser session storage <code>puntr:affiliate-age-confirmed</code>: remembers for this
              visit that you confirmed you are 18+, so sponsored partner offers can be shown.
            </li>
            <li>
              Browser session storage <code>puntr:ads:overlay</code>: counts pages viewed in this
              visit so a full-screen advertisement appears rarely (at most three times a visit, at
              least three minutes apart) and never on sign-up, payment, help or legal pages. It is
              cleared when you close the tab. Puntr Pro members see no advertisements.
            </li>
            <li>
              Browser storage <code>puntr-theme</code>: remembers whether you chose the light or
              dark look.
            </li>
            <li>
              Browser session storage <code>puntr-preloaded</code> and <code>puntr-splash</code>:
              stop the opening animation from playing twice in a visit.
            </li>
            <li>
              Browser storage <code>puntr:first-visit</code> and <code>puntr:last-auth-prompt</code>
              : when you first visited and when we last invited you to sign up, so the invitation is
              not repeated too often.
            </li>
            <li>
              Browser storage <code>puntr:popup:…</code>, <code>puntr:npi-promo:dismissed</code>,{" "}
              <code>puntr:home:voucher-banner-dismissed:v1</code>,{" "}
              <code>puntr:kickoff:hidden:v2</code> and <code>puntr:punt-ai:walkthrough</code>: which
              pop-ups, banners, checklists and guides you have seen or closed, and when.
            </li>
            <li>
              Browser storage <code>puntr:push-prompt-dismissed-until</code> (14 days),{" "}
              <code>puntr-pwa-install-dismissed</code> and <code>puntr-pwa-install-hidden</code>,
              and session storage <code>puntr:pwa:…</code>: whether you closed the invitations to
              switch on notifications or install the app, and the pages and time in this visit that
              decide when the install invitation shows. This stays in your browser.
            </li>
            <li>
              Browser storage for the shortcuts on your Discover page: their order and the ones you
              hid.
            </li>
            <li>
              Browser session storage <code>puntr:topup:return</code> and{" "}
              <code>puntr:topup:question</code>: the page you were on, and a PUNT AI question that
              was waiting, while you buy credits. Removed when used or when you close the tab.
            </li>
            <li>
              Browser session storage <code>puntr:asset-retry</code>: counts how often this tab
              reloaded to repair a file that did not load, so it never keeps reloading.
            </li>
            <li>
              Browser session storage <code>puntr:utm</code>: the public campaign tags from the link
              you followed. They are sent only if you accept Analytics.
            </li>
            <li>
              Browser session storage <code>puntr:analytics:…</code> (only if you accept Analytics):
              a random ID for this visit and what has already been counted.
            </li>
          </ul>
        </section>
        <Separator />
        <section>
          <h2 className="font-display text-lg font-bold">Video (only when you press play)</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            The home page &quot;Watch the video&quot; button opens a YouTube Short. Nothing from
            YouTube loads until you press it. It then loads Google&apos;s YouTube player from the
            privacy-enhanced domain youtube-nocookie.com, and Google may store information on your
            device and receive your IP address, as set out in Google&apos;s own privacy policy.
            Choose &quot;Watch on YouTube&quot; or skip the video if you would rather not.
          </p>
        </section>
        <Separator />
        <section className="flex items-start justify-between gap-4">
          <div>
            <Label htmlFor="analytics" className="font-display text-lg font-bold">
              Analytics
            </Label>
            <p className="mt-1 text-sm text-muted-foreground">
              Counts page views and button use so we can improve Puntr. Not used for advertising.
            </p>
          </div>
          <Switch id="analytics" checked={analytics} onCheckedChange={setAnalytics} />
        </section>
        <section className="flex items-start justify-between gap-4">
          <div>
            <Label htmlFor="affiliate" className="font-display text-lg font-bold">
              Affiliate tracking
            </Label>
            <p className="mt-1 text-sm text-muted-foreground">
              Counts which labelled ads, bookmaker directory cards and partner profiles are shown
              and clicked, using a key that changes every day, so partners can be given totals. No
              personal information is put in partner links.
            </p>
          </div>
          <Switch id="affiliate" checked={affiliate} onCheckedChange={setAffiliate} />
        </section>
        <section className="flex items-start justify-between gap-4">
          <div>
            <Label htmlFor="pfie-learning" className="font-display text-lg font-bold">
              PFIE learning (optional)
            </Label>
            <p className="mt-1 text-sm text-muted-foreground">
              Lets Puntr use pseudonymous feature engagement and published pick actions to improve
              PFIE sporting intelligence. Separate from analytics; off unless you opt in. You can
              withdraw in Account privacy.
            </p>
          </div>
          <Switch id="pfie-learning" checked={pfieLearning} onCheckedChange={setPfieLearning} />
        </section>
        <div className="flex flex-wrap gap-3">
          <Button variant="outline" onClick={() => void save(false, false, false)}>
            Reject all
          </Button>
          <Button variant="outline" onClick={() => void save(true, true, true)}>
            Accept all
          </Button>
          <Button onClick={() => void save(analytics, affiliate, pfieLearning)}>
            Save choices
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          You must be 18+ to use Puntr. Gambling helpline: 0800 006 008.
        </p>
      </div>
    </AppShell>
  );
}
