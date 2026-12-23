"""Builds the ambassador PDFs and graphics. Run: python3 scripts/ambassador-library/make.py (needs Playwright Chromium)."""
import base64, pathlib
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / "src/lib/ambassadors/library-files"
b64 = lambda p: base64.b64encode((ROOT / p).read_bytes()).decode()
LOGO = f"data:image/png;base64,{b64('public/brand/puntr-wordmark.png')}"
LOGO_DARK = f"data:image/png;base64,{b64('public/brand/puntr-wordmark-dark.png')}"
LINE = "Predict smarter. Prove it."
RG = "18+ only. T&amp;Cs apply. National Responsible Gambling Programme helpline: 0800 006 008."
CONTACT = "partners@puntr.co.za &middot; WhatsApp +27 68 020 0749"
UPDATED = "23 December 2026"

CSS = """
@page{size:A4;margin:18mm 16mm 22mm}
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:Inter,sans-serif;color:#0D0D0D;font-size:10pt;line-height:1.55}
h1,h2,h3{font-family:Montserrat,sans-serif;font-weight:800;line-height:1.2}
.cover{height:252mm;display:flex;flex-direction:column;justify-content:space-between;page-break-after:always}
.cover img{width:52mm}.cover h1{font-size:30pt}.cover .tag{color:#16A34A;font-weight:700;font-size:12pt}
.bar{height:3mm;width:40mm;background:#16A34A;margin:6mm 0}
.slot{height:34mm}
h2{font-size:13.5pt;border-bottom:2px solid #16A34A;padding-bottom:1.5mm;margin:7mm 0 3mm;break-after:avoid}
h3{font-size:10.5pt;margin:4mm 0 1.5mm;break-after:avoid}
p{margin-bottom:2.5mm}ul,ol{padding-left:5mm;margin-bottom:2.5mm}li{margin-bottom:1.2mm}
table{width:100%;border-collapse:collapse;margin:2mm 0 4mm;break-inside:avoid}
th,td{border:1px solid #d4d4d4;padding:2mm 2.5mm;text-align:left;vertical-align:top}th{background:#0D0D0D;color:#fff;font-weight:600}
.note{border-left:3px solid #16A34A;background:#f3faf5;padding:3mm 4mm;margin:3mm 0;break-inside:avoid}
.copy{border:1px solid #d4d4d4;padding:3mm 4mm;margin-bottom:2.5mm;break-inside:avoid}.copy b{display:block;color:#16A34A;font-size:8.5pt;text-transform:uppercase}
.small{font-size:8.5pt;color:#444}
"""

def p(*t): return "".join(f"<p>{x}</p>" for x in t)
def ul(*t): return "<ul>" + "".join(f"<li>{x}</li>" for x in t) + "</ul>"
def ol(*t): return "<ol>" + "".join(f"<li>{x}</li>" for x in t) + "</ol>"
def h(t): return f"<h2>{t}</h2>"
def h3(t): return f"<h3>{t}</h3>"
def note(t): return f'<div class="note">{t}</div>'
def table(head, *rows):
    return "<table><tr>" + "".join(f"<th>{c}</th>" for c in head) + "</tr>" + "".join(
        "<tr>" + "".join(f"<td>{c}</td>" for c in r) + "</tr>" for r in rows) + "</table>"
def copies(kind, items): return "".join(f'<div class="copy"><b>{kind} {i}</b>{t}</div>' for i, t in enumerate(items, 1))

LINK = "https://puntr.co.za/?ref=YOURCODE"
AD = "Ad. 18+. T&amp;Cs apply. Gambling help: 0800 006 008."
COMMISSION = table(["Payment by a referred member", "Your commission"],
    ["Puntr Pro, including each renewal", "15% of the amount actually paid"],
    ["Pay-As-You-Go credit pack", "10% of the amount actually paid"],
    ["Each ambassador you introduce, once they have brought in 5 active players", "R50, once"],
    ["Free registration", "None"])
PRO = ul("10 AI betslip reads a day, by paste or photo", "Advanced tipster analytics", "PUNT AI, Puntr&rsquo;s football research assistant",
    "Ad-free browsing and a Pro badge", "Tipster Support extras: back up to 10 tipsters and no platform fee on support received")
