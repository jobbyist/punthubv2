import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAsync } from "@/hooks/use-async";
import { supabase } from "@/integrations/supabase/client";
import type { ArenaCard } from "@/lib/arena-cards/data";
import { cardNumber } from "@/lib/arena-cards/pack";
import { arenaRpc } from "@/lib/fantasy-access";
import { formatDate, points } from "@/lib/format";

type State = "off" | "admins" | "on";
type AdminCard = ArenaCard & {
  active: boolean;
  ready: boolean;
  held: number;
  /** The folder of its pictures, and how many of the three files are in it. */
  art: string | null;
  files: number;
};
interface CardsAdmin {
  state: State;
  cards: AdminCard[];
  holders: {
    card: string;
    username: string;
    number: number;
    paid: number;
    given: boolean;
    at: string;
  }[];
}

const STATES: { key: State; name: string; ask: string }[] = [
  {
    key: "off",
    name: "Off",
    ask: "Turn cards off? Members keep their cards, but nobody sees them.",
  },
  { key: "admins", name: "Admins only", ask: "Show cards to admins only, for testing?" },
  { key: "on", name: "Everyone", ask: "Open cards to every member with Fantasy Arena access?" },
];
const ERRORS: Record<string, string> = {
  card_owned: "That member already has this card.",
  card_gone: "Every number of this card is taken.",
  card_not_held: "That member does not have this card.",
  card_not_found: "That card has no picture yet.",
  edition_too_small: "A higher number than that is already held.",
  member_not_found: "No member has that username.",
  ai_profile: "That is an AI profile. AI profiles do not take part.",
  reason_length: "Write a reason of 5 to 200 characters. The member sees it.",
};
const SPORT = { soccer: "Football", rugby: "Rugby", basketball: "Basketball" } as const;

