# Growth mechanics (P10)

## Founding counter

`getFoundingSpots` (server function, cached 60 seconds per server instance) reads the public `founding_spots_taken()` function. Shown in the home hero, on `/join` and beside the header CTA ("63 of 100 Founding spots left"); at zero it reads "Founding spots are full". If the count cannot be read nothing is shown, never a wrong number. Deleted accounts keep their number, so the count only goes up.

## Referrals

- Link: `https://puntr.co.za/join?ref=<referral_code>`. The code is random and identifies no one. Shown with Copy and WhatsApp on `/account`, on your own profile, and in the account menu.
- A referral counts only when the referred member posts their **first pick** (trigger `predictions_referral_reward`), once per member. That creates one `referral_rewards` row: 15 credits each side, status `pending`. Nothing is granted until Pay-As-You-Go credits launch; the page says so. Credits have no cash value.
- `my_referral_counts()` gives the member their own "friends who joined" (first pick posted) and "signed up" numbers, with no names.
- A shared pick link (`/match/<id>?ref=<code>`) also keeps the sharer's code until the visitor joins.
- Known gap: nothing stops one person making several accounts to farm the (pending) credits. Review `referral_rewards` before granting anything, and decide the checks then.

## Waitlist invite (retired 5 December 2026)

The pre-launch waitlist invite script and template were removed after launch. The `waitlist_invites` and `waitlist_unsubscribes` records are kept.

## Events

`join_started`, `otp_verified`, `profile_created`, `referral_link_copied`, `share_clicked` (all behind analytics consent).

## Skipped on purpose

An Open Graph image for `/match/$fixtureId`: not cheap in this setup. Shares are text links for now.
