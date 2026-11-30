# 14 December 2026: Puntr Pro, Pay-As-You-Go credits and Punt AI go live

Do these in order. Do not merge this PR before 14 December: it switches payments on.

1. **PayFast production credentials** in Vercel (Production): `PAYFAST_MERCHANT_ID`, `PAYFAST_MERCHANT_KEY`, `PAYFAST_PASSPHRASE`; make sure `PAYFAST_SANDBOX` is not `true`. Redeploy.
2. **Owner go-ahead and legal copy** (CLAUDE.md): payments stay off until both are done. Check `/terms`, `/refunds` and `/pricing` read correctly.
3. **Database switch**, in Admin > System (`payments_enabled` = true) or SQL:
   `update public.app_settings set value = 'true' where key = 'payments_enabled';`
4. **Merge this PR** (`PAYMENTS_ENABLED` and `SHOW_PUNT_AI_CHAT` become true; pricing copy says "Live now"; the Pro button links to the Wallet).
5. **Check**: `/wallet` credits no longer show "Pending" (that flips by date at 00:00 SAST on 14 Dec), a R-pack checkout opens PayFast, Pro subscribe works, `/roadmap` shows the three cards as Live, Punt AI chat appears.
6. **Legal changelog** entry: payments and Punt AI are now live. Confirm the Founding Member credits are usable and that Annual Pass holders' Pro starts.

## Copy that changes on merge day
`src/lib/i18n/live-copy-launch.ts` on this branch already uses 14 December wording ("now live", "opened on 14 December", "get your Annual Pass", "pay securely in your Wallet"). The `mvp/launch` version keeps the 1 to 13 December wording ("opens on 14 December", "reserve"). Resolve any conflict in favour of this branch's strings.
