import { createFileRoute, notFound, redirect } from "@tanstack/react-router";

import { supabase } from "@/integrations/supabase/client";
import { shortLinkTarget, type ResolvedLink } from "@/lib/short-link";

/**
 * Tracked short link, for example puntr.co.za/go/ab12cd3. The code is looked up in marketing_links (Admin >
 * Marketing); the click is counted and the visitor is sent on with that link's public ad tags and its code.
 * The link contains no personal information.
 */
export const Route = createFileRoute("/go/$code")({
  loader: async ({ params }) => {
    const code = params.code.toLowerCase();
    if (!/^[a-z0-9]{4,12}$/.test(code)) throw notFound();
    const { data } = await (
      supabase as unknown as {
        rpc: (
          fn: string,
          args: object,
        ) => PromiseLike<{ data: Array<Record<string, string | null>> | null }>;
      }
    ).rpc("resolve_marketing_link", { p_code: code });
    const row = data?.[0];
    if (!row) throw notFound();
    const link: ResolvedLink = {
      destination: row["destination"] ?? null,
      utm_source: row["utm_source"] ?? null,
      utm_medium: row["utm_medium"] ?? null,
      utm_campaign: row["utm_campaign"] ?? null,
      utm_content: row["utm_content"] ?? null,
      utm_term: row["utm_term"] ?? null,
    };
    throw redirect({ href: shortLinkTarget(code, link), statusCode: 302 });
  },
  head: () => ({ meta: [{ name: "robots", content: "noindex" }] }),
  component: () => null,
});