PACKS = table(["Pay-As-You-Go pack", "Price", "Credits"], ["Starter", "R25", "25"], ["Standard", "R60", "65"], ["Season", "R120", "140"])
FEATURES = table(["Feature", "What members do"],
    ["Picks", "Post a football pick before kick-off. It locks, then is graded automatically after a verified result."],
    ["Public record and weekly leaderboard", "Units, ROI and sample size are public. The leaderboard resets every Monday; 10 settled picks are needed to qualify."],
    ["Community and Duels", "Discuss matches and challenge another tipster on an upcoming match."],
    ["Tipster Support", "Verified members unlock it with 10 winning picks in a row; others back them with PuntPoints."],
    ["PuntPoints and rewards", "A loyalty scheme for vouchers, sponsored rewards and perks. Points have no cash value."],
    ["PUNT AI", "A football research assistant that shows its sources."],
    ["Newsroom", "Football stories and product updates."])
SAFE = ul("Only speak to adults. Never target or encourage anyone under 18.",
    "Never promise or suggest winnings, profit or certainty. No &ldquo;sure&rdquo;, &ldquo;guaranteed&rdquo;, &ldquo;value bet&rdquo; or &ldquo;#1&rdquo;.",
    "Puntr is not a bookmaker. It takes no bets, sets no odds and holds no betting money.",
    "Say clearly that you are a Puntr ambassador who earns commission. Label promotional posts &ldquo;Ad&rdquo;.",
    "Include 18+, &ldquo;T&amp;Cs apply&rdquo; and 0800 006 008 on promotional material.",
    "No bookmaker names, logos or links in Puntr promotion. No spam, bought lists or unsolicited bulk messages.")
TARGETS = table(["Activity or target", "Expected", "Type"],
    ["Useful community contributions", "5 a week", "Participation expectation"],
    ["Helpful replies", "10 a week", "Participation expectation"],
    ["Active days in the community", "At least 3 a week", "Participation expectation"],
    ["Promotional posts", "12 a month", "Promotion expectation"],
    ["Qualified registrations", "20", "Performance target"],
    ["Puntr Pro conversions", "5", "Performance target"])
MISS = note("Missing a performance target does not suspend or disqualify you automatically. Activity is counted once Puntr has verified it.")
DISCOUNT = p("Your discount code gives a new Puntr Pro subscriber <b>25% off the first month</b> (R74.25 instead of R99; R99 a month afterwards). It is limited to 100 redemptions, one per member, and cannot be used on your own account. Puntr can switch it off or give it an end date. Your commission is calculated on the amount actually paid.")
ATTR = ol("Someone opens your link, for example <b>" + LINK + "</b>.",
    "Puntr records the visit and keeps the referral in that browser.",
    "If they create an account within 30 days, they are attributed to you.",
    "The first valid attribution is locked. A later link does not replace it.",
    "A new member who uses your discount code on a first Pro payment, and has no earlier referral, is attributed to you.",
    "You cannot refer yourself.")
PAYOUT = p("The minimum payout is <b>R250</b>. A payout schedule has not been confirmed yet; your dashboard and Puntr will tell you when it is.")
DASH = p("Sign in to your normal Puntr account and open <b>puntr.co.za/partners/dashboard</b>. Your figures are only visible to you and Puntr administrators.")
SUPPORT = p("Brand ambassador support: <b>" + CONTACT + "</b>.")

CAPTIONS = [
 "Think you read the game well? Put it on the record. Post your pick before kick-off on Puntr and let the result speak.",
 "Screenshots can be edited. A locked pick can&rsquo;t. Build a public football record on Puntr.",
 "Every pick kept, wins and losses. That&rsquo;s the point of Puntr.",
 "Betway Premiership, EPL, Champions League: make your call before kick-off and see how it holds up.",
 "New week, fresh leaderboard. It resets every Monday on Puntr.",
 "Settle the group-chat argument properly: challenge a mate to a Puntr Duel.",
 "Join free. Post a pick. Own your record. Puntr is a community, not a bookmaker.",
 "I post my picks where they can&rsquo;t be deleted. Come check my record on Puntr.",
 "Want to look deeper before a match? Puntr Pro adds PUNT AI research with sources and advanced tipster analytics.",
 "Confidence is easy. Proof takes a record. Start yours on Puntr.",
 "Football talk with receipts. Join the Puntr community."]
