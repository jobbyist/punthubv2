import { REPORT_NOTE, reportSections, type PartnerReport } from "./report";

/** A4 operator report. pdf-lib is loaded only when an admin exports. */
export async function reportPdf(r: PartnerReport): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const doc = await PDFDocument.create();
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const ink = rgb(0.051, 0.051, 0.051);
  const green = rgb(0.086, 0.639, 0.29);
  const clean = (s: string) => s.replace(/[^\x20-\x7e\u00a0-\u00ff]/g, "?");
  let page = doc.addPage([595, 842]);
  let y = 800;
  const room = (h: number) => {
    if (y - h < 50) {
      page = doc.addPage([595, 842]);
      y = 800;
    }
  };
  const line = (
    text: string,
    x: number,
    size: number,
    font = regular,
    color = ink,
    width = 515,
  ) => {
    let s = clean(text);
    while (s.length > 1 && font.widthOfTextAtSize(s, size) > width) s = s.slice(0, -1);
    page.drawText(s, { x, y, size, font, color });
  };
  line("PUNTR", 40, 20, bold, green);
  y -= 24;
  line(`Partner report: ${r.partner.name}`, 40, 14, bold);
  y -= 16;
  line(
    `${r.from} to ${r.to} (Africa/Johannesburg). Confidential to ${r.partner.name} and Puntr.`,
    40,
    9,
  );
  y -= 12;
  for (const part of REPORT_NOTE.match(/.{1,110}(\s|$)/g) ?? []) {
    line(part.trim(), 40, 8);
    y -= 11;
  }
  for (const section of reportSections(r)) {
    room(48);
    y -= 14;
    line(section.title, 40, 11, bold);
    y -= 16;
    const cols = Math.max(...section.rows.map((row) => row.length));
    const first = cols > 1 ? 180 : 515;
    const rest = cols > 1 ? (515 - first) / (cols - 1) : 0;
    section.rows.forEach((row, i) => {
      room(14);
      row.forEach((v, c) =>
        line(
          String(v),
          c === 0 ? 40 : 40 + first + (c - 1) * rest,
          8,
          i === 0 && cols > 1 ? bold : regular,
          ink,
          (c === 0 ? first : rest) - 4,
        ),
      );
      y -= 13;
    });
  }
  room(30);
  y -= 16;
  line(
    "Puntr (puntr.co.za). Predict smarter. Prove it. 18+. Gambling helpline 0800 006 008.",
    40,
    8,
  );
  return doc.save();
}
