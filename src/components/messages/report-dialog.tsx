import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import {
  DM_REPORT_REASONS,
  dmErrorCode,
  reportMessage,
  type DmReportReason,
} from "@/lib/direct-messages";

/** Report one message. A copy of the text is kept for the team; the sender is not told who reported. */
export function ReportDialog({
  messageId,
  onClose,
}: {
  messageId: string | null;
  onClose: () => void;
}) {
  const { t } = useTranslation("messages");
  const [reason, setReason] = useState<DmReportReason>("abuse");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!messageId) return;
    setBusy(true);
    try {
      await reportMessage(messageId, reason, note);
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
    <Dialog open={messageId !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="rounded-2xl">
        <DialogHeader>
          <DialogTitle>{t("report.title")}</DialogTitle>
          <DialogDescription>{t("report.lead")}</DialogDescription>
        </DialogHeader>
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">{t("report.reason")}</legend>
          <RadioGroup
            value={reason}
            onValueChange={(v) => setReason(v as DmReportReason)}
            className="gap-3"
          >
            {DM_REPORT_REASONS.map((r) => (
              <div key={r} className="flex min-h-11 items-center gap-3">
                <RadioGroupItem id={`dm-report-${r}`} value={r} />
                <Label htmlFor={`dm-report-${r}`} className="text-sm font-normal">
                  {t(`report.reasons.${r}`)}
                </Label>
              </div>
            ))}
          </RadioGroup>
        </fieldset>
        <div>
          <Label htmlFor="dm-report-note" className="text-sm">
            {t("report.note")}
          </Label>
          <Textarea
            id="dm-report-note"
            value={note}
            maxLength={300}
            onChange={(e) => setNote(e.target.value)}
            className="mt-1 rounded-xl"
          />
        </div>
        <DialogFooter>
          <Button variant="outline" className="min-h-11 rounded-full" onClick={onClose}>
            {t("thread.cancel")}
          </Button>
          <Button className="min-h-11 rounded-full" disabled={busy} onClick={() => void submit()}>
            {t("report.submit")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