WHATSAPP = [
 "Howzit! I&rsquo;m on Puntr, where football picks lock before kick-off. Want to join me? [your link]",
 "Weekend fixtures are coming. Post your calls on Puntr and we&rsquo;ll compare records on Monday. [your link]",
 "You always say you saw that result coming. Prove it: [your link]",
 "If you decide to try Puntr Pro, my code [your code] takes 25% off the first month. Free membership works too. [your link]",
 "I&rsquo;m a Puntr ambassador, so I may earn commission if you buy Pro or credits. Joining is free: [your link]"]
VIDEOS = [
 "<b>Lock it in (20s).</b> Show yourself posting a pick, then the lock. Close on &ldquo;Predict smarter. Prove it.&rdquo;",
 "<b>Receipts (30s).</b> Scroll your own record, wins and losses, and say why you keep both.",
 "<b>Two mates, one match (30s).</b> Set up a Duel and film both reactions at full time.",
 "<b>60-second preview.</b> Talk through one upcoming match and what you will be watching. No promises about the result.",
 "<b>First pick walkthrough (45s).</b> Sign up, choose a fixture, post before kick-off."]
PROMPTS = ["Which fixture this weekend are you most unsure about, and why?", "Share one pick you got wrong and what you missed.",
 "Who has surprised you most in the Betway Premiership so far?", "What matters more to you: form, injuries or home advantage?",
 "Monday check: how did your week look? Wins and losses both count."]
CONVERT = [
 "You&rsquo;ve seen how the record works. When you&rsquo;re ready, create your free account: [your link]",
 "Free membership covers posting, voting and the leaderboard. Pro is optional.",
 "If you want deeper research, Pro is R99 a month; my code [your code] takes 25% off the first month.",
 "Questions about how grading works? Happy to explain, or see puntr.co.za/how-it-works.",
 "No pressure at all. Try posting one pick and see if you enjoy keeping a record."]
OUTREACH = [
 "Hi [name], I enjoy your football takes. I&rsquo;m a Puntr ambassador (I earn commission on paid referrals). Would you like a link to keep a public record of your picks?",
 "Hi [name], following up once: here&rsquo;s how Puntr works if it&rsquo;s useful, puntr.co.za/how-it-works. No reply needed."]

def doc(file, title, sub, body, flag=""):
    return (file, title, f"""<div class="cover"><img src="{LOGO}"><div><p class="tag" style="color:#16A34A;font-weight:700">{LINE}</p>
<h1>{title}</h1><div class="bar"></div><p>{sub}</p>{flag}<div class="slot"></div></div>
<p class="small">Puntr Brand Ambassador Programme &middot; Updated {UPDATED}<br>{CONTACT}<br>{RG}</p></div>{body}""")

