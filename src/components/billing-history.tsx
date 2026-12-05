import { Download } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useAsync } from "@/hooks/use-async";
import { formatDate, money } from "@/lib/format";
import { getBillingHistory, getReceiptPdf } from "@/lib/receipts/receipts.functions";

/** The member's purchases, each with its PDF receipt. */
export function BillingHistory({ className = "" }: { className?: string }) {
  const { t } = useTranslation("wallet");
  const history = useAsync(() => getBillingHistory(), []);
  const [busy, setBusy] = useState<string | null>(null);

  async function download(id: string) {
    setBusy(id);
    try {
      const r = await getReceiptPdf({ data: { id } });
      if (!r.ok) throw new Error("not_found");
      const bytes = Uint8Array.from(atob(r.base64), (c) => c.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = r.filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (err) {
      console.error("receipt download failed", err);
      toast.error(t("billing.downloadError"));
    } finally {
      setBusy(null);
    }
  }

  return (
    <section id="billing" className={`card-surface p-5 ${className}`}>
      <h2 className="font-display text-lg font-bold">{t("billing.title")}</h2>
      <p className="mt-1 text-xs text-muted-foreground">{t("billing.note")}</p>
      {history.loading ? (
        <div className="mt-3 h-16 animate-pulse bg-muted" aria-hidden />
      ) : history.failed ? (
        <p className="mt-2 text-sm text-destructive">{t("billing.error")}</p>
      ) : (history.data ?? []).length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">{t("billing.empty")}</p>
      ) : (
        <ul className="mt-3 divide-y divide-border text-sm">
          {(history.data ?? []).map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-3 py-2">
              <span className="min-w-0">
                <span className="block font-medium">{r.item}</span>
                <span className="text-xs text-muted-foreground tnum">
                  {r.receiptNo} · {formatDate(r.paidAt)} · {money(r.amountCents / 100)}
                </span>
              </span>
              <Button
                size="sm"
                variant="outline"
                disabled={busy !== null}
                onClick={() => void download(r.id)}
                aria-label={t("billing.downloadLabel", { number: r.receiptNo })}
              >
                <Download className="size-4" aria-hidden /> {t("billing.download")}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
