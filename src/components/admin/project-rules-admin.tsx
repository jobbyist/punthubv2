import { useMemo, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAsync } from "@/hooks/use-async";
import {
  adminDeleteProjectRule,
  adminListProjectRules,
  adminSaveProjectRule,
} from "@/lib/project-rules.functions";
import {
  CATEGORY_LABELS,
  PROJECT_RULE_CATEGORIES,
  PROJECT_RULE_SEVERITIES,
  type ProjectRule,
  type ProjectRuleInput,
} from "@/lib/project-rules";

const EMPTY: ProjectRuleInput = {
  title: "",
  body: "",
  category: "process",
  severity: "guardrail",
  active: true,
};

const selectClass =
  "h-10 w-full rounded-lg border border-input bg-background px-3 text-base sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** Admin > Project Rules: the owner's strict rules. Sessions read the active ones before any task. */
export function ProjectRulesTab() {
  const [tick, setTick] = useState(0);
  const { data, loading, failed } = useAsync(() => adminListProjectRules(), [tick]);
  const [editing, setEditing] = useState<{ id?: string; rule: ProjectRuleInput } | null>(null);
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState<"active" | "proposed" | "all">("active");

  const shown = useMemo(() => {
    const rules = data ?? [];
    return rules.filter((r) =>
      filter === "all" ? true : filter === "active" ? r.active : !r.active,
    );
  }, [data, filter]);
  const grouped = useMemo(() => {
    const map = new Map<string, ProjectRule[]>();
    for (const r of shown) map.set(r.category, [...(map.get(r.category) ?? []), r]);
    return PROJECT_RULE_CATEGORIES.filter((c) => map.has(c)).map((c) => ({
      category: c,
      rules: map.get(c)!,
    }));
  }, [shown]);

  async function save(id: string | undefined, rule: ProjectRuleInput) {
    setBusy(true);
    try {
      const result = await adminSaveProjectRule({ data: id ? { id, rule } : { rule } });
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      toast.success(id ? "Rule updated" : "Rule added");
      setEditing(null);
      setTick((n) => n + 1);
    } finally {
      setBusy(false);
    }
  }

  async function remove(rule: ProjectRule) {
    if (!window.confirm(`Delete "${rule.title}"? Switch it off instead if you may want it back.`))
      return;
    setBusy(true);
    try {
      const result = await adminDeleteProjectRule({ data: { id: rule.id } });
      if (!result.ok) toast.error(result.message);
      else {
        toast.success("Rule deleted");
        setTick((n) => n + 1);
      }
    } finally {
      setBusy(false);
    }
  }

  if (loading && !data)
    return <p className="text-sm text-muted-foreground">Loading project rules…</p>;
  if (failed || !data)
    return (
      <p className="text-sm text-destructive">Project rules could not be loaded. Admins only.</p>
    );

  const activeCount = data.filter((r) => r.active).length;

  return (
    <div className="space-y-6">
      <div className="card-surface rounded-2xl p-5">
        <h2 className="font-display text-xl font-extrabold">Project Rules</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          The primary guardrail for every implementation task. Every session reads the active rules
          before it plans or builds, and stops to ask you if a request conflicts with one.{" "}
          {activeCount} active, {data.length - activeCount} proposed.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {(["active", "proposed", "all"] as const).map((f) => (
            <Button
              key={f}
              size="sm"
              variant={filter === f ? "default" : "outline"}
              className="rounded-xl"
              onClick={() => setFilter(f)}
            >
              {f === "active" ? "Active" : f === "proposed" ? "Proposed" : "All"}
            </Button>
          ))}
          <Button
            size="sm"
            className="ml-auto rounded-xl"
            onClick={() => setEditing({ rule: EMPTY })}
          >
            Add a rule
          </Button>
        </div>
      </div>

      {editing && (
        <form
          className="card-surface space-y-3 rounded-2xl p-5"
          onSubmit={(e) => {
            e.preventDefault();
            void save(editing.id, editing.rule);
          }}
        >
          <h3 className="font-display text-lg font-bold">
            {editing.id ? "Edit rule" : "New rule"}
          </h3>
          <Input
            value={editing.rule.title}
            maxLength={160}
            placeholder="Short title, e.g. Rounded corners everywhere"
            onChange={(e) =>
              setEditing({ ...editing, rule: { ...editing.rule, title: e.target.value } })
            }
          />
          <Textarea
            value={editing.rule.body}
            maxLength={4000}
            rows={5}
            placeholder="The rule, in plain words, with what to do and what never to do."
            onChange={(e) =>
              setEditing({ ...editing, rule: { ...editing.rule, body: e.target.value } })
            }
          />
          <div className="grid gap-3 sm:grid-cols-3">
            <select
              className={selectClass}
              value={editing.rule.category}
              onChange={(e) =>
                setEditing({
                  ...editing,
                  rule: {
                    ...editing.rule,
                    category: e.target.value as ProjectRuleInput["category"],
                  },
                })
              }
            >
              {PROJECT_RULE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>
            <select
              className={selectClass}
              value={editing.rule.severity}
              onChange={(e) =>
                setEditing({
                  ...editing,
                  rule: {
                    ...editing.rule,
                    severity: e.target.value as ProjectRuleInput["severity"],
                  },
                })
              }
            >
              {PROJECT_RULE_SEVERITIES.map((s) => (
                <option key={s} value={s}>
                  {s === "guardrail"
                    ? "Guardrail (stop and ask)"
                    : s === "standard"
                      ? "Standard"
                      : "Reminder"}
                </option>
              ))}
            </select>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="size-4 rounded"
                checked={editing.rule.active}
                onChange={(e) =>
                  setEditing({ ...editing, rule: { ...editing.rule, active: e.target.checked } })
                }
              />
              Active (binds every session)
            </label>
          </div>
          <div className="flex gap-2">
            <Button type="submit" disabled={busy} className="rounded-xl">
              Save rule
            </Button>
            <Button
              type="button"
              variant="outline"
              className="rounded-xl"
              onClick={() => setEditing(null)}
            >
              Cancel
            </Button>
          </div>
        </form>
      )}

      {grouped.length === 0 && (
        <p className="text-sm text-muted-foreground">No rules in this view.</p>
      )}
      {grouped.map((group) => (
        <section key={group.category} className="space-y-2">
          <h3 className="font-display text-base font-bold">{CATEGORY_LABELS[group.category]}</h3>
          <ul className="space-y-2">
            {group.rules.map((rule) => (
              <li key={rule.id} className="card-surface rounded-xl p-4">
                <div className="flex flex-wrap items-start gap-2">
                  <p className="min-w-0 flex-1 font-semibold">{rule.title}</p>
                  <span className="rounded-full border px-2 py-0.5 text-xs">{rule.severity}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs ${
                      rule.active ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {rule.active ? "Active" : "Proposed"}
                  </span>
                </div>
                <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">
                  {rule.body}
                </p>
                <p className="mt-2 text-xs text-muted-foreground">
                  {rule.source === "owner"
                    ? "Owner rule"
                    : rule.source === "repo"
                      ? "From CLAUDE.md"
                      : "Recommended"}
                  {rule.decidedOn ? ` · ${rule.decidedOn}` : ""}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="rounded-xl"
                    onClick={() =>
                      setEditing({
                        id: rule.id,
                        rule: {
                          title: rule.title,
                          body: rule.body,
                          category: rule.category,
                          severity: rule.severity,
                          active: rule.active,
                        },
                      })
                    }
                  >
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="rounded-xl"
                    disabled={busy}
                    onClick={() =>
                      void save(rule.id, {
                        title: rule.title,
                        body: rule.body,
                        category: rule.category,
                        severity: rule.severity,
                        active: !rule.active,
                      })
                    }
                  >
                    {rule.active ? "Switch off" : "Switch on"}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="rounded-xl text-destructive"
                    disabled={busy}
                    onClick={() => void remove(rule)}
                  >
                    Delete
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