DOCS = [
 doc("Puntr_Ambassador_Handbook", "Ambassador Handbook", "Welcome to Puntr. Everything you need to start.",
  h("Welcome") + p("Thank you for representing Puntr. Your job is to bring football fans into a community where predictions are made before kick-off and kept on the record.")
  + h("What Puntr is") + p("Puntr is a South African community sports prediction platform. Football comes first, including the Betway Premiership, English Premier League and Champions League, with more sports on the roadmap at puntr.co.za/roadmap. Puntr is not a bookmaker.")
  + h("Features and benefits") + FEATURES
  + h("The programme") + p("You promote Puntr honestly, take part in the community and earn commission on qualifying payments by members you refer. Your trial dates are shown on your dashboard.")
  + h("Responsibilities and expectations") + TARGETS + MISS + h3("Conduct") + SAFE
  + h("Referrals") + ATTR + h("Commission") + COMMISSION + PAYOUT + h("Your discount code") + DISCOUNT
  + h("Trial period") + p("Your trial runs for the dates on your dashboard. Puntr reviews activity, conduct and results with you at the end. No outcome is automatic.")
  + h("Getting started") + ol("Sign in and open your dashboard.", "Check your name, trial dates, referral code and discount code.", "Read the Programme Terms and the Brand Guidelines.", "Copy your referral link and test it.", "Download a graphic and a caption from the Marketing Toolkit.", "Post your first pick on Puntr and introduce yourself in the community.", "Tell us if anything looks wrong.")
  + h("Support") + SUPPORT + DASH),
 doc("Puntr_Ambassador_Programme_Terms", "Programme Terms &amp; Conditions", "Draft for legal review.",
  note("<b>Draft. Not yet reviewed by Puntr&rsquo;s attorney.</b> This document summarises the intended terms. It is not legal advice and is not to be treated as a binding agreement until it has had legal review and is issued for acceptance.")
  + h("1. Eligibility") + p("Ambassadors must be 18 or older, have a Puntr account in good standing and be approved by Puntr.")
  + h("2. Trial and review") + p("The trial runs for the dates shown on the dashboard. Puntr reviews conduct, activity and results and may continue, extend or end the arrangement.")
  + h("3. Responsibilities") + TARGETS + MISS
  + h("4. Referral attribution") + ATTR
  + h("5. Commission eligibility") + COMMISSION + p("Commission arises only from payments Puntr has verified, apart from the once-off amount for introducing an ambassador. It is never paid on bets, bookmaker deposits, stakes, winnings or free registrations. Ambassador commission is separate from the member referral programme, and one payment never earns two commissions.")
  + h("6. Recurring and Pay-As-You-Go commission") + p("Puntr Pro commission recurs with each verified renewal by an attributed member while the ambassador is in the programme. Pay-As-You-Go commission is calculated per verified purchase.")
  + h("7. Approval, payment, refunds and reversals") + p("Each commission starts as pending and is reviewed. Puntr records a reason when it rejects or reverses one. Commission on refunded, reversed, cancelled-after-payment or charged-back payments does not count.") + PAYOUT
  + h("8. Fraud") + p("Self-referral, fake or duplicate accounts, bought or incentivised sign-ups, misleading claims, and attempts to manipulate attribution or codes are not allowed. Puntr may hold commission while it investigates.")
  + h("9. Marketing conduct") + SAFE
  + h("10. Brand") + p("Use only Puntr&rsquo;s official logo and approved materials, as set out in the Brand Guidelines. Do not register names, domains or accounts that imitate Puntr.")
  + h("11. Confidentiality") + p("Keep non-public information you receive as an ambassador confidential, including commercial terms and unreleased features.")
  + h("12. Suspension and ending") + p("Either side may end the arrangement. Puntr may suspend it while a conduct or fraud concern is reviewed. Notice periods and treatment of unpaid commission on ending are to be confirmed at legal review.")
  + h("13. Disputes and support") + p("Raise any query about a figure or decision with us in writing and we will explain the records behind it. Governing law and formal dispute steps are to be confirmed at legal review.") + SUPPORT),
 doc("Puntr_Ambassador_Commission_Guide", "Commission &amp; Earnings Guide", "How commission is worked out, approved and reported.",
  h("Rates") + COMMISSION
  + h("Examples") + note("<b>Examples only. They are not a forecast or a promise of earnings.</b>")
  + table(["Verified payment", "Rate", "Commission"], ["Pro month, R99", "15%", "R14.85"], ["First Pro month with your code, R74.25", "15%", "R11.14"], ["Starter pack, R25", "10%", "R2.50"], ["Standard pack, R60", "10%", "R6.00"], ["Season pack, R120", "10%", "R12.00"])
  + h("Qualified referrals") + p("A qualified registration is a referred member who has posted at least one pick. Qualification measures your reach; commission depends on verified payments.")
  + h("Approval") + table(["Status", "Meaning"], ["Pending", "Recorded from a verified payment, awaiting review"], ["Approved", "Reviewed and accepted, awaiting payout"], ["Paid", "Included in a recorded payout"], ["Rejected or reversed", "Not payable; a reason is recorded"])
  + h("Refunds and reversals") + ul("A cancelled or failed Pay-As-You-Go order reverses its unpaid commission automatically.", "Refunds and chargebacks are reviewed and reversed by Puntr.", "Cancelling Pro stops future renewals, so it stops future commission.", "Annual Pass payments made through the separate payment link do not currently create commission.")
  + h("Dashboard and payouts") + DASH + p("Earnings shows each commission with its rate, base amount and status. Paid amounts are listed once a payout is recorded.") + PAYOUT + SUPPORT),
 doc("Puntr_Ambassador_Referral_Guide", "Referral &amp; Tracking Guide", "Your link, your code and how attribution works.",
  h("Your link and code") + p("Your referral link is <b>" + LINK + "</b> with your own code. Copy both from the Referrals section of your dashboard. Add a campaign name there to compare posts, for example <i>" + LINK + "&amp;utm_campaign=weekend-derby</i>.")
  + h("Sharing") + ul("Use the Copy, WhatsApp and Share buttons.", "Share the full link. Shorteners and screenshots can lose the code.", "Always disclose that you are an ambassador.")
  + h("Attribution") + ATTR
  + h("Registration, qualification, conversion") + table(["Stage", "When"], ["Clicked", "Your link is opened"], ["Registered", "A new account is attributed to you"], ["Qualified", "That member posts at least one pick"], ["Converted", "That member makes a verified Pro payment"])
  + h("Monitoring") + DASH + p("Referred members appear as anonymous references, never by name or email.")
  + h("If a referral is missing") + ul("They already had an account.", "They were already attributed to another ambassador.", "They signed up more than 30 days after clicking.", "They clicked in one browser or app and signed up in another, or cleared their browser data.", "The code in the link was altered.")
  + p("A new member who used your discount code on a first Pro payment is attributed through the code if they had no earlier referral. Otherwise send us the date and campaign; we cannot promise a manual change.")
  + h("Good practice") + ul("Explain what Puntr is before sharing the link.", "Answer questions rather than repeating the same post.", "Never offer money or rewards for signing up.") + SUPPORT),
 doc("Puntr_Ambassador_Brand_Guidelines", "Brand Guidelines", "How Puntr looks and sounds.",
  h("Logo") + p(f'<img src="{LOGO}" style="width:45mm;border:1px solid #d4d4d4;padding:4mm"> &nbsp; <img src="{LOGO_DARK}" style="width:45mm;background:#0D0D0D;padding:4mm">') + ul("Use the supplied wordmark on white, or the dark-background version on ink.", "Keep clear space around it of at least the height of the letter P.", "Do not stretch, recolour, rotate, outline, add effects to or redraw it.")
  + h("Colour") + table(["Colour", "Value", "Use"], ["Ink", "#0D0D0D", "Text and dark backgrounds"], ["Primary green", "#16A34A", "Accents and calls to action"], ["Green hover", "#1E9752", "Interactive states"], ["White", "#FFFFFF", "Backgrounds"])
  + h("Type and layout") + p("Montserrat (700&ndash;800) for headlines, Inter for body text. Rounded corners and spacing in steps of 8.")
  + h("Images") + ul("Real football, real people with permission, or clean typography.", "No stock gambling imagery: no cash piles, chips, slot reels or &ldquo;big win&rdquo; scenes.", "No bookmaker branding. No club or league logos you are not licensed to use.", "No invented statistics, user numbers or testimonials.")
  + h("Voice") + p("Brand line: <b>" + LINE + "</b> Confident, plain, South African English, never hype.")
  + table(["Say", "Avoid"], ["Community sports predictions", "Betting site, bookmaker"], ["Public record", "Proven winner, #1"], ["Make your call", "Sure bet, guaranteed, value bet"], ["PuntPoints and rewards", "Cash prizes, win money, earn more"], ["PUNT AI researches football", "AI predicts the winner"])
  + h("Social posts") + SAFE + h("Responsible gambling line") + note(RG) + SUPPORT),
 doc("Puntr_Ambassador_FAQ", "FAQ &amp; Support Guide", "Quick answers.",
  "".join(h3(q) + p(a) for q, a in [
   ("How do I open my dashboard?", "Sign in with the Puntr account linked to your ambassador profile and open puntr.co.za/partners/dashboard."),
   ("Where is my referral link?", "In the Referrals section, with copy and share buttons."),
   ("How does commission work?", "15% of verified Puntr Pro payments including renewals, and 10% of verified Pay-As-You-Go purchases. You also receive R50, once, for each ambassador you introduce when they have brought in 5 active players: people who made at least 3 picks in a week."),
   ("When does a referral qualify?", "When the referred member has posted at least one pick."),
   ("Why can&rsquo;t I see a referral?", "They may have had an account already, used another browser, signed up after 30 days, or been attributed first to someone else."),
   ("Where are the promotional assets?", "In the Marketing Toolkit and Documentation sections."),
   ("How does my discount code work?", "25% off a new subscriber&rsquo;s first Pro month, up to 100 redemptions, one per member."),
   ("How do I track earnings?", "The Earnings section lists each commission and its status."),
   ("When am I paid?", "The minimum payout is R250. A payout schedule has not been confirmed yet."),
   ("How is the trial assessed?", "On conduct, verified activity and results against the targets. Missing a target does not suspend you automatically."),
   ("How do I get help?", CONTACT + ".")])),
 doc("Puntr_Ambassador_Promotional_Kit", "Promotional Kit", "Selling points, your offer and ready-to-use copy.",
  h("Puntr in one line") + p("A South African community where football picks lock before kick-off and build a public record.")
  + h("Selling points") + ul("Free to join; posting, voting and the leaderboard are always free.", "Picks lock and are graded automatically from verified results.", "A weekly leaderboard that resets every Monday.", "Duels, community and Tipster Support.", "Optional Puntr Pro with PUNT AI research and deeper analytics.")
  + h("How to refer") + ATTR + h("Your offer") + DISCOUNT
  + h("Social captions") + copies("Caption", [c + " " + AD for c in CAPTIONS[:4]])
  + h("WhatsApp") + copies("Message", [m + " " + AD for m in WHATSAPP[:3]])
  + h("Calls to action") + ul("Join free", "Post your first pick", "Check my record", "Challenge me to a Duel", "Try Pro with my code") + note(RG)),
 doc("Puntr_Product_Overview", "Product Overview", "What members can use today.",
  h("What Puntr is") + p("A community sports prediction platform for South African adults. Football is covered today; other sports are on the roadmap. Puntr does not take bets, set odds or hold betting funds.")
  + h("Features") + FEATURES + h("Taking part") + ol("Join with your email and confirm you are 18 or older.", "Choose a fixture, market and selection before kick-off.", "Your pick locks and is graded after a verified result. If sources disagree it stays pending.", "Your record and the weekly leaderboard update.")
  + h("Puntr Pro, R99 a month") + PRO + h("Pay-As-You-Go") + PACKS + p("Credits pay for AI betslip reads, advanced tipster analytics and PUNT AI. Paying never buys points, ranking or prize eligibility.")
  + h("Get started") + p("Visit puntr.co.za or use an ambassador link.") + note(RG)),
 doc("Puntr_Social_Media_Playbook", "Social Media Copy &amp; Campaign Playbook", "Replace [your link] and [your code] before posting.",
  note("Add &ldquo;Ad&rdquo;, 18+, &ldquo;T&amp;Cs apply&rdquo; and 0800 006 008 to every promotional post, and say that you are an ambassador.")
  + h("Instagram, Facebook, X and community captions") + copies("Caption", CAPTIONS) + h("WhatsApp") + copies("Message", WHATSAPP)
  + h("Short-form video") + copies("Concept", VIDEOS) + h("Community engagement") + copies("Prompt", PROMPTS)
  + h("Referral follow-up") + copies("Message", CONVERT) + h("Direct outreach") + p("Only contact people you know or who have invited contact. Follow up once at most.") + copies("Outreach", OUTREACH)
  + h("By platform") + table(["Platform", "Approach"], ["Instagram", "Story with a link sticker; square post with one clear line"], ["Facebook", "Start a match discussion, then share in a reply where group rules allow"], ["X", "One short line, one link, join the match conversation"], ["WhatsApp", "Personal messages or your own status; no unsolicited broadcasts"], ["Community groups", "Ask the admin first"]) + note(RG)),
 doc("Puntr_Ambassador_Campaign_Brief", "Festive League Campaign Brief", "26 December 2026 to 7 January 2027, and the Mini-Leagues that follow.",
  h("The campaign") + p("The Puntr Festive League is one big public Mini-League for every Puntr member aged 18 or over. It is free to play, with no entry fee and no money. Members make their football picks before kick-off and one table shows who reads the game best.")
  + h("Objectives") + ul("Get adult football fans to join the Festive League through your link.", "Help them make their first picks and come back each week.", "Start a private Mini-League for your own audience that carries on after 7 January.")
  + h("How it works") + ol("Join with your email or Google account and confirm you are 18 or older.", "Make picks before kick-off. They lock and settle from verified results.", "Score 3 points per correct pick, plus 1 for an upset at odds of 2.50 or more. You need 3 settled picks to rank.")
  + h("Key messages") + ul("One league. Every member. 26 December to 7 January.", "Settle the group chat: let the table do the talking.", "Free to play. 18+. Puntr never takes bets.")
  + h("Mini-League rewards") + p("Leagues with at least 4 ranked members unlock weekly PuntPoints bonuses. Verified members can also be entered into the monthly giveaway of one R250 OTT, Takealot or Mr D voucher. Entry is free; the January giveaway needs an approved identity check and at least 15 settled picks in January, in a league where at least 4 members reach 15. Full rules: puntr.co.za/terms#giveaway.")
  + h("Your links") + p("Share the Festive League link from your dashboard. It carries your code, so new and existing members who join through it are counted for you. For your private league, share the league&rsquo;s own invite link.")
  + h("Channels") + p("Instagram, Facebook, TikTok, X, WhatsApp and community groups where promotion is allowed.")
  + h("Targets and reporting") + p("Your campaign targets and live results are on your dashboard. Send us links to your posts so we can verify them.") + MISS
  + h("Responsible promotion") + SAFE + SUPPORT + note(RG)),
]

