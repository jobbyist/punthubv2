/** The ambassador document library. The files themselves are only reachable through authenticated server functions. */
export const LIBRARY_CATEGORIES = [
  "start",
  "programme",
  "commission",
  "referral",
  "brand",
  "materials",
  "campaign",
] as const;
export type LibraryCategory = (typeof LIBRARY_CATEGORIES)[number];

export interface LibraryItem {
  id: string;
  file: string;
  category: LibraryCategory;
  /** Gets the ambassador's name, codes, trial dates and support contact written on the cover or graphic. */
  personal?: "cover" | "code";
}

const pdf = (id: string, name: string, category: LibraryCategory, personal?: "cover") => ({
  id,
  file: `${name}.pdf`,
  category,
  ...(personal ? { personal } : {}),
});
const png = (id: string, name: string, category: LibraryCategory, personal?: "code") => ({
  id,
  file: `${name}.png`,
  category,
  ...(personal ? { personal } : {}),
});

export const LIBRARY: LibraryItem[] = [
  pdf("handbook", "Puntr_Ambassador_Handbook", "start", "cover"),
  pdf("faq", "Puntr_Ambassador_FAQ", "start"),
  pdf("productOverview", "Puntr_Product_Overview", "start"),
  pdf("terms", "Puntr_Ambassador_Programme_Terms", "programme"),
  pdf("commission", "Puntr_Ambassador_Commission_Guide", "commission"),
  pdf("referralGuide", "Puntr_Ambassador_Referral_Guide", "referral"),
  pdf("brand", "Puntr_Ambassador_Brand_Guidelines", "brand"),
  pdf("promoKit", "Puntr_Ambassador_Promotional_Kit", "materials", "cover"),
  pdf("playbook", "Puntr_Social_Media_Playbook", "materials"),
  png("instagramSquare", "Puntr_Instagram_Square", "materials"),
  png("instagramStory", "Puntr_Instagram_Story", "materials"),
  png("whatsapp", "Puntr_WhatsApp_Promo", "materials"),
  png("x", "Puntr_X_Promo", "materials"),
  pdf("campaignBrief", "Puntr_Ambassador_Campaign_Brief", "campaign", "cover"),
  png("festiveSquare", "Puntr_Festive_League_Square", "campaign"),
  png("festiveStory", "Puntr_Festive_League_Story", "campaign"),
  png("festiveWhatsapp", "Puntr_Festive_League_WhatsApp", "campaign"),
  png("privateLeague", "Puntr_Private_League_Invite", "campaign"),
  png("community", "Puntr_Community_Announcement", "campaign"),
  png("pro", "Puntr_Pro_Promo", "campaign"),
  png("referralCampaign", "Puntr_Referral_Campaign", "campaign", "code"),
];

export const LIBRARY_UPDATED = "2026-12-23";
export const PARTNERS_EMAIL = "partners@puntr.co.za";
export const PARTNERS_WHATSAPP = "+27 68 020 0749";

export interface CoverDetails {
  name: string;
  referralCode: string | null;
  discountCode: string | null;
  trialStart: string | null;
  trialEnd: string | null;
}

/** The standard PDF fonts only encode Latin-1. */
const latin = (value: string) =>
  value
    .normalize("NFC")
    .replace(/[^\x20-\x7e\xa0-\xff]/g, "")
    .slice(0, 80);

export function coverLines(d: CoverDetails): string[] {
  return [
    `Prepared for ${latin(d.name) || "our ambassador"}`,
    `Referral code: ${latin(d.referralCode ?? "") || "to be issued"}`,
    `Discount code: ${latin(d.discountCode ?? "") || "to be issued"}`,
    `Trial: ${d.trialStart && d.trialEnd ? `${d.trialStart} to ${d.trialEnd}` : "dates to be confirmed"}`,
    `Support: ${PARTNERS_EMAIL} | WhatsApp ${PARTNERS_WHATSAPP}`,
  ];
}

/** Writes the ambassador's own details into the empty space on the cover page. */
export async function personaliseCover(bytes: Uint8Array, details: CoverDetails) {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const doc = await PDFDocument.load(bytes);
  const page = doc.getPage(0);
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const x = 45;
  const top = page.getHeight() - 450;
  page.drawRectangle({ x, y: top - 104, width: 3, height: 104, color: rgb(0.086, 0.639, 0.29) });
  coverLines(details).forEach((line, i) =>
    page.drawText(line, {
      x: x + 14,
      y: top - 14 - i * 21,
      size: i === 0 ? 13 : 11,
      font: i === 0 ? bold : regular,
      color: rgb(0.05, 0.05, 0.05),
    }),
  );
  return doc.save();
}
