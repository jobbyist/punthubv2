# Puntr Messages: live test with two members

No real member's account is used. `supabase/tests/direct_messages.sql` rehearses the same steps in the database with invented members and rolls back. This page is the check by hand on puntr.co.za.

**Before you start:** two accounts that belong to the owner, both 18+ confirmed, in one Mini-League. Sign in to one on a phone and the other in a private window on a computer. A second account is the owner's to create.

1. **Off by default:** open the second account's profile from the first. There's no way to write yet.
2. **Switch on:** both open Messages and switch on "Members of my Mini-Leagues".
3. **First message:** from the first account, open the profile, tap Message and send a line.
4. **Arrives:** the second account shows a bell notification without the text, and the chat with a New label.
5. **Reply:** answer. The first account shows it without a refresh of the whole page.
6. **Stopped:** try to send a web link. Puntr refuses it and says why.
7. **Mute, delete:** mute the chat, send again (no bell), then delete one of your own messages (it goes on both sides).
8. **Report:** report one message from the second account.
9. **Admin:** in Admin > Messages, the report is there with a copy. Close it with "Close, no action".
10. **Block:** block, check the chat is gone on both sides, then unblock.

**Afterwards:** remove the chat from both lists, which deletes it for good.