# --- Graphics -------------------------------------------------------------------------------------------------
def graphic(w, h_, kicker, head, body, cta, code_box=False):
    story = h_ > w * 1.5
    wide = w > h_ * 1.4
    u = w / (1600 if wide else 1080)
    pad = int(80 * u); fs = int((86 if wide else 96) * u)
    box = f'<div style="border-radius:{int(16*u)}px;border:{int(4*u)}px dashed #16A34A;height:{int(150*u)}px;width:{int(620*u)}px;display:flex;align-items:center;padding-left:{int(24*u)}px;font:600 {int(26*u)}px Inter;color:#9ca3af">YOUR CODE</div>' if code_box else ""
    return f"""<body style="margin:0;width:{w}px;height:{h_}px;background:#0D0D0D;color:#fff;font-family:Inter;display:flex;flex-direction:column;justify-content:space-between;padding:{pad}px;box-sizing:border-box;border-top:{int(18*u)}px solid #16A34A">
<img src="{LOGO_DARK}" style="width:{int(300*u)}px;align-self:flex-start">
<div><div style="color:#16A34A;font-weight:700;font-size:{int(30*u)}px;text-transform:uppercase;letter-spacing:2px">{kicker}</div>
<h1 style="font:800 {fs}px/1.08 Montserrat;margin:{int(20*u)}px 0">{head}</h1>
<p style="font-size:{int(34*u)}px;line-height:1.45;color:#e5e7eb;max-width:{int((1200 if wide else 900)*u)}px;margin:0 0 {int(32*u)}px">{body}</p>{box}
<div style="display:inline-block;background:#16A34A;font:700 {int(34*u)}px Montserrat;padding:{int(22*u)}px {int(34*u)}px;margin-top:{int(24*u)}px;border-radius:{int(16*u)}px">{cta}</div></div>
<div style="font-size:{int(22*u)}px;color:#d1d5db;border-top:1px solid #333;padding-top:{int(20*u)}px">Ad &middot; 18+ only &middot; T&amp;Cs apply &middot; Gambling help: 0800 006 008{'<br>' if not wide else ' &middot; '}Puntr is not a bookmaker.</div></body>"""

