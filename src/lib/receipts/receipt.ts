/** Purchase receipt: the PDF and the email that carries it. Not a tax invoice: no VAT is charged. */
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

import {
  button,
  escapeHtml,
  footer,
  heading,
  layout,
  logoHeader,
  paragraph,
} from "../email/components";
import { formatDate, money } from "../format";

export interface Receipt {
  receiptNo: string;
  item: string;
  amountCents: number;
  providerRef: string | null;
  paidAt: string;
  buyer: string;
}

export const SELLER =
  "Puntr South Africa, operated by Gravitas Industries (Pty) Ltd (CK 2024/596436/07)";
export const RECEIPT_NOTE =
  "Not a tax invoice: no VAT is charged. Purchases are non-refundable except where the law requires. See puntr.co.za/refunds.";

const INK = rgb(13 / 255, 13 / 255, 13 / 255);
const GREEN = rgb(22 / 255, 163 / 255, 74 / 255);

/** The standard PDF fonts cover Latin-1 only. */
const latin = (v: string) => v.replace(/[^\x20-\x7e\xa0-\xff]/g, "?");

export async function receiptPdf(r: Receipt): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(`Puntr receipt ${r.receiptNo}`);
  const page = doc.addPage([595, 842]);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const text = (v: string, x: number, y: number, size = 10, font = regular, color = INK) =>
    page.drawText(latin(v), { x, y, size, font, color });

  page.drawRectangle({ x: 0, y: 742, width: 595, height: 100, color: INK });
  text("puntr", 48, 780, 30, bold, rgb(1, 1, 1));
  page.drawRectangle({
    x: 48 + bold.widthOfTextAtSize("puntr", 30) + 3,
    y: 780,
    width: 7,
    height: 7,
    color: GREEN,
  });
  text("RECEIPT", 547 - bold.widthOfTextAtSize("RECEIPT", 14), 785, 14, bold, rgb(1, 1, 1));

  const rows: [string, string][] = [
    ["Receipt number", r.receiptNo],
    ["Date paid", formatDate(r.paidAt)],
    ["Member", r.buyer],
    ["Payment method", "PayFast"],
    ["Payment reference", r.providerRef ?? "-"],
  ];
  rows.forEach(([k, v], i) => {
    text(k, 48, 700 - i * 20, 10, bold);
    text(v, 200, 700 - i * 20);
  });
  page.drawRectangle({ x: 48, y: 560, width: 499, height: 24, color: INK });
  text("Item", 56, 568, 10, bold, rgb(1, 1, 1));
  text("Amount", 480, 568, 10, bold, rgb(1, 1, 1));
  const amount = money(r.amountCents / 100);
  text(r.item, 56, 540);
  text(amount, 539 - regular.widthOfTextAtSize(latin(amount), 10), 540);
  page.drawRectangle({ x: 48, y: 524, width: 499, height: 2, color: GREEN });
  text("Total paid", 56, 504, 12, bold);
  text(amount, 539 - bold.widthOfTextAtSize(latin(amount), 12), 504, 12, bold);
  text(SELLER, 48, 112, 8);
  text(RECEIPT_NOTE, 48, 98, 8);
  text(
    "Questions: support@puntr.co.za. 18+. T&Cs apply. Gambling helpline 0800 006 008.",
    48,
    84,
    8,
  );
  text("Predict smarter. Prove it.", 48, 60, 10, bold, GREEN);
  return doc.save();
}

export function receiptEmail(r: Receipt) {
  const amount = money(r.amountCents / 100);
  const subject = `Your Puntr receipt ${r.receiptNo}`;
  const lines = [
    `We received ${amount} for ${r.item} on ${formatDate(r.paidAt)}.`,
    `Your receipt ${r.receiptNo} is attached as a PDF. You can also download it from your Wallet.`,
  ];
  const body =
    heading("Payment received") +
    lines.map((l) => paragraph(escapeHtml(l))).join("") +
    `<p style="margin:0 0 20px;">${button("Open my Wallet", "https://puntr.co.za/wallet")}</p>` +
    paragraph(escapeHtml(RECEIPT_NOTE));
  const html = layout(
    `${logoHeader()}<tr><td class="px" style="padding:24px 32px;">${body}</td></tr>${footer()}`,
    lines[0]!,
  );
  return {
    subject,
    html,
    text: [...lines, "https://puntr.co.za/wallet", RECEIPT_NOTE].join("\n\n"),
  };
}
