-- Owner rule (19 Dec 2026): no Mini-League copy or comms may say there are no prizes, because Mini-League
-- members can win the monthly voucher giveaway. Stored articles and email drafts are reworded here; the slugs of
-- published articles do not change. The PSL Season League does not count for the giveaway, so its copy only
-- drops the "no prize" wording and claims nothing about the giveaway.

-- Published: Betway Premiership hub article (PSL Season League does not count for the giveaway).
update public.newsroom_articles
   set body = replace(body, 'There is no prize and no money, and it doesn''t count towards your 3 Mini-Leagues.',
                            'It is free to play with no money involved, and it doesn''t count towards your 3 Mini-Leagues.'),
       updated_at = now()
 where slug = 'betway-premiership-hub' and body like '%There is no prize and no money%';

-- Published: Mini-Leagues are here.
update public.newsroom_articles
   set body = replace(body, 'There is no entry fee, no prize and no money in a league.',
                            'There is no entry fee and no money in a league, and verified members can be entered into the [monthly voucher giveaway](/terms#giveaway). 18+. T&Cs apply.'),
       updated_at = now()
 where slug = 'mini-leagues-are-here' and body like '%no entry fee, no prize and no money%';

-- Drafts and scheduled articles: Simple score, bigger leagues for offices (attorney is still checking whether
-- Simple score leagues count for the giveaway, so these only drop the wording).
update public.newsroom_articles
   set body = replace(body, 'Mini-Leagues are free, with no entry fee, no stakes, no prizes and no money.',
                            'Mini-Leagues are free, with no entry fee, no stakes and no money.'),
       updated_at = now()
 where slug in ('simple-score-mini-leagues', 'bigger-mini-leagues-office')
   and body like '%no stakes, no prizes and no money%';

-- Draft: Festive League and January giveaway article (new prize, no "no prize").
update public.newsroom_articles
   set excerpt = 'Join the free Festive League from 26 December to 7 January. In January, verified members in leagues of 4 or more are entered into a free draw for a R250 OTT, Takealot or Mr D voucher, and bigger leagues get more entries. 18+. T&Cs apply.',
       seo_description = 'Join the free Festive League, then get your mates into a Mini-League for the January draw: a R250 OTT, Takealot or Mr D voucher. 18+.',
       body = replace(replace(replace(body,
         '![The Puntr Festive League runs from 26 December to 7 January, free for every member, with no prize](/newsroom/sections/festive-1.png)',
         '![The Puntr Festive League runs from 26 December to 7 January, free to play for every member, with no money involved](/newsroom/sections/festive-1.png)'),
         'It is free and there is no prize: join, make your picks and see where you rank against everyone.',
         'It is free to play: join, make your picks and see where you rank against everyone. Your January picks in the Festive League also count towards the January giveaway below.'),
         'In January we are giving away an OTT voucher worth up to R250, funded by Puntr. Entry is free and automatic if you qualify:',
         'In January we are giving away a R250 voucher, funded by Puntr, and the winner picks OTT, Takealot or Mr D. Entry is free and automatic if you qualify:'),
       updated_at = now()
 where slug = 'festive-league-and-january-giveaway' and status <> 'PUBLISHED';
update public.newsroom_articles
   set body = replace(body,
         '![To qualify for the January OTT voucher draw: be 18 or older and verified, in a league of 4 or more, with 15 settled picks](/newsroom/sections/festive-2.png)',
         '![To qualify for the January voucher draw (a R250 OTT, Takealot or Mr D voucher, the winner picks): be 18 or older and verified, in a league of 4 or more, with 15 settled picks](/newsroom/sections/festive-2.png)'),
       updated_at = now()
 where slug = 'festive-league-and-january-giveaway' and status <> 'PUBLISHED';

-- Email drafts.
update public.marketing_email_campaigns
   set content = replace(content, 'Mini-Leagues are free, for members aged 18 and over, with no prizes and no money.',
                                  'Mini-Leagues are free for members aged 18 and over, with no money involved. Verified members can also be entered into the monthly voucher giveaway.'),
       updated_at = now()
 where name = 'Release: Mini-Leagues are here' and status = 'draft';

update public.marketing_email_campaigns
   set content = replace(content, 'Mini-Leagues are free, with no stakes, no prizes and no money.',
                                  'Mini-Leagues are free, with no stakes and no money.'),
       updated_at = now()
 where name in ('Simple score Mini-Leagues', 'Bigger Mini-Leagues for offices') and status = 'draft';

update public.marketing_email_campaigns
   set content = concat_ws(E'\n\n',
         'The Puntr Festive League runs from 26 December to 7 January. It is free to play and open to every member: make your picks and see where you rank.',
         '![The Puntr Festive League runs from 26 December to 7 January, free to play for every member, with no money involved](/newsroom/sections/festive-1.png)',
         'In January there is more. We are giving away a R250 voucher, funded by Puntr, in a free draw for verified members in Mini-Leagues, and the winner picks OTT, Takealot or Mr D. The bigger your league, the more entries each member gets.',
         '![To qualify for the January voucher draw (a R250 OTT, Takealot or Mr D voucher, the winner picks): be 18 or older and verified, in a league of 4 or more, with 15 settled picks](/newsroom/sections/festive-2.png)',
         '**How to qualify**',
         '• Be 18 or older and have a verified identity on Puntr.',
         '• Be in a Mini-League with at least 4 qualifying members.',
         '• Make at least 15 settled picks in January.',
         'Entry is free and no purchase is needed. 18+ only. T&Cs apply. Puntr never takes bets. National Responsible Gambling Programme helpline: 0800 006 008.'),
       updated_at = now()
 where id = '24e03692-bf5f-4f05-8cfb-1599c7a101ea' and status = 'draft';