GRAPHICS = [
 ("Puntr_Instagram_Square", 1080, 1080, "Football predictions", "Predict smarter.<br>Prove it.", "Post your pick before kick-off. It locks and stays on your public record.", "Join free at puntr.co.za"),
 ("Puntr_Instagram_Story", 1080, 1920, "Your call, on record", "Think you read<br>the game?", "Football picks lock at kick-off and are graded from verified results.", "puntr.co.za"),
 ("Puntr_WhatsApp_Promo", 1080, 1080, "Settle the group chat", "Talk is easy.<br>Show the record.", "Wins and losses both stay. Challenge a mate to a Duel.", "Join free at puntr.co.za"),
 ("Puntr_X_Promo", 1600, 900, "Community sports predictions", "Make your call.<br>Keep the receipts.", "Locked picks, a public record and a weekly leaderboard.", "puntr.co.za"),
 ("Puntr_Community_Announcement", 1080, 1080, "Community announcement", "Join our<br>Puntr community", "Football talk with a public record behind it. Free to join.", "puntr.co.za"),
 ("Puntr_Pro_Promo", 1080, 1080, "Puntr Pro &middot; R99 a month", "Look deeper<br>before kick-off.", "PUNT AI football research with sources, advanced tipster analytics, 10 AI betslip reads a day and ad-free browsing.", "puntr.co.za/pricing"),
 ("Puntr_Festive_League_Square", 1080, 1080, "Festive League &middot; 26 Dec &ndash; 7 Jan", "One league.<br>Every member.", "Make your picks before kick-off and see where you rank. Free to play.", "Join with my link"),
 ("Puntr_Festive_League_Story", 1080, 1920, "Festive League &middot; 26 Dec &ndash; 7 Jan", "Your group chat<br>&ldquo;knows ball&rdquo;.<br>Settle it.", "One table for the whole festive season. Free to play, picks lock at kick-off.", "Tap to join free"),
 ("Puntr_Festive_League_WhatsApp", 1080, 1080, "Starts Boxing Day", "Come play<br>the Festive League", "Join me on Puntr from 26 December. Free to play, one table, no arguments.", "Tap my link to join"),
 ("Puntr_Private_League_Invite", 1080, 1080, "My Mini-League", "Think you can<br>beat me?", "Join my private league on Puntr. 3 points for every correct pick.", "Tap my link to join"),
 ("Puntr_Referral_Campaign", 1080, 1080, "25% off your first Pro month", "Join me<br>on Puntr", "New Pro subscribers: R74.25 for month one, then R99 a month. Limited to 100 redemptions.", "puntr.co.za", True),
]

with sync_playwright() as pw:
    browser = pw.chromium.launch(); page = browser.new_page()
    for file, title, body in DOCS:
        page.set_content(f"<!doctype html><meta charset='utf-8'><title>{title}</title><style>{CSS}</style><body>{body}", wait_until="networkidle")
        page.pdf(path=str(OUT / f"{file}.pdf"), format="A4", print_background=True, display_header_footer=True, header_template="<span></span>",
            footer_template='<div style="font:7px Inter,sans-serif;color:#555;width:100%;padding:0 16mm;display:flex;justify-content:space-between"><span>Puntr &middot; 18+ &middot; Gambling help: 0800 006 008</span><span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span></div>')
    for g in GRAPHICS:
        page.set_viewport_size({"width": g[1], "height": g[2]})
        page.set_content("<!doctype html><meta charset='utf-8'>" + graphic(*g[1:]), wait_until="networkidle")
        page.screenshot(path=str(OUT / f"{g[0]}.png"))
        if len(g) > 7:
            r = page.locator("text=YOUR CODE").bounding_box(); print("code box", r)
    browser.close()