/** Admin > Fantasy Arena: who sees cards, what each one costs and adds, and who holds which number. */
export function FantasyArenaCardsAdmin() {
  const [tick, setTick] = useState(0);
  const [busy, setBusy] = useState(false);
  const { data, failed } = useAsync(() => arenaRpc<CardsAdmin>("fantasy_admin_cards"), [tick]);

  async function run(fn: string, args: Record<string, unknown>, done: string) {
    setBusy(true);
    try {
      await arenaRpc(fn, args);
      toast.success(done);
      setTick((n) => n + 1);
      return true;
    } catch (e) {
      const message = (e as { message?: string } | null)?.message ?? "";
      toast.error(
        ERRORS[message] ??
          "That did not work. Check the numbers, confirm your two-factor sign-in and try again.",
      );
      return false;
    } finally {
      setBusy(false);
    }
  }

  if (failed)
    return (
      <p role="alert" className="card-surface p-5 text-sm text-destructive">
        Could not load the cards. Confirm your two-factor sign-in and refresh.
      </p>
    );
  if (!data) return <div className="puntr-shimmer h-48 rounded-xl" aria-hidden />;
  const ready = data.cards.filter((c) => c.ready);
  return (
    <section className="card-surface space-y-6 p-5" aria-labelledby="arena-cards-admin">
      <div>
        <h3 id="arena-cards-admin" className="text-xl font-bold">
          Trading cards
        </h3>
        <p className="mt-1 max-w-xl text-sm text-muted-foreground">
          Members unlock cards with Arena Points. {ready.length} of {data.cards.length} have their
          picture. A card without one is hidden.
        </p>
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Who sees cards">
        {STATES.map((s) => (
          <Button
            key={s.key}
            variant={data.state === s.key ? "default" : "outline"}
            aria-pressed={data.state === s.key}
            disabled={busy || data.state === s.key}
            onClick={() => {
              if (window.confirm(s.ask))
                void run("fantasy_admin_set_cards_state", { p_state: s.key }, `Cards: ${s.name}.`);
            }}
          >
            {s.name}
          </Button>
        ))}
      </div>
      <ul className="divide-y divide-border rounded-xl border border-border">
        {data.cards.map((c) => (
          <li key={c.slug} className="p-4">
            <CardForm key={`${c.slug}-${tick}`} card={c} busy={busy} run={run} />
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted-foreground">
        A new boost counts from the next round. The small card pictures show 5% and 500 made: ask
        for them to be redrawn if you change those.
      </p>
      <CardFiles cards={ready} onDone={() => setTick((n) => n + 1)} />
      <GiveCard cards={ready} busy={busy} run={run} />
      <div>
        <h4 className="text-base font-bold">Who holds which number</h4>
        {data.holders.length === 0 ? (
          <p className="mt-1 text-sm text-muted-foreground">Nobody holds a card yet.</p>
        ) : (
          <ul className="mt-2 max-h-80 divide-y divide-border overflow-y-auto text-sm">
            {data.holders.map((h) => (
              <li
                key={`${h.card}-${h.number}`}
                className="flex flex-wrap justify-between gap-2 py-2"
              >
                <span>
                  @{h.username}, {data.cards.find((c) => c.slug === h.card)?.name} number{" "}
                  {cardNumber(h.number)}
                </span>
                <span className="text-muted-foreground">
                  {h.given ? "Given" : `${points(h.paid)} points`}, {formatDate(h.at)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

type Run = (fn: string, args: Record<string, unknown>, done: string) => Promise<boolean>;

function CardForm({ card: c, busy, run }: { card: AdminCard; busy: boolean; run: Run }) {
  const [price, setPrice] = useState(String(c.price));
  const [boost, setBoost] = useState(String(Number((c.boost * 100).toFixed(1))));
  const [edition, setEdition] = useState(String(c.edition));
  const save = (active: boolean) =>
    run(
      "fantasy_admin_set_card",
      {
        p_card: c.slug,
        p_price: Number(price),
        p_boost: Number(boost) / 100,
        p_edition: Number(edition),
        p_active: active,
      },
      `${c.name} saved.`,
    );
  const fields = [
    { label: "Points", value: price, set: setPrice, min: 1, max: 100000, step: 1 },
    { label: "Boost, %", value: boost, set: setBoost, min: 0, max: 25, step: 0.5 },
    { label: "How many", value: edition, set: setEdition, min: 1, max: 10000, step: 1 },
  ];
  return (
    <form
      className="flex flex-wrap items-end gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        void save(c.active);
      }}
    >
      <div className="min-w-40 flex-1">
        <p className="text-sm font-semibold">
          {c.name} {!c.ready && <Badge variant="secondary">No picture yet</Badge>}
          {c.ready && !c.active && <Badge variant="secondary">Closed</Badge>}
        </p>
        <p className="text-xs text-muted-foreground">
          {SPORT[c.sport]}, {c.club}. {c.held} held
        </p>
      </div>
      {fields.map((f) => (
        <label key={f.label} className="w-24 text-xs text-muted-foreground">
          {f.label}
          <Input
            type="number"
            required
            min={f.min}
            max={f.max}
            step={f.step}
            value={f.value}
            onChange={(e) => f.set(e.target.value)}
          />
        </label>
      ))}
      <Button type="submit" variant="outline" disabled={busy}>
        Save
      </Button>
      <Button type="button" variant="ghost" disabled={busy} onClick={() => void save(!c.active)}>
        {c.active ? "Stop unlocking" : "Allow unlocking"}
      </Button>
    </form>
  );
}

const FILE = /^([a-z0-9-]+)\.(still|card|flat)\.bin$/;

/** The scrambled picture files, three for each card, into the private bucket. "radebe.card.bin" goes to its card's folder. */
function CardFiles({ cards, onDone }: { cards: AdminCard[]; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const stored = cards.reduce((sum, c) => sum + c.files, 0);
  async function upload(files: File[]) {
    setBusy(true);
    const failed: string[] = [];
    for (const file of files) {
      const [, slug, size] = FILE.exec(file.name) ?? [];
      const art = cards.find((c) => c.slug === slug)?.art;
      const { error } = art
        ? await supabase.storage.from("arena-cards").upload(`${art}/${size}.bin`, file, {
            upsert: true,
            contentType: "application/octet-stream",
          })
        : { error: true };
      if (error) failed.push(file.name);
    }
    setBusy(false);
    if (failed.length) toast.error(`Not stored: ${failed.join(", ")}`);
    else toast.success(`${files.length} files stored.`);
    onDone();
  }
  return (
    <label className="block rounded-xl border border-border p-4 text-sm">
      <span className="text-base font-bold">Card files</span>
      <span className="mb-3 mt-1 block text-xs text-muted-foreground">
        {stored} of {cards.length * 3} files stored. They are private and only open through links
        that last two minutes.
      </span>
      <Input
        type="file"
        multiple
        accept=".bin"
        disabled={busy}
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = "";
          if (files.length) void upload(files);
        }}
      />
    </label>
  );
}

function GiveCard({ cards, busy, run }: { cards: AdminCard[]; busy: boolean; run: Run }) {
  const [username, setUsername] = useState("");
  const [card, setCard] = useState(cards[0]?.slug ?? "");
  const [reason, setReason] = useState("");
  const send = async (on: boolean) => {
    const name = cards.find((c) => c.slug === card)?.name ?? card;
    if (
      !window.confirm(on ? `Give ${name} to ${username}?` : `Take ${name} back from ${username}?`)
    )
      return;
    const ok = await run(
      "fantasy_admin_set_card_holder",
      { p_username: username, p_card: card, p_on: on, p_reason: reason },
      on ? "Card given." : "Card taken back. Points paid for it are back in their balance.",
    );
    if (ok) setReason("");
  };
  return (
    <form
      className="space-y-3 rounded-xl border border-border p-4"
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        void send(true);
      }}
    >
      <h4 className="text-base font-bold">Give a card or take one back</h4>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-xs text-muted-foreground">
          Username
          <Input required value={username} onChange={(e) => setUsername(e.target.value)} />
        </label>
        <label className="text-xs text-muted-foreground">
          Card
          <select
            value={card}
            onChange={(e) => setCard(e.target.value)}
            className="mt-0.5 h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground"
          >
            {cards.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.name}, {SPORT[c.sport]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="block text-xs text-muted-foreground">
        Reason, which the member sees
        <Input
          required
          minLength={5}
          maxLength={200}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      </label>
      <div className="flex gap-2">
        <Button type="submit" disabled={busy}>
          Give
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={busy || !username || reason.trim().length < 5}
          onClick={() => void send(false)}
        >
          Take back
        </Button>
      </div>
    </form>
  );
}
