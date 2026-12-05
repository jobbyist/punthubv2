/** Tells the admin inbox about a new NO PUNT INTENDED waiting-list address. Server only. */
import { sendViaResend } from "@/lib/email/resend.server";

export const NPI_ADMIN_INBOX = "admin@puntr.co.za";

const esc = (v: string) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export async function sendNpiAdminAlert(email: string): Promise<void> {
  try {
    const text = `New NO PUNT INTENDED waiting-list sign-up: ${email}\n\nThe full list is in Admin.`;
    const result = await sendViaResend({
      to: [NPI_ADMIN_INBOX],
      subject: "NO PUNT INTENDED: new waiting-list sign-up",
      text,
      html: `<p style="font-family:Helvetica,Arial,sans-serif;font-size:15px">${esc(text).replace(/\n/g, "<br>")}</p>`,
    });
    if (!result.ok) console.error("npi admin alert not sent", result.status);
  } catch (error) {
    console.error("npi admin alert failed", error);
  }
}
