import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useAsync } from "@/hooks/use-async";
import { openPuntAi } from "@/lib/punt-ai-events";
import { fillQuestion, needsTeams } from "@/lib/punt-ai-quality";
import {
  adminQualityChecks,
  adminSaveQualityCheck,
  type QualityCheck,
  type QualityStatus,
} from "@/lib/punt-ai-quality.functions";

const FIELD = "w-full border border-border bg-background p-2 text-base sm:text-sm";

export function PuntAiQuality() {
  const { t } = useTranslation("punt-ai");
  const [version, setVersion] = useState(0);
  const { data } = useAsync(() => adminQualityChecks(), [version]);
  const [home, setHome] = useState("");
  const [away, setAway] = useState("");

  if (!data) return <p className="text-sm text-muted-foreground">{t("admin.loading")}</p>;
  const first = data[0];
  if (!first) return null;
  const done = data.filter((c) => c.status !== "todo").length;
  const failed = data.filter((c) => c.status === "failed").length;

  return (
    <section>
      <h3 className="mb-2 text-sm font-extrabold uppercase tracking-wide">
        {t("checklist.title", { release: first.release })}
      </h3>
      <p className="mb-3 text-xs text-muted-foreground">{t("checklist.help")}</p>
      <p className="tnum mb-3 text-sm font-bold">
        {t("checklist.progress", { done, total: data.length, failed })}
      </p>
      <div className="mb-3 grid gap-2 sm:grid-cols-2">
        {(
          [
            ["home", home, setHome],
            ["away", away, setAway],
          ] as const
        ).map(([key, value, set]) => (
          <input
            key={key}
            value={value}
            onChange={(event) => set(event.target.value)}
            aria-label={t(`checklist.${key}`)}
            placeholder={t(`checklist.${key}`)}
            className={FIELD}
          />
        ))}
      </div>
      <ol className="divide-y divide-border border border-border">
        {data.map((check) => (
          <Row
            key={check.id}
            check={check}
            question={fillQuestion(check.question, home, away)}
            ready={!needsTeams(check.question) || Boolean(home.trim() && away.trim())}
            onSaved={() => setVersion((v) => v + 1)}
          />
        ))}
      </ol>
    </section>
  );
}

function Row({
  check,
  question,
  ready,
  onSaved,
}: {
  check: QualityCheck;
  question: string;
  ready: boolean;
  onSaved: () => void;
}) {
  const { t } = useTranslation("punt-ai");
  const [notes, setNotes] = useState(check.notes);
  const [saving, setSaving] = useState(false);
  const save = async (status: QualityStatus) => {
    setSaving(true);
    const result = await adminSaveQualityCheck({ data: { id: check.id, status, notes } }).catch(
      () => ({ ok: false }),
    );
    setSaving(false);
    if (!result.ok) toast.error(t("admin.saveFailed"));
    else onSaved();
  };
  return (
    <li className="space-y-2 p-3 text-sm">
      <div className="flex gap-3">
        <input
          type="checkbox"
          checked={check.status === "passed"}
          disabled={saving}
          onChange={(event) => void save(event.target.checked ? "passed" : "todo")}
          aria-label={t("checklist.passed")}
          className="mt-0.5 size-5 shrink-0 accent-primary"
        />
        <p className="min-w-0 flex-1">
          <span className="block text-xs text-muted-foreground">
            {check.position}. {check.category}
            {check.status === "failed" && (
              <strong className="ml-2 text-destructive">{t("checklist.failed")}</strong>
            )}
          </span>
          {question}
        </p>
      </div>
      <input
        value={notes}
        onChange={(event) => setNotes(event.target.value)}
        onBlur={() => notes !== check.notes && void save(check.status)}
        aria-label={t("checklist.notes")}
        placeholder={t("checklist.notes")}
        maxLength={1000}
        className={FIELD}
      />
      <div className="flex flex-wrap gap-2">
        <Button size="sm" disabled={!ready} onClick={() => openPuntAi(question, true)}>
          {t("checklist.ask")}
        </Button>
        <Button size="sm" variant="outline" disabled={saving} onClick={() => void save("failed")}>
          {t("checklist.fail")}
        </Button>
      </div>
      {check.answer ? (
        <details className="border border-border p-2 text-xs">
          <summary className="cursor-pointer font-bold">{t("checklist.answer")}</summary>
          <p className="mt-2 font-semibold">{check.asked}</p>
          <p className="mt-1 whitespace-pre-wrap break-words">{check.answer}</p>
        </details>
      ) : (
        check.status !== "todo" && (
          <p className="text-xs text-muted-foreground">{t("checklist.noAnswer")}</p>
        )
      )}
    </li>
  );
}
