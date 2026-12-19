/** Sections of a member's public profile. Their labels are `account:record.profile.nav.<id>`. */
export const PROFILE_SECTIONS = ["overview", "record", "picks"] as const;
export type ProfileSection = (typeof PROFILE_SECTIONS)[number];
