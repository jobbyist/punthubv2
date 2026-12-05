/**
 * Pure account-creation logic, separated from the server function so it can be tested with fakes.
 * `deps` are the user-scoped Supabase client (RLS) and a function that deletes an auth user (service role).
 */
import { z } from "zod";

import { isAdultOn, validDob } from "@/lib/dob";
import { isValidPhone } from "@/lib/phone";

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_]{3,20}$/);

export const signupSchema = z.object({
  // Blank asks the database to assign a unique handle in the same first_lastInitialNN style as Puntr's profiles.
  username: z
    .string()
    .trim()
    .toLowerCase()
    .max(20)
    .refine((value) => value === "" || /^[a-z0-9_]{3,20}$/.test(value), "invalid_username")
    .default(""),
  dateOfBirth: z.string().refine((value) => validDob(value), "invalid_date"),
  language: z.enum(["en-ZA", "af", "zu"]),
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().min(1).max(80),
  // Optional. Blank is stored as no number.
  phone: z
    .string()
    .trim()
    .refine((value) => value === "" || isValidPhone(value), "invalid_phone")
    .default(""),
  marketingEmail: z.boolean(),
  marketingWhatsapp: z.boolean(),
  ref: z.string().trim().max(32).nullable(),
});
export type SignupInput = z.infer<typeof signupSchema>;

export type SignupResult =
  | { ok: true; foundingNumber: number | null }
  | {
      ok: false;
      code: "under_18" | "username_taken" | "invalid_username" | "already_has_profile" | "error";
    };

export interface SignupDeps {
  now: Date;
  rpc: (
    fn: "complete_signup",
    args: {
      p_username: string;
      p_birth_year: number;
      p_language: string;
      p_marketing_email: boolean;
      p_marketing_whatsapp: boolean;
      p_ref: string;
    },
  ) => PromiseLike<{ data: number | null; error: { message: string } | null }>;
  /** Marks the bare auth user as under 18, so it can never get a profile. */
  flagUnderage: () => Promise<void>;
  /** Keeps the date of birth, name and any phone number on the member's private details. */
  saveDetails: (details: {
    date_of_birth: string;
    first_name: string;
    last_name: string;
    phone: string | null;
  }) => Promise<void>;
}

export async function runCompleteSignup(
  data: SignupInput,
  deps: SignupDeps,
): Promise<SignupResult> {
  // Age is checked first and on the server. No profile or date of birth is written for an under-18 attempt.
  if (!isAdultOn(data.dateOfBirth, deps.now)) {
    await deps.flagUnderage();
    return { ok: false, code: "under_18" };
  }

  const { data: founding, error } = await deps.rpc("complete_signup", {
    p_username: data.username,
    p_birth_year: Number(data.dateOfBirth.slice(0, 4)),
    p_language: data.language,
    p_marketing_email: data.marketingEmail,
    p_marketing_whatsapp: data.marketingWhatsapp,
    p_ref: data.ref ?? "",
  });

  if (error) {
    if (error.message === "under_18") {
      await deps.flagUnderage();
      return { ok: false, code: "under_18" };
    }
    if (
      error.message === "username_taken" ||
      error.message === "invalid_username" ||
      error.message === "already_has_profile"
    ) {
      return { ok: false, code: error.message };
    }
    return { ok: false, code: "error" };
  }
  await deps.saveDetails({
    date_of_birth: data.dateOfBirth,
    first_name: data.firstName,
    last_name: data.lastName,
    phone: data.phone || null,
  });
  return { ok: true, foundingNumber: founding };
}
