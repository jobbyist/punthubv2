/**
 * More go-live overrides (00:00 SAST, 1 Dec 2026): every string that talks about launch or Founding sign-ups in the
 * future or present tense. Merged with `live-copy.ts` (core overrides) into `LIVE_COPY`. The base locale files keep
 * the pre-launch wording. Strings that stay true after midnight are not repeated here. Keep Afrikaans in step.
 */
type Bundle = Record<string, unknown>;

export const LIVE_COPY_LAUNCH: Record<string, Record<string, Bundle>> = {
  "en-ZA": {
    home: {
      hero: {
        body: "Puntr is a sports prediction community for South African fans, live now and starting with football. Join free and back your call before kick-off. Every pick is <1>timestamped and locked</1>, graded automatically and kept in your <1>public record</1> — wins and losses included. Founding Member sign-ups are now closed; the first 100 members hold a numbered badge.",
      },
      steps: { s2: { body: "Back your call on upcoming matches before kick-off." } },
      board: { empty: "The weekly leaderboard fills up as picks are graded." },
      join: { f6: "Free to join" },
    },
    about: {
      launch: {
        eyebrow: "Puntr is live",
        body: "Puntr launched on 1 December 2026 and Founding Member registration has closed; joining Puntr stays free. The Annual Pass, open to every member until 31 December 2026, is {{pass}} once-off for 12 months of Puntr Pro, compared with {{annual}} at the standard rate of {{monthly}} per month. It starts when Puntr Pro opens on 14 December 2026 and does not renew automatically.",
      },
      points: {
        tipsters: {
          body: "Verified members who win 10 picks in a row unlock Tipster Support, and other members can back them with PuntPoints to get their picks copied the moment they post. Open to everyone; Puntr Pro adds more. Points, not cash.",
        },
      },
    },
    auth: {
      gate: { default: "Create a free account to make your first pick." },
    },
    community: {
      composer: {
        prompt: "Post a pick on an upcoming match",
        locked: "Create a free account to post your first pick.",
      },
      feed: { empty: { new: "No picks yet. Be the first to post one." } },
      tipSupport: {
        body: "Tipster Support is open: win 10 picks in a row and verify your ID to unlock it, or back a tipster with PuntPoints and get their picks copied as they post. Points, not cash; support never changes rankings or pick grading.",
      },
    },
    fixtures: {
      cta: {
        title: "Make your calls",
        body: "Picks lock at kick-off. Every pick is time-stamped on your public record.",
      },
    },
    howitworks: {
      intro:
        "Puntr is open for picks. Every pick is <1>locked at kick-off</1>, graded automatically and kept forever. Puntr does not take bets or handle money.",
      steps: { s1: { b1: "Free to join" } },
    },
    insights: {
      body: "Match previews, form and performance tracking arrive with Puntr Pro on 14 December 2026. Join free and make your picks in the meantime.",
      perks: {
        tipsterSupport: {
          body: "Verified members who win 10 picks in a row unlock Tipster Support, and other members can back them with PuntPoints to get their picks copied as they post. Points have no cash value, can't be withdrawn and never affect rankings.",
        },
      },
    },
    leaderboards: {
      tipSupport: {
        body: "Tipster Support is open: verified members who win 10 picks in a row unlock it, and others can back them with PuntPoints to get their picks copied as they post. Points have no cash value and can't be withdrawn, and support never influences rankings or pick grading. The rules are in the Terms and on the Tipster Support page.",
      },
    },
    rewards: {
      tipSupport: {
        body: "Tipster Support is open: back verified tipsters who won 10 in a row with PuntPoints and get their picks copied as they post. Points are held until earned and refunded for void picks or empty periods. Points have no cash value and can't be withdrawn, and support never affects rankings.",
      },
      soon: {
        body: "Earn PuntPoints for eligible activity and invites, then redeem them for vouchers, sponsored rewards and perks. You can also use PuntPoints to back verified tipsters through Tipster Support. Points have no cash value.",
      },
    },
    intel: {
      gate: {
        tag: "ANNUAL PASS • 20 PLACES",
        body: "See every AI score and consensus pick, then reserve your Annual Pass: 12 months of Puntr Pro for a once-off R299. Free to join, no card needed to reserve.",
        modalTitle: "Reserve your Annual Pass",
        modalBody:
          "Create your free account. Your place on this page will be right here when you close the window.",
      },
    },
    common: {
      cta: { becomeFounding: "Join Puntr free" },
    },
    founding: {
      perks: { f2: "Full access to posting, your record and the weekly leaderboard" },
      steps: {
        s2: {
          body: "Post picks on upcoming football matches before kick-off. Each pick is locked and cannot be edited or deleted.",
        },
        s3: { body: "Picks are graded automatically, so your record speaks for you." },
      },
      faq: {
        a3: "Puntr went live at midnight on 1 December 2026 (Tuesday, South African time) and Founding Member sign-ups closed at that moment. Puntr Pro, Pay-As-You-Go credits and the AI features open on 14 December 2026.",
      },
      marqueePick:
        "You backed {{team}} in the {{matchup}}. Join below to make calls like this on your public record.",
      marqueePickDraw:
        "You backed a draw in the {{matchup}}. Join below to make calls like this on your public record.",
      dates: { open: "Founding sign-ups closed", launch: "Puntr launched" },
    },
    feedback: {
      signIn: "Sign in to take the Founding Member survey.",
    },
    sports: {
      cta: { join: "Join Puntr free" },
      whenBody:
        "{{name}} is planned for week {{weeks}} after launch (Puntr launched on {{launch}}). A sport only switches on once its fixture data and automatic grading are working, so the date can move. The roadmap always shows the current status.",
    },
    roadmap: {
      intro:
        "Puntr launched with football (soccer) on {{launch}}. Here's the order the other sports join, with target weeks counted from launch. This page updates itself: a sport only shows as live once its fixtures are on Puntr.",
    },
    practice: {
      title: "Try Puntr in Practice Mode.",
    },
    predictions: {
      gate: {
        label: "Create a free account to post picks and build your public record.",
        values: "Create a free account to see odds and confidence.",
      },
    },
  },
  af: {
    home: {
      hero: {
        body: "Puntr is 'n sportvoorspellingsgemeenskap vir Suid-Afrikaanse aanhangers, nou regstreeks en met sokker eerste. Sluit gratis aan en staan voor die afskop by jou voorspelling. Elke keuse kry 'n <1>tydstempel en word gesluit</1>, word outomaties gegradeer en in jou <1>openbare rekord</1> bewaar — oorwinnings en verliese ingesluit. Registrasie vir stigterslede is nou gesluit; die eerste 100 lede hou 'n genommerde kenteken.",
      },
      steps: { s2: { body: "Staan voor die afskop by jou voorspelling op komende wedstryde." } },
      board: { empty: "Die weeklikse ranglys vul aan namate keuses gegradeer word." },
      join: { f6: "Gratis om aan te sluit" },
    },
    about: {
      launch: {
        eyebrow: "Puntr is regstreeks",
        body: "Puntr is op 1 Desember 2026 bekendgestel en registrasie as stigterslid het gesluit; aansluiting by Puntr bly gratis. Die Jaarpas, oop vir elke lid tot 31 Desember 2026, is eenmalig {{pass}} vir 12 maande se Puntr Pro, vergeleke met {{annual}} teen die standaardtarief van {{monthly}} per maand. Dit begin wanneer Puntr Pro op 14 Desember 2026 oopgaan en hernu nie outomaties nie.",
      },
      points: {
        tipsters: {
          body: "Geverifieerde lede wat 10 keuses op 'n ry wen, ontsluit tipgewer-ondersteuning, en ander lede kan hulle met PuntPoints ondersteun om hul keuses te kopieer sodra hulle dit plaas. Oop vir almal; Puntr Pro voeg meer by. Punte, nie kontant nie.",
        },
      },
    },
    auth: {
      gate: { default: "Skep 'n gratis rekening om jou eerste keuse te maak." },
    },
    community: {
      composer: {
        prompt: "Plaas 'n keuse op 'n komende wedstryd",
        locked: "Skep 'n gratis rekening om jou eerste keuse te plaas.",
      },
      feed: { empty: { new: "Nog geen keuses nie. Wees die eerste om een te plaas." } },
      tipSupport: {
        body: "Tipgewer-ondersteuning is oop: wen 10 keuses op 'n ry en verifieer jou ID om dit te ontsluit, of ondersteun 'n tipgewer met PuntPoints en kry hul keuses gekopieer soos hulle plaas. Punte, nie kontant nie; ondersteuning verander nooit ranglyste of die gradering van keuses nie.",
      },
    },
    fixtures: {
      cta: {
        title: "Maak jou voorspellings",
        body: "Keuses sluit by afskop. Elke keuse kry 'n tydstempel op jou openbare rekord.",
      },
    },
    howitworks: {
      intro:
        "Puntr is oop vir keuses. Elke keuse word <1>met die afskop gesluit</1>, outomaties gegradeer en vir altyd bewaar. Puntr neem nie weddenskappe nie en hanteer nie geld nie.",
      steps: { s1: { b1: "Gratis om aan te sluit" } },
    },
    insights: {
      body: "Wedstrydvoorskoue, vorm- en prestasienasporing kom met Puntr Pro op 14 Desember 2026. Sluit gratis aan en maak intussen jou keuses.",
      perks: {
        tipsterSupport: {
          body: "Geverifieerde lede wat 10 keuses op 'n ry wen, ontsluit tipgewer-ondersteuning, en ander lede kan hulle met PuntPoints ondersteun om hul keuses te kopieer soos hulle plaas. Punte het geen kontantwaarde nie, kan nie onttrek word nie en beïnvloed nooit ranglyste nie.",
        },
      },
    },
    leaderboards: {
      tipSupport: {
        body: "Tipgewer-ondersteuning is oop: geverifieerde lede wat 10 keuses op 'n ry wen, ontsluit dit, en ander kan hulle met PuntPoints ondersteun om hul keuses te kopieer soos hulle plaas. Punte het geen kontantwaarde nie en kan nie onttrek word nie, en ondersteuning beïnvloed nooit ranglyste of die gradering van keuses nie. Die reëls is in die Bepalings en op die Tipgewer-ondersteuning-bladsy.",
      },
    },
    rewards: {
      tipSupport: {
        body: "Tipgewer-ondersteuning is oop: ondersteun geverifieerde tipgewers wat 10 op 'n ry gewen het met PuntPoints en kry hul keuses gekopieer soos hulle plaas. Punte word weerhou totdat dit verdien is en terugbetaal vir ongeldige keuses of leë tydperke. Punte het geen kontantwaarde nie en kan nie onttrek word nie, en ondersteuning beïnvloed nooit posisies nie.",
      },
      soon: {
        body: "Verdien PuntPoints vir kwalifiserende bedrywigheid en uitnodigings, en ruil dit dan in vir koopbewyse, geborgde belonings en voordele. Jy kan PuntPoints ook gebruik om geverifieerde tipgewers deur tipgewer-ondersteuning te ondersteun. Punte het geen kontantwaarde nie.",
      },
    },
    intel: {
      gate: {
        tag: "JAARPAS • 20 PLEKKE",
        body: "Sien elke KI-telling en konsensuskeuse, en bespreek dan jou Jaarpas: 12 maande se Puntr Pro vir 'n eenmalige R299. Gratis om aan te sluit, geen kaart nodig om te bespreek nie.",
        modalTitle: "Bespreek jou Jaarpas",
        modalBody:
          "Skep jou gratis rekening. Jou plek op hierdie bladsy wag hier wanneer jy die venster toemaak.",
      },
    },
    common: {
      cta: { becomeFounding: "Sluit gratis by Puntr aan" },
    },
    founding: {
      perks: { f2: "Volle toegang tot voorspellings, jou rekord en die weeklikse ranglys" },
      steps: {
        s2: {
          body: "Plaas keuses op komende sokkerwedstryde voor die afskop. Elke keuse word gesluit en kan nie gewysig of geskrap word nie.",
        },
        s3: { body: "Keuses word outomaties gegradeer, sodat jou rekord vir jou praat." },
      },
      faq: {
        a3: "Puntr het om middernag op 1 Desember 2026 (Dinsdag, Suid-Afrikaanse tyd) regstreeks gegaan en registrasie vir stigterslede het op daardie oomblik gesluit. Puntr Pro, Betaal-soos-jy-gaan-krediete en die KI-kenmerke gaan op 14 Desember 2026 oop.",
      },
      marqueePick:
        "Jy het {{team}} in die {{matchup}} gesteun. Sluit hieronder aan om sulke keuses op jou openbare rekord te maak.",
      marqueePickDraw:
        "Jy het gelykop in die {{matchup}} gekies. Sluit hieronder aan om sulke keuses op jou openbare rekord te maak.",
      dates: { open: "Stigtersregistrasie gesluit", launch: "Puntr is bekendgestel" },
    },
    feedback: {
      signIn: "Teken aan om die stigterslid-opname te voltooi.",
    },
    sports: {
      cta: { join: "Sluit gratis by Puntr aan" },
      whenBody:
        "{{name}} word vir week {{weeks}} ná die bekendstelling beplan (Puntr is op {{launch}} bekendgestel). 'n Sport word eers aangeskakel sodra sy wedstryddata en outomatiese gradering werk, dus kan die datum skuif. Die padkaart wys altyd die huidige status.",
    },
    roadmap: {
      intro:
        "Puntr is op {{launch}} met sokker bekendgestel. Hier is die volgorde waarin die ander sportsoorte aansluit, met teikenweke van die bekendstelling af getel. Hierdie bladsy werk homself by: 'n sport wys eers as regstreeks sodra sy wedstryde op Puntr is.",
    },
    practice: {
      title: "Probeer Puntr in Oefenmodus.",
    },
    predictions: {
      gate: {
        label: "Skep 'n gratis rekening om keuses te plaas en jou openbare rekord te bou.",
        values: "Skep 'n gratis rekening om pryse en vertroue te sien.",
      },
    },
  },
};
