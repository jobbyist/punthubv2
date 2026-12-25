import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { MessageSheet } from "@/components/messages/message-sheet";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import {
  DM_REPORT_REASONS,
  dmErrorCode,
  reportMessage,
  type DmMessage,
  type DmReportReason,
} from "@/lib/direct-messages";

/** Report one message. A copy of the text is kept for the team; the sender is not told who reported. */
export function ReportDialog({
  message,
  onClose,
}: {
  message: DmMessage | null;
  onClose: () => void;
}) {
  const { t } = useTranslation("messages");
  const [reason, setReason] = useState<DmReportReason>("abuse");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!message) return;
    setBusy(true);
    try {
      await reportMessage(message.id, reason, note);
      toast.success(t("report.sent"));
      setNote("");
      onClose();
    } catch (error) {
      toast.error(t(`error.${dmErrorCode(error instanceof Error ? error.message : undefined)}`));
    } finally {
      setBusy(false);
    }
  }

  return (
    <MessageSheet
      open={message !== null}
      onClose={onClose}
      title={t("report.title")}
      lead={t("report.lead")}
    >
      {message && (
        <blockquote className="line-clamp-3 break-words rounded-2xl bg-muted px-4 py-3 text-[15px] leading-snug">
          {message.body}
        </blockquote>
      )}
      <fieldset className="mt-4">
        <legend className="text-base font-bold">{t("report.reason")}</legend>
        <RadioGroup
          value={reason}
          onValueChange={(v) => setReason(v as DmReportReason)}
          className="mt-1 gap-0"
        >
          {DM_REPORT_REASONS.map((r) => (
            <div key={r} className="flex items-center gap-3">
              <RadioGroupItem id={`dm-report-${r}`} value={r} className="size-5" />
              <Label
                htmlFor={`dm-report-${r}`}
                className="flex min-h-11 flex-1 cursor-pointer items-center text-base font-normal"
              >
                {t(`report.reasons.${r}`)}
              </Label>
            </div>
          ))}
        </RadioGroup>
      </fieldset>
      <Label htmlFor="dm-report-note" className="mt-3 block text-base font-bold">
        {t("report.note")}
      </Label>
      <Textarea
        id="dm-report-note"
        value={note}
        maxLength={300}
        rows={2}
        onChange={(e) => setNote(e.target.value)}
        className="mt-2 rounded-2xl"
      />
      <Button
        className="mt-4 min-h-13 w-full rounded-2xl text-base font-bold"
        disabled={busy}
        onClick={() => void submit()}
      >
        {t("report.submit")}
      </Button>
    </MessageSheet>
  );
}
