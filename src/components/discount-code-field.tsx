import { useTranslation } from "react-i18next";

import { Input } from "@/components/ui/input";
import { PRO_MONTHLY_PRICE } from "@/lib/economics";
import { money } from "@/lib/format";

/** Optional ambassador code for the first Puntr Pro month. The server checks it and sets the price. */
export function DiscountCodeField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const { t } = useTranslation("wallet");
  return (
    <label className="mt-3 block text-xs font-semibold">
      {t("pro.codeLabel")}
      <Input
        className="mt-1"
        value={value}
        maxLength={40}
        autoCapitalize="characters"
        autoComplete="off"
        onChange={(e) => onChange(e.target.value)}
      />
      <span className="mt-1 block font-normal text-muted-foreground">
        {t("pro.codeHelp", {
          first: money(Math.round(PRO_MONTHLY_PRICE * 75) / 100),
          price: money(PRO_MONTHLY_PRICE),
        })}
      </span>
    </label>
  );
}
