import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import { adminNpiWaitlist } from "@/lib/npi.functions";

export function NpiWaitlistCard() {
  const { t } = useTranslation("admin");
  const [list, setList] = useState<{ total: number; emails: string[] } | null>(null);

  useEffect(() => {
    void adminNpiWaitlist()
      .then(setList)
      .catch(() => undefined);
  }, []);

  if (!list) return null;
  return (
    <section className="card-surface mb-5 flex flex-wrap items-center justify-between gap-3 p-4">
      <p className="text-sm font-semibold">{t("npiWaitlist.title", { count: list.total })}</p>
      <Button
        size="sm"
        variant="outline"
        disabled={list.total === 0}
        onClick={() => void navigator.clipboard.writeText(list.emails.join("\n"))}
      >
        {t("npiWaitlist.copy")}
      </Button>
    </section>
  );
}
