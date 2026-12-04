import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useAsync } from "@/hooks/use-async";
import { PUNT_AI_GUIDANCE_MAX } from "@/lib/punt-ai.logic";
import {
  adminAddPuntAiTask,
  adminPuntAiImprovements,
  adminSavePuntAiGuidance,
  adminSetPuntAiTaskStatus,
} from "@/lib/punt-ai-member.functions";

const STATUSES = ["planned", "in_progress", "blocked", "completed", "cancelled"] as const;
const PRIORITIES = ["low", "medium", "high", "critical"] as const;
const FIELD = "w-full border border-border bg-background p-2 text-base sm:text-sm";
const HEADING = "mb-2 text-sm font-extrabold uppercase tracking-wide";

export function PuntAiImprovements() {
  const { t } = useTranslation("punt-ai");
  const [version, setVersion] = useState(0);
  const { data } = useAsync(() => adminPuntAiImprovements(), [version]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<(typeof PRIORITIES)[number]>("medium");
  const [guidance, setGuidance] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (!data) return <p className="text-sm text-muted-foreground">{t("admin.loading")}</p>;

  const run = async (action: () => Promise<{ ok: boolean }>, done?: () => void) => {
    setSaving(true);
    const result = await action().catch(() => ({ ok: false }));
    setSaving(false);
    if (!result.ok) {
      toast.error(t("admin.saveFailed"));
      return;
    }
    toast.success(t("improve.saved"));
    done?.();
    setVersion((v) => v + 1);
  };

  return (
    <div className="space-y-6">
      <section>
        <h3 className={HEADING}>{t("improve.tasks")}</h3>
        <p className="mb-3 text-xs text-muted-foreground">{t("improve.tasksHelp")}</p>
        <form
          className="space-y-2 border-2 border-ink p-3"
          onSubmit={(event) => {
            event.preventDefault();
            void run(
              () => adminAddPuntAiTask({ data: { title, description, priority } }),
              () => {
                setTitle("");
                setDescription("");
              },
            );
          }}
        >
          <input
            id="punt-ai-task-title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            minLength={3}
            maxLength={180}
            required
            placeholder={t("improve.title")}
            aria-label={t("improve.title")}
            className={FIELD}
          />
          <textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            maxLength={5000}
            rows={3}
            placeholder={t("improve.description")}
            aria-label={t("improve.description")}
            className={FIELD}
          />
          <div className="flex gap-2">
            <select
              value={priority}
              onChange={(event) => setPriority(event.target.value as typeof priority)}
              aria-label={t("improve.priority")}
              className="border border-border bg-background px-2 text-sm"
            >
              {PRIORITIES.map((value) => (
                <option key={value} value={value}>
                  {t(`improve.priorities.${value}`)}
                </option>
              ))}
            </select>
            <Button type="submit" disabled={saving}>
              {t("improve.add")}
            </Button>
          </div>
        </form>
        <ul className="mt-3 divide-y divide-border border border-border text-sm">
          {data.tasks.length === 0 && (
            <li className="p-3 text-muted-foreground">{t("improve.none")}</li>
          )}
          {data.tasks.map((task) => (
            <li key={task.id} className="flex flex-wrap items-start justify-between gap-2 p-3">
              <div className="min-w-0 flex-1 basis-56">
                <p className="font-semibold">{task.title}</p>
                {task.description && (
                  <p className="mt-1 text-xs text-muted-foreground">{task.description}</p>
                )}
                <p className="mt-1 text-[11px] font-bold uppercase text-muted-foreground">
                  {t(`improve.priorities.${task.priority}`, task.priority)}
                </p>
              </div>
              <select
                value={task.status}
                disabled={saving}
                aria-label={t("improve.status")}
                onChange={(event) =>
                  void run(() =>
                    adminSetPuntAiTaskStatus({
                      data: {
                        id: task.id,
                        status: event.target.value as (typeof STATUSES)[number],
                      },
                    }),
                  )
                }
                className="border border-border bg-background p-1 text-xs"
              >
                {STATUSES.map((value) => (
                  <option key={value} value={value}>
                    {t(`improve.statuses.${value}`)}
                  </option>
                ))}
              </select>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h3 className={HEADING}>{t("improve.guidance")}</h3>
        <p className="mb-2 text-xs text-muted-foreground">{t("improve.guidanceHelp")}</p>
        <textarea
          value={guidance ?? data.guidance}
          onChange={(event) => setGuidance(event.target.value)}
          maxLength={PUNT_AI_GUIDANCE_MAX}
          rows={5}
          aria-label={t("improve.guidance")}
          className={FIELD}
        />
        <Button
          className="mt-2"
          disabled={saving || guidance === null}
          onClick={() =>
            void run(
              () => adminSavePuntAiGuidance({ data: { guidance: guidance ?? "" } }),
              () => setGuidance(null),
            )
          }
        >
          {t("improve.saveGuidance")}
        </Button>
      </section>

      <section>
        <h3 className={HEADING}>{t("improve.down")}</h3>
        <ul className="divide-y divide-border border border-border text-sm">
          {data.markedDown.length === 0 && (
            <li className="p-3 text-muted-foreground">{t("improve.noDown")}</li>
          )}
          {data.markedDown.map((row) => {
            const reason = row.reason ? t(`rate.reason.${row.reason}`) : t("improve.noReason");
            return (
              <li key={row.id} className="space-y-1 p-3">
                <p className="break-words font-semibold">{row.question || t("improve.deleted")}</p>
                <p className="text-[11px] font-bold uppercase text-primary">{reason}</p>
                {row.comment && <p className="break-words">{row.comment}</p>}
                {row.answer && (
                  <details className="text-xs text-muted-foreground">
                    <summary className="cursor-pointer">{t("improve.answer")}</summary>
                    <p className="mt-1 whitespace-pre-wrap break-words">{row.answer}</p>
                  </details>
                )}
                <button
                  type="button"
                  className="text-xs font-bold underline"
                  onClick={() => {
                    // Member text stays out of the task: tasks outlive the 12-month chat retention.
                    setTitle(t("improve.fromDown", { reason }));
                    document.getElementById("punt-ai-task-title")?.focus();
                  }}
                >
                  {t("improve.makeTask")}
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
