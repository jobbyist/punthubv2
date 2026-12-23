import { useServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import {
  LIBRARY,
  LIBRARY_CATEGORIES,
  LIBRARY_UPDATED,
  type LibraryItem,
} from "@/lib/ambassadors/library";
import { ambassadorLibraryFile, ambassadorLibraryList } from "@/lib/ambassadors/library.functions";

/** Festive and campaign files come first: they are what ambassadors are promoting now. */
const MATERIAL_CATEGORIES = ["campaign", "materials"];
const CAPTION_GROUPS = [
  "festive",
  "captions",
  "whatsapp",
  "video",
  "community",
  "conversion",
] as const;

/** Writes the code into the dashed box of the 1080px referral campaign graphic. */
async function withCode(blob: Blob, code: string) {
  const image = await createImageBitmap(blob);
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return blob;
  ctx.drawImage(image, 0, 0);
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(80, 633, 652, 158);
  ctx.strokeStyle = "#16A34A";
  ctx.lineWidth = 4;
  ctx.strokeRect(82, 635, 648, 154);
  ctx.fillStyle = "#0D0D0D";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  let size = 72;
  do ctx.font = `800 ${size--}px Montserrat, sans-serif`;
  while (size > 24 && ctx.measureText(code).width > 600);
  ctx.fillText(code, 406, 714);
  return new Promise<Blob>((resolve) => canvas.toBlob((b) => resolve(b ?? blob), "image/png"));
}

type Material = {
  id: string;
  name: string;
  asset_type: string;
  usage_instructions: string | null;
  storage_path: string | null;
  external_url: string | null;
  file_size: number | null;
  created_at: string;
};

export function AmbassadorLibrary({
  section,
  preview,
  code,
  discount,
  link,
  festiveLink,
  privateLink,
}: {
  section: "toolkit" | "documentation";
  preview: string | undefined;
  code: string | null;
  discount: string | null;
  link: string;
  /** The ambassador's Festive League link, or empty when the campaign isn't running for them. */
  festiveLink: string;
  /** The invite link of the ambassador's own Mini-League, or empty until they start one. */
  privateLink: string;
}) {
  const { t } = useTranslation("ambassador");
  const list = useServerFn(ambassadorLibraryList);
  const fetchFile = useServerFn(ambassadorLibraryFile);
  const [sizes, setSizes] = useState<Record<string, number>>();
  const [materials, setMaterials] = useState<Material[]>([]);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let live = true;
    list({ data: { preview } })
      .then((v) => live && setSizes(v))
      .catch(() => live && setMessage(t("library.failed")));
    if (section === "toolkit")
      void (supabase as unknown as SupabaseClient)
        .rpc("ambassador_materials")
        .then(({ data }) => live && setMaterials((data ?? []) as Material[]));
    return () => {
      live = false;
    };
  }, [list, preview, section, t]);

  const kb = (bytes: number) => t("library.size", { kb: Math.max(1, Math.round(bytes / 1024)) });

  async function load(item: LibraryItem) {
    const result = await fetchFile({ data: { id: item.id, preview } });
    const bytes = Uint8Array.from(atob(result.base64), (c) => c.charCodeAt(0));
    let blob: Blob = new Blob([bytes], { type: result.type });
    if (item.personal === "code" && code) blob = await withCode(blob, code);
    return { blob, file: result.file };
  }

  async function act(item: LibraryItem, how: "preview" | "download" | "share") {
    // Opened before the request so the browser does not treat it as a pop-up.
    const tab = how === "preview" ? window.open("", "_blank") : null;
    setBusy(item.id);
    setMessage("");
    try {
      const { blob, file } = await load(item);
      const url = URL.createObjectURL(blob);
      if (tab) tab.location.href = url;
      else if (
        how === "share" &&
        navigator.canShare?.({ files: [new File([blob], file, { type: blob.type })] })
      )
        await navigator
          .share({ files: [new File([blob], file, { type: blob.type })], text: linkFor(item) })
          .catch(() => {});
      else {
        const a = document.createElement("a");
        a.href = url;
        a.download = file;
        a.click();
      }
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch {
      tab?.close();
      setMessage(t("library.failed"));
    } finally {
      setBusy("");
    }
  }

  const copy = (value: string) =>
    void navigator.clipboard?.writeText(value).then(() => setMessage(t("link.copied")));

  async function openMaterial(m: Material) {
    const tab = window.open("", "_blank");
    let url = m.external_url;
    if (m.storage_path) {
      const { data } = await supabase.storage
        .from("puntr-marketing")
        .createSignedUrl(m.storage_path, 300);
      url = data?.signedUrl ?? null;
    }
    if (url && tab) tab.location.href = url;
    else {
      tab?.close();
      setMessage(t("library.failed"));
    }
  }

  const categories =
    section === "toolkit"
      ? LIBRARY_CATEGORIES.filter((c) => MATERIAL_CATEGORIES.includes(c)).reverse()
      : LIBRARY_CATEGORIES.filter((c) => !MATERIAL_CATEGORIES.includes(c));
  const linkFor = (item: LibraryItem) =>
    item.id === "privateLeague"
      ? privateLink
      : item.id.startsWith("festive") && festiveLink
        ? festiveLink
        : link;

  return (
    <div className="space-y-4">
      <p role="status" className="min-h-5 text-sm font-semibold">
        {message}
      </p>
      {categories.map((category) => (
        <div key={category}>
          <h3 className="font-bold">{t(`library.category.${category}`)}</h3>
          <ul className="mt-2 divide-y divide-border border border-border">
            {LIBRARY.filter((i) => i.category === category).map((item) => {
              const size = sizes?.[item.file];
              return (
                <li key={item.id} className="space-y-2 p-3">
                  <p className="text-sm font-semibold">{t(`library.item.${item.id}.name`)}</p>
                  <p className="text-sm text-muted-foreground">
                    {t(`library.item.${item.id}.about`)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {item.file.endsWith(".pdf") ? "PDF" : "PNG"}
                    {size ? ` · ${kb(size)}` : ""} ·{" "}
                    {t("library.updated", { date: LIBRARY_UPDATED })}
                    {item.personal ? ` · ${t("library.personal")}` : ""}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {(["preview", "download", "share"] as const).map((how) => (
                      <Button
                        key={how}
                        size="sm"
                        variant={how === "download" ? "default" : "outline"}
                        disabled={!!busy}
                        onClick={() => void act(item, how)}
                      >
                        {busy === item.id ? t("library.working") : t(`library.${how}`)}
                      </Button>
                    ))}
                    {section === "toolkit" && linkFor(item) && (
                      <Button size="sm" variant="ghost" onClick={() => copy(linkFor(item))}>
                        {t("link.copy")}
                      </Button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      {section === "toolkit" && (
        <>
          {CAPTION_GROUPS.filter((g) => g !== "festive" || festiveLink).map((group) => {
            const texts = t(`copy.${group}`, {
              returnObjects: true,
              link: (group === "festive" ? festiveLink : link) || t("copy.noLink"),
              code: discount ?? t("copy.noCode"),
              interpolation: { escapeValue: false },
            }) as unknown;
            return (
              <details key={group} className="border border-border p-3">
                <summary className="cursor-pointer font-bold">{t(`copy.title.${group}`)}</summary>
                <ul className="mt-2 divide-y divide-border">
                  {(Array.isArray(texts) ? (texts as string[]) : []).map((text) => (
                    <li key={text} className="space-y-2 py-3 text-sm">
                      <p className="whitespace-pre-line break-words">{text}</p>
                      <div className="flex flex-wrap gap-2">
                        <Button size="sm" variant="outline" onClick={() => copy(text)}>
                          {t("copy.copy")}
                        </Button>
                        <Button asChild size="sm" variant="ghost">
                          <a
                            href={`https://wa.me/?text=${encodeURIComponent(text)}`}
                            target="_blank"
                            rel="noreferrer"
                          >
                            {t("link.whatsapp")}
                          </a>
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              </details>
            );
          })}
          {materials.length > 0 && (
            <div>
              <h3 className="font-bold">{t("library.assigned")}</h3>
              <ul className="mt-2 divide-y divide-border border border-border">
                {materials.map((m) => (
                  <li key={m.id} className="space-y-2 p-3 text-sm">
                    <p className="font-semibold">{m.name}</p>
                    {m.usage_instructions && (
                      <p className="text-muted-foreground">{m.usage_instructions}</p>
                    )}
                    <p className="text-xs text-muted-foreground">
                      {m.asset_type.replaceAll("_", " ")}
                      {m.file_size ? ` · ${kb(Number(m.file_size))}` : ""} ·{" "}
                      {t("library.updated", { date: m.created_at.slice(0, 10) })}
                    </p>
                    <Button size="sm" variant="outline" onClick={() => void openMaterial(m)}>
                      {t("library.preview")}
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </div>
  );
}
