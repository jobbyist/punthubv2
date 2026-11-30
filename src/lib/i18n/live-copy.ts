/**
 * Copy that changes at go-live (00:00 SAST, 1 Dec 2026), when Founding Member sign-ups close. The base locale files
 * hold the pre-launch wording; `<LiveCopy />` (mounted in the root) merges these overrides into the i18n store the
 * moment `usePhase().launched` turns true, then re-renders, so open tabs change at midnight with no reload or deploy.
 * Only keys that describe sign-ups as open belong here. Missing af keys fall back to en-ZA.
 */
import { LIVE_COPY_LAUNCH } from "./live-copy-launch";

type Bundle = Record<string, unknown>;

const LIVE_COPY_CORE: Record<string, Record<string, Bundle>> = {
  "en-ZA": {
    home: {
      hero: {
        tagline: "Predict what's next. Prove your worth.",
        free: "Free to join. No card needed. Founding Member sign-ups are now closed.",
        cta: { join: "Join Puntr free" },
      },
      matchups: {
        dialog: {
          body: "You backed {{team}}. Join Puntr free to make calls like this on your verified public record.",
          bodyDraw:
            "You backed a draw. Join Puntr free to make calls like this on your verified public record.",
          cta: "Join Puntr free",
        },
      },
    },
    nav: {
      header: { claimFoundingAccess: "Join Puntr" },
      mobile: {
        dock: {
          foundingTitle: "Puntr is live 🇿🇦",
          foundingMessage: "Join free · Annual Pass open to 31 Dec",
          claimSpot: "Join free",
        },
      },
      search: {
        pages: {
          founding: {
            title: "Founding Members and prize draw",
            sub: "Sign-ups closed. See the draw and the Annual Pass",
          },
        },
      },
    },
    feedback: {
      membersOnly:
        "This survey is for Founding Members. Founding sign-ups have closed, but you can still enter the prize draw by sharing your referral link.",
      membersOnlyCta: "See how to enter",
    },
    practice: {
      foundingOnly: {
        body: "Practice Mode is for Founding Members, and Founding sign-ups have closed. You can still join Puntr free and enter the prize draw by sharing your referral link.",
        cta: "See how to enter",
      },
    },
    pricing: {
      founding: {
        badge: "Closed",
        title: "Founding Members",
        spots: "The first 100 members hold a numbered badge.",
        cta: "Join Puntr free",
      },
    },
  },
  af: {
    home: {
      hero: {
        tagline: "Voorspel wat volgende kom. Bewys jou waarde.",
        free: "Gratis om aan te sluit. Geen kaart nodig nie. Registrasie vir stigterslede is nou gesluit.",
        cta: { join: "Sluit gratis by Puntr aan" },
      },
      matchups: {
        dialog: {
          body: "Jy het {{team}} gekies. Sluit gratis by Puntr aan om keuses soos hierdie op jou geverifieerde openbare rekord te maak.",
          bodyDraw:
            "Jy het 'n gelykopuitslag gekies. Sluit gratis by Puntr aan om keuses soos hierdie op jou geverifieerde openbare rekord te maak.",
          cta: "Sluit gratis by Puntr aan",
        },
      },
    },
    nav: {
      header: { claimFoundingAccess: "Sluit by Puntr aan" },
      mobile: {
        dock: {
          foundingTitle: "Puntr is aan die gang 🇿🇦",
          foundingMessage: "Sluit gratis aan · Jaarpas oop tot 31 Des",
          claimSpot: "Sluit gratis aan",
        },
      },
      search: {
        pages: {
          founding: {
            title: "Stigterslede en prystrekking",
            sub: "Registrasie gesluit. Sien die trekking en die Jaarpas",
          },
        },
      },
    },
    feedback: {
      membersOnly:
        "Hierdie vraelys is vir Stigterslede. Registrasie vir stigterslede het gesluit, maar jy kan steeds aan die prystrekking deelneem deur jou verwysingskakel te deel.",
      membersOnlyCta: "Sien hoe om deel te neem",
    },
    practice: {
      foundingOnly: {
        body: "Oefenmodus is vir Stigterslede, en registrasie vir stigterslede het gesluit. Jy kan steeds gratis by Puntr aansluit en aan die prystrekking deelneem deur jou verwysingskakel te deel.",
        cta: "Sien hoe om deel te neem",
      },
    },
    pricing: {
      founding: {
        badge: "Gesluit",
        title: "Stigterslede",
        spots: "Die eerste 100 lede het 'n genommerde kenteken.",
        cta: "Sluit gratis by Puntr aan",
      },
    },
  },
};

/** Merge the go-live overrides into an i18n store. Returns true if anything was merged. */
export function applyLiveCopy(i18n: {
  addResourceBundle: (
    lng: string,
    ns: string,
    resources: unknown,
    deep?: boolean,
    overwrite?: boolean,
  ) => unknown;
}): boolean {
  let merged = false;
  for (const [lng, namespaces] of Object.entries(LIVE_COPY)) {
    for (const [ns, bundle] of Object.entries(namespaces)) {
      i18n.addResourceBundle(lng, ns, bundle, true, true);
      merged = true;
    }
  }
  return merged;
}

function mergeBundles(a: Bundle, b: Bundle): Bundle {
  const out: Bundle = { ...a };
  for (const [k, v] of Object.entries(b)) {
    const cur = out[k];
    out[k] =
      v && typeof v === "object" && cur && typeof cur === "object"
        ? mergeBundles(cur as Bundle, v as Bundle)
        : v;
  }
  return out;
}

/** Core overrides plus the launch-wide ones from `live-copy-launch.ts`; the later file wins on a clash. */
export const LIVE_COPY: Record<string, Record<string, Bundle>> = Object.fromEntries(
  [...new Set([...Object.keys(LIVE_COPY_CORE), ...Object.keys(LIVE_COPY_LAUNCH)])].map((lng) => [
    lng,
    mergeBundles(LIVE_COPY_CORE[lng] ?? {}, LIVE_COPY_LAUNCH[lng] ?? {}) as Record<string, Bundle>,
  ]),
);
