/**
 * Afrikaans translation of /terms. The English route file is the version that applies; keep this in step with it
 * (Admin > Translations marks the review stale when either file changes). Version shown: see the date line below.
 */
import { AppShell, PageHeading } from "@/components/layout/app-shell";
import { LegalTranslationNotice } from "@/components/legal-translation-notice";
import { Separator } from "@/components/ui/separator";

const P = "mb-3 leading-relaxed text-muted-foreground";
const PL = "leading-relaxed text-muted-foreground";
const UL = "mb-3 ml-5 list-disc space-y-1 text-muted-foreground";
const H = "mb-3 text-xl font-semibold";

export function TermsAf() {
  return (
    <AppShell>
      <PageHeading
        art="shield"
        title="Bepalings en voorwaardes"
        subtitle="Hierdie bepalings verduidelik hoe Puntr werk, wat jy van die platform kan verwag en wat ons van lede verwag."
      />
      <LegalTranslationNotice />

      <div className="card-surface p-6 sm:p-8">
        <div className="prose prose-sm max-w-none">
          <p className="text-sm text-muted-foreground">
            <strong>Laas bygewerk:</strong> 28 Desember 2026 (weergawes
            2026-12-28-messages-and-points, 2026-12-28-fantasy-arena-credits,
            2026-12-28-fantasy-arena-story, 2026-12-25-fantasy-arena-pilot,
            2026-12-28-fantasy-arena-open, 2026-12-26-fantasy-arena-sports,
            2026-12-25-delete-league, 2026-12-25-fantasy-arena-groups, 2026-12-24-punt-ai-140,
            2026-12-24-puntr-odds en 2026-12-24-fantasy-arena). Bepalings buite hierdie
            markdatabekendmaking wag nog op hersiening deur 'n prokureur.
          </p>

          <Separator className="my-6" />

          <section className="mb-8">
            <h2 className={H}>1. Inleiding</h2>
            <p className={P}>
              Welkom by Puntr South Africa ("Puntr"), 'n platform wat deur Gravitas Industries (Pty)
              Ltd (CK No.: 2024/596436/07), 'n maatskappy wat in Suid-Afrika geregistreer is
              ("Gravitas"), bedryf word. In hierdie Bepalings verwys "ons" en "ons s'n" na Gravitas,
              die operateur van Puntr. Hierdie bepalings en voorwaardes ("Bepalings") beheer jou
              toegang tot en gebruik van die Puntr-platform, -webwerf, -mobiele toepassings en
              verwante dienste (gesamentlik die "Diens").
            </p>
            <p className={PL}>
              Deur ons Diens te gebruik of toegang daartoe te verkry, stem jy in om deur hierdie
              Bepalings gebind te word. As jy nie met enige deel van hierdie Bepalings saamstem nie,
              mag jy nie ons Diens gebruik nie.
            </p>
          </section>

          <section className="mb-8">
            <h2 className={H}>2. Geskiktheid en ouderdomsbeperkings</h2>
            <p className={P}>
              Jy moet ten minste 18 jaar oud wees om Puntr te gebruik. Deur ons Diens te gebruik,
              verklaar en waarborg jy dat jy wettig oud genoeg is om 'n bindende kontrak met Puntr
              aan te gaan en aan alle geskiktheidsvereistes voldoen.
            </p>
            <p className={PL}>
              <strong>Niemand onder 18 nie:</strong> Puntr verbied dobbelary deur persone onder die
              ouderdom van 18 streng. Ons bevorder verantwoordelike dobbelary en voldoen aan alle
              Suid-Afrikaanse dobbelregulasies.
            </p>
          </section>

          <section className="mb-8">
            <h2 className={H}>3. Rekeningregistrasie</h2>
            <p className={P}>
              Om toegang tot sekere funksies van die Diens te kry, moet jy 'n rekening skep. Wanneer
              jy 'n rekening skep, stem jy in om:
            </p>
            <ul className={UL}>
              <li>Akkurate, huidige en volledige inligting te verskaf</li>
              <li>Jou rekeninginligting by te hou en dit dadelik by te werk</li>
              <li>
                'n Gebruikersnaam te kies (dit is openbaar) en jou aantekenmetode, soos jou wagwoord
                of e-pos, veilig te hou. Ons beveel aan dat jy jou e-pos bevestig en
                tweefaktor-aantekening aanskakel
              </li>
              <li>Die sekuriteit van jou rekeningbewyse te handhaaf</li>
              <li>
                Ons onmiddellik in kennis te stel van enige ongemagtigde toegang of sekuriteitsbreuk
              </li>
              <li>
                Verantwoordelikheid te aanvaar vir alle bedrywighede wat onder jou rekening
                plaasvind
              </li>
            </ul>
            <p className={PL}>
              Jy mag nie 'n ander persoon se rekening sonder toestemming gebruik of meer as een
              rekening skep nie.
            </p>
          </section>

          <section className="mb-8">
            <h2 className={H}>4. Platformdienste</h2>
            <p className={P}>
              Puntr is 'n gemeenskapsplatform waar lede voorspellings oor sokkerwedstryde plaas.
              Basketbal, rugby, perdewedrenne, gevegsport (boks en MMA), atletiek, krieket en tennis
              word vir ná die bekendstelling beplan en is nie beskikbaar totdat dit op die webwerf
              verskyn nie. Die teikendatums op ons padkaart (/roadmap) is planne, nie verbintenisse
              nie, en kan verander. Dit bied:
            </p>
            <ul className={UL}>
              <li>
                Voorspellings wat met die afskop sluit en op 'n openbare rekord gehou word. Om te
                plaas, is 'n bevestigde e-posadres nodig
              </li>
              <li>Outomatiese gradering van afgehandelde voorspellings en 'n weeklikse ranglys</li>
              <li>'n Bladsy om na te gaan dat 'n voorspelling nie verander is nie (/verify)</li>
              <li>
                Stigterslidmaatskap: registrasie het op 1 Desember 2026 gesluit. Lede wat as
                stigterslede aangesluit het, behou hul genommerde stigterskenteken en die
                stigterslidvoordele in hierdie Bepalings
              </li>
              <li>
                'n Beperkte aanbod vir die Jaarpas: die eerste 20 lede wat dit voor 31 Desember 2026
                bespreek, kry 12 maande se Puntr Pro vir 'n eenmalige R299, getel vanaf 14 Desember
                2026 (Pro word aangeskakel sodra betaling ontvang is, op sy vroegste vanaf 1
                Desember 2026, sonder ekstra koste), sonder outomatiese hernuwing. Bespreking is
                gratis op Puntr. Ons e-pos 'n veilige PayFast-betaalskakel; betaling moet binne 48
                uur voltooi word, anders verval die bespreking en word die plek vrygestel. Die
                jaarpas word eers bevestig nadat betaling ontvang is. 'n Jaarpas wat vanaf 25
                Desember 2026 bespreek word, sluit 50 krediete per maand vir PUNT AI en vir volle
                Story Mode-episodes en Face-Off-inskrywings in; daarna gebruik elke gebruik
                betaal-soos-jy-gaan-krediete. Passe wat voor daardie datum geskep is, behou die hoër
                PUNT AI-limiete waarmee dit verkoop is. Alle ander Pro-funksies is nie beperk nie
                [attorney review]. Terugbetalings word op die Terugbetalings-bladsy gedek.
                Suksesvolle verwysings kan 10–30% herhalende kommissie op kwalifiserende Puntr
                Pro-intekeninkomste verdien ingevolge die afsonderlike verwysingsprogram se
                voorwaardes. Kommissie is nie gebaseer op boekmakerdeposito's, insette, verliese of
                winste nie.
              </li>
              <li>
                Betaal-soos-jy-gaan-kredietpakke en maandelikse Puntr Pro is deur PayFast te koop.
                Vanaf 4 Desember 2026 kan krediete gebruik word sodra PayFast die betaling bevestig:
                3 krediete vir 'n suksesvolle KI-strokielesing, of 2 krediete om een tipster se
                gevorderde ontledings tot middernag (Suid-Afrikaanse tyd) oop te maak. Puntr Pro
                word gehef vanaf die dag wat jy inteken en sluit 150 krediete per maand vir PUNT AI
                en vir volle Story Mode-episodes en Face-Off-inskrywings (sien afdeling 10),
                gevorderde tipster-ontledings, advertensievrye blaai, 'n Pro-kenteken op jou
                openbare profiel en Tipster Support-ekstras in. Ontledings beskryf slegs vorige
                keuses. Krediete en Pro word net verkoop aan bevestigde 18+-rekeninge sonder 'n
                aktiewe verbod, opskorting of breek [attorney review]. Stigterslede ontvang 30
                betaal-soos-jy-gaan-krediete op die 1ste van elke maand om 00:00 SAST, vanaf 1
                Desember 2026. Toegekende krediete is nie aankope nie, het geen kontantwaarde nie,
                kan nie na ander lede gestuur word nie en kan op dieselfde kenmerke as gekoopte
                krediete gebruik word [attorney review: vervaldatum en einddatum van die maandelikse
                toekenning is nie vasgestel nie].
              </li>
              <li>
                'n R500 OTT-bewystrekking (drie wenners) wat om 23:59 SAST op 14 Desember 2026
                gesluit het. Volgens die reëls was minstens drie geldige inskrywings nodig; dit het
                nie daardie getal gehaal nie, so geen trekking is gehou nie, geen wenners is gekies
                nie en geen pryse is toegeken nie. Die trekking is uitgefaseer en sal nie weer
                oopgemaak word nie [attorney review].
              </li>
              <li>Opvoedkundige inhoud en hulpbronne oor wed</li>
              <li>Skakels na weddenskapsvennote, gemerk &quot;Advertensie&quot;</li>
            </ul>
            <p className={PL}>
              <strong>Belangrik:</strong> Puntr is nie 'n boekmaker nie. Ons aanvaar nie
              weddenskappe direk nie. Alle weddenskapstransaksies vind deur derdeparty-wedoperateurs
              plaas, nie deur Puntr nie. Wanneer jy 'n weddenskap deur 'n gekoppelde platform plaas,
              is jy onderhewig aan daardie platform se bepalings en voorwaardes.
            </p>
            <p className="mt-3 leading-relaxed text-muted-foreground">
              <strong>Pryse op voorspellings:</strong> Puntr bepaal die prys van elke
              sokkervoorspelling, en jy kan nie jou eie prys intik nie. Die pryse kom van openbare
              Polymarket-pryse waar 'n wedstryd genoeg aktiwiteit daar het, en andersins van Puntr
              se eie model, wat vorige uitslae gebruik. Betway Premiership-wedstryde gebruik altyd
              Puntr se eie model. Die prys staan vas wanneer jy die voorspelling sluit. As jy 'n
              foto van jou boekmakerstrokie oplaai en Puntr die pryse daarop lees, word daardie
              pryse gebruik, tensy hulle meer as 15% bo Puntr se prys is; dan word Puntr se prys
              gebruik. As 'n mark nog geen prys het nie, kan jy nie daardie voorspelling maak nie.
              Die pryse is net om jou rekord by te hou. Dit is 'n skatting, kan van 'n boekmaker s'n
              verskil, en is nie 'n aanbod van Puntr, Polymarket of enige boekmaker nie.
              Voorspellings van voor hierdie verandering behou die pryse wat die lid ingevoer het,
              en sommige is as &quot;pryse ongeverifieer&quot; gemerk. Moenie 'n strokie oplaai wat
              verander is nie: ons kan die voorspelling van ranglyste verwyder en ingevolge afdeling
              11 optree [attorney review].
            </p>
            <p className="mt-3 leading-relaxed text-muted-foreground">
              <strong>Fantasy Arena (vanaf 28 Desember 2026 oop vir elke lid):</strong> &apos;n
              gratis speletjie met uitgedinkte klubs en spelers, in sokker, rugby en basketbal. Jy
              kan &apos;n sport speel sodra ons dit in die Arena oopmaak, en totdat die Arena vir
              almal oopmaak, kan net lede speel wat ons vroeg toegang gegee het. Jy moet 18 of ouer
              wees en nie op &apos;n breek, opgeskort of verban wees nie. Die daaglikse rondes,
              sprints en bekers het geen toegangsgeld, inset, kontant of prys nie. &apos;n Mini-Liga
              kan ook Arena-kop-aan-kop-wedstryde tussen sy lede wys: dit is gratis en tel nie vir
              die maandelikse geskenkbewysweggee in afdeling 6 nie. Niks waarvoor jy op Puntr
              betaal, gee &apos;n voordeel in die speletjie nie. Wedstryde word deur Puntr se eie
              sagteware gesimuleer en is nie werklike gebeure of werklike ligas nie. Die begroting
              is &apos;n spelgetal, nie geld nie. Arena Points rangskik spanne binne Fantasy Arena,
              apart vir elke sport. Jy kan dit ook binne die speletjie gebruik: om jou speler in
              Story Mode te verbeter en, sodra ruilkaarte oop is, om kaarte te ontsluit. As jy dit
              gebruik, verlaag dit nooit jou plek op &apos;n tabel nie. Dit is nie PuntPoints nie,
              het geen kontantwaarde nie, en kan nie gekoop, na &apos;n ander lid gestuur of vir
              geld, krediete of PuntPoints omgeruil word nie. Plekke kan gevul word deur spanne wat
              die speletjie self bestuur, altyd gemerk as &quot;Arena-span&quot;. Ons kan die reëls,
              datums of pryse in die speletjie verander, dit staak, &apos;n ronde afstel,
              toetsuitslae uitvee, uitslae regstel, of dit sluit. Ons kan &apos;n span verwyder of
              &apos;n lid uit die speletjie hou as hulle dit misbruik, en ons sê vir hulle hoekom.
              Wanneer ons &apos;n uitslag regstel, sien spelers wat verander het en hoekom. Jy kan
              &apos;n klaar ronde waarin jy gespeel het, vir sewe dae rapporteer [attorney review].
            </p>
            <p className={P}>
              <strong>Story Mode (binne Fantasy Arena):</strong> elke episode het &apos;n gratis
              weergawe met die hele storie, elke keuse en dieselfde belonings binne die speletjie,
              en &apos;n volle weergawe met stemme en &apos;n strokiesprent wat jy kan stoor. Die
              volle weergawe kos krediete, vyf toe hierdie geskryf is, wat gewys word voordat jy
              bevestig. Jy betaal een keer per episode en kan dit dan oorspeel so dikwels as jy wil
              terwyl dit op Puntr is. As jy halfpad na die volle weergawe oorskakel, behou jy jou
              plek. Betaling verander nie jou wedstryduitslag of wat jy verdien nie. Die storie, sy
              klubs en sy mense is uitgedink [attorney review].
            </p>
            <p className={P}>
              <strong>Face-Off (binne Fantasy Arena):</strong> twee lede speel een kort wedstryd
              teen mekaar: ses oomblikke, en elkeen maak sy of haar keuse in die geheim. Oefening
              teen die speletjie is gratis. Elke lid begin met gratis inskrywings, drie toe hierdie
              geskryf is. Daarna kos elke lid se inskrywing krediete, een toe hierdie geskryf is,
              wat altyd gewys word voordat jy bevestig. &apos;n Inskrywing betaal om die wedstryd te
              speel. Dit is nie &apos;n inset nie: niks word daarmee gewen of verloor nie, en die
              wenner kry geen krediete, PuntPoints, Arena Points of geld nie. Ons gee inskrywings
              terug as niemand die uitdaging binne 24 uur aanvaar nie, dit geweier word, of jy dit
              kanselleer voordat dit aanvaar word; as nie een van die spelers &apos;n keuse maak
              nie; as ons die wedstryd kanselleer; of as een van die spelers &apos;n breek begin,
              verban word of hul rekening sluit voordat die wedstryd klaar is. &apos;n Inskrywing
              kom terug as die gratis inskrywing of die krediete wat jy gebruik het. Ons gee nie
              &apos;n inskrywing terug omdat jy verloor of ophou speel het nie. As jy &apos;n keuse
              mis, maak die speletjie een lukraak vir jou. As jy twee keuses ná mekaar mis, eindig
              die wedstryd as &apos;n nederlaag, of gelykop as albei spelers dit doen. Jy kan
              uitdagings afskakel, en niemand wat jy in Boodskappe geblokkeer het, kan jou uitdaag
              nie [attorney review].
            </p>
            <p className={P}>
              <strong>Ruilkaarte (binne Fantasy Arena, sodra ons dit oopmaak):</strong> &apos;n
              kaart is &apos;n genommerde digitale prent van &apos;n uitgedinkte speler. Jy ontsluit
              dit met Arena Points uit daaglikse rondes in daardie speler se sport, nooit met geld
              of krediete nie. Die prys in Arena Points en hoeveel gemaak word, word gewys voordat
              jy bevestig, jy kan een van elke kaart hê, en jy kan nie &apos;n ontsluiting ongedaan
              maak nie. Terwyl daardie speler in jou vyf is, voeg die kaart &apos;n klein deel by
              die punte wat die speler in daaglikse rondes vir jou kry, 5% toe hierdie geskryf is.
              Een kaart tel per vyf, en kaarte tel nie in sprints, bekers, Story Mode of Face-Off
              nie. &apos;n Kaart het geen kontantwaarde nie, is nie &apos;n belegging nie en is nie
              PuntPoints nie. Kaarte kan nie gekoop, verkoop, geruil of aan &apos;n ander lid gegee
              word nie. As ons dit later oopmaak, sal dit sy eie reëls hê, wat eers gepubliseer
              word. Jy mag &apos;n kaart binne Puntr gebruik, maar die kunswerk bly ons s&apos;n, so
              moet dit asseblief nie kopieer of aangee nie. Ons kan pryse, die voordeel of hoeveel
              gemaak word, verander vir rondes wat nog nie begin het nie, &apos;n fout regstel, of
              &apos;n kaart terugneem wat deur misbruik verkry is. Ons sê vir jou hoekom en gee die
              Arena Points terug wat jy betaal het. As jy jou rekening sluit, word jou kaarte
              geskrap en kan hul nommers na iemand anders gaan [attorney review].
            </p>
          </section>

          <section className="mb-8">
            <h2 className={H}>5. Betalings en derdeparty-dienste</h2>
            <p className={P}>
              <strong>Betalingsverwerking:</strong> Betalings vir betaalde Puntr-funksies word tans
              deur PayFast by Network verwerk. Wanneer jy kies om te betaal, kan jy na PayFast se
              gehoste betaalblad herlei word. PayFast ontvang en verwerk jou betalingsbewyse direk.
              Puntr ontvang die bestelling- of intekeningverwysing, transaksieverwysing, bedrag,
              betalingstatus en toepaslike datums om die gekoopte diens te lewer, transaksies te
              rekonsilieer en ondersteuning te bied. Ons sien of stoor nie jou volle kaart- of
              bankbesonderhede nie. Puntr Pro word maandeliks deur PayFast gehef totdat jy
              kanselleer, wat jy in jou Beursie kan doen; kredietpakke is eenmalige betalings. Die
              Jaarpas is 'n eenmalige R299-betaling; om dit op Puntr te bespreek is gratis en die
              veilige PayFast-skakel word per e-pos gestuur.
            </p>
            <p className={P}>
              <strong>Betaalmetodes:</strong> PayFast by Network is die huidige betaalopsie. Ozow
              word beplan, maar is nog nie geïntegreer of by betaalpunt beskikbaar nie. Ons sal
              hierdie Voorwaardes en ons Privaatheidskennisgewing bywerk voordat Ozow geaktiveer
              word. PayFast se eie voorwaardes en privaatheidskennisgewing geld ook vir die
              betalingsverwerking wat dit uitvoer.
            </p>
            <p className={P}>
              <strong>Derdepartydienste:</strong> As jy 'n skakel na 'n boekmaker of kleinhandelaar
              volg, is jy onderhewig aan daardie maatskappy se bepalings, privaatheidsbeleid en
              betalingsvoorwaardes. Puntr is nie verantwoordelik vir hul praktyke, beleide of
              dienste nie. Puntr aanvaar nie weddenskappe nie, hou nie weddenskapsgeld nie en
              hanteer nie boekmakerwinste nie.
            </p>
            <p className={PL}>
              <strong>Geaffilieerde verhoudings:</strong> Puntr kan 'n kommissie verdien wanneer jy
              'n skakel gemerk &quot;Advertensie&quot; gebruik. Skakels is gemerk, en dit verander
              nie wat jy in die rekords sien nie. &apos;n Vennoot verskyn eers nadat ons sy lisensie
              nagegaan en aangeteken het. Sommige vennote het net &apos;n buitelandse lisensie en is
              nie op die Nasionale Dobbelraad se register nie: die bladsy oor geaffilieerde skakels
              noem hulle, en hul profiel en elke advertensie vir hulle sê dit [attorney review].
            </p>
          </section>

          <section className="mb-8">
            <h2 className={H}>6. PuntPoints en belonings</h2>
            <p className={P}>
              PuntPoints is 'n lojaliteitskema vir aktiewe lede. Jy verdien dit vir bedrywigheid,
              soos om jou e-pos te bevestig, voorspellings te plaas, 'n voorspelling wat afgehandel
              word en om vriende uit te nooi, nooit vir wen nie en nooit vir die spandeer van geld
              nie. Wat punte verdien, hoeveel en enige daaglikse of maandelikse limiete word op die
              Belonings-bladsy gewys en kan verander. [attorney review]
            </p>
            <p className={P}>
              Begin-take op jou rekeningbladsy gee eenmalige PuntPoints vir stappe soos om jou e-pos
              te bevestig, tweestap-verifikasie aan te skakel, jou profiel te voltooi, jou
              identiteit te verifieer, by Puntr se WhatsApp- of Telegram-gemeenskap aan te sluit,
              opdaterings aan te skakel, die toep te installeer en 'n vriend uit te nooi. Elke taak
              betaal een keer per rekening en eers nadat dit nagegaan is: deur ons stelsels, deur
              jou toestel, of (vir gemeenskapsgroepe) deur ons span wat die naam opsoek wat jy vir
              ons gee. Om Puntr se sosialemediabladsye te volg of daarvan te hou, verdien nooit
              punte nie. Punte vir die aanskakel van opdaterings bly as jy dit later afskakel; jy
              hoef nooit bemarking aan te hou om jou punte te behou nie. Ons kan taakpunte wat met
              vals gebruikersname, meer as een rekening of ander misbruik verkry is, weier of
              terugtrek, en ons kan die take en punte verander. [attorney review]
            </p>
            <p className={P}>
              Oefenmodus gebruik 'n fiktiewe liga met versinde spanne, uitslae en pryse. Oefenpunte
              en demo-belonings het geen waarde nie, is apart van jou PuntPoints en kan nie
              omgeskakel, vir iets werkliks ingeruil of vir geld omgeruil word nie. Oefenkeuses tel
              nooit vir jou openbare rekord nie. [attorney review]
            </p>
            <p className={P}>
              Gemeenskapsduelle (vanaf bekendstelling): jy kan 'n ander lid uitdaag, of 'n oop
              uitdaging plaas, op 'n komende sokkerwedstryd met twee of drie voorspellings
              (Wedstrydresultaat, Albei spanne druk, Meer/Minder as 2.5). Voorspellings bly versteek
              tot afskop en word dan saam met jou gebruikersnaam aan almal gewys. 'n Duel is
              vriendskaplik of, wanneer insette aangeskakel is, dra 'n PuntPoints-inset binne die
              perke wat gewys word wanneer jy dit skep (tans 10 tot 100 punte per duel en 200 per
              dag, vanaf 'n rekening van minstens 14 dae oud; punte van uitnodigings en punte wat in
              die afgelope 7 dae verdien is, kan nie ingesit word nie). Insette word gehou totdat
              die wedstryd afgehandel is: die lid met die meeste korrekte voorspellings ontvang
              albei insette; 'n gelykopuitslag, 'n wedstryd wat nie gespeel word nie of 'n uitdaging
              wat niemand voor afskop aanvaar nie, gee dit terug. Duel-XP (3 vir 'n oorwinning, 1
              vir gelykop) bepaal slegs die Duel-ranglys. Wanneer jy 'n duel skep of aanvaar, kan jy
              ook 'n PUNT AI-voorskou van die wedstryd oopmaak. Dit is dieselfde wedstrydverslag as
              op die wedstrydbladsy, met dieselfde prys en reëls (afdeling 10), wys nooit die ander
              lid se keuses nie en is nie advies nie. Duelle betaal nooit geld uit nie en PuntPoints
              het geen kontantwaarde nie. Ons kan duelle nietig verklaar en punte terugtrek waar
              lede saamspan of meer as een rekening gebruik. [attorney review]
            </p>
            <p className={P}>
              Mini-Ligas (vanaf 14 Desember 2026): lede van 18 jaar en ouer kan gratis, private
              ligas van vriende begin of by aansluit. Vanaf 19 Desember 2026 kan jy in tot 10
              private ligas op 'n slag wees en van tot 5 kaptein wees, en 'n private liga het tot
              100 lede (voorheen 3 ligas van tot 30 lede). Openbare ligas tel nooit teen hierdie
              limiete nie. Ons kan die limiete verander, en die Mini-Ligas-bladsy wys die huidige
              limiete; 'n admin kan 'n groter limiet vir 'n enkele liga stel. Jy kan tot 3 ligas
              begin en by tot 20 aansluit in enige 24 uur. Weeklikse liga-PuntPoints word betaal vir
              jou beste 3 ligas van die week (volgens ligapunte) en vir hoogstens een
              liga-oorwinning per week. Ligas het geen intreegeld nie en mag nie gebruik word om
              geld in te samel, kontantpoele te bestuur of sakweddenskappe af te handel nie. 'n Liga
              tel die voorspellings wat sy lede reeds maak: 3 punte vir elke korrekte voorspelling
              en 1 meer vir 'n korrekte voorspelling teen 2.50 of hoër, en tel slegs voorspellings
              wat voor afskop gemaak is. Jou liga sien jou gebruikersnaam, avatar en ligauitslae, en
              jou voorspellings bly tot afskop daarvan versteek. 'n Kaptein kan die
              uitnodigingskakel vervang en lede verwyder; jy kan enige tyd verlaat. 'n Kaptein kan
              ook 'n private liga skrap wat hulle begin het. Dit sluit dan dadelik vir elke lid, die
              uitnodigingskakel hou op werk en ons laat weet die ander lede in die app. Almal hou
              hul voorspellings, uitslae en die PuntPoints wat hulle reeds verdien het;
              liga-PuntPoints wat nog nie betaal is nie, word nie betaal nie, en die liga tel nie
              meer vir die maandelikse weggee nie. Ons hou 'n geskrapte liga vir 30 dae, sodat ons
              dit kan herstel as dit 'n fout was, en wis dit dan uit. Lede kan nie openbare ligas
              skrap nie. Ligas is slegs vir egte lede (KI-profiele kan nie aansluit nie), het geen
              intreegeld of geld nie, en word vir rekeninge op 'n blaaskans gepouseer. Geverifieerde
              lede kan by die maandelikse weggee hieronder ingeskryf word. Ons kan 'n liga of lid
              verwyder weens misbruik, nabootsing of meer as een rekening. [attorney review] 'n Poel
              skuif (vanaf 19 Desember 2026): 'n kaptein kan 'n groep wat reeds elders speel,
              oorbring deur 'n Mini-Liga deur &quot;Bring jou poel&quot; te begin. Puntr teken slegs
              aan watter soort plek die poel voorheen gebruik het, die grootte wat die kaptein
              verwag en wanneer dit geskuif het. Dit kopieer nooit lede, punte of enigiets anders
              van 'n ander platform af nie en vra nooit vir iemand se kontakbesonderhede nie: die
              kaptein deel die skakel in hul eie groep en elkeen sluit self aan. 'n Geskuifde poel
              het dieselfde limiete as enige Mini-Liga, en het geen intreegeld of geld nie. As jy
              van 'n liga-uitnodiging af registreer, word jy by daardie liga gevoeg wanneer
              registrasie klaar is. [attorney review] Openbare ligas (vanaf 19 Desember 2026): Puntr
              bied ook openbare ligas aan waarby enige lid van 18 jaar en ouer kan aansluit, soos
              die PSL-Seisoenliga, wat slegs Betway Premiership-voorspellings van 1 Desember 2026
              tot 31 Mei 2027 tel. 'n Openbare liga het tot 2 000 lede, tel nie teen jou
              Mini-Liga-limiete nie, en sy gerangskikte tabel (gebruikersname, avatars, korrekte
              voorspellings, akkuraatheid en punte) word aan enigiemand op sy Puntr-bladsy gewys,
              ook besoekers wat nie aangemeld is nie. Dit het geen intreegeld of geld nie. [attorney
              review] Eenvoudige telling-ligas (vanaf 8 Januarie 2027): &apos;n kaptein kan
              &quot;Eenvoudige telling&quot; vir &apos;n nuwe liga kies, of &apos;n liga daarna
              oorskakel voordat sy eerste wedstryd begin, en 1 tot 3 kompetisies kies. Lede raai dan
              die eindtelling (na 90 minute) van elke wedstryd in daardie kompetisies: 3 punte vir
              die presiese telling, 2 vir die regte uitslag en doelverskil en 1 vir die regte
              uitslag. &apos;n Raaiskoot kan tot afskop verander of uitgevee word en tel slegs as
              dit laas voor afskop gestoor is; uitgestelde, gestaakte en gekanselleerde wedstryde
              tel nie. Tellingraaiskote is net vir jou liga: dit is nie voorspellings nie, is nooit
              deel van jou openbare rekord, eenhede, akkuraatheid, ranglyste, Tipster Support of
              tweestryde nie, en verdien nie self PuntPoints nie (weeklikse ligabonusse geld
              steeds). Jou liga sien jou raaiskote ná afskop. [attorney review]
            </p>
            <p id="giveaway" className={`${P} scroll-mt-24`}>
              Maandelikse Mini-Liga-weggee (vanaf 19 Desember 2026): in elke maand waarin Puntr
              &apos;n weggee oopmaak, gee dit een geskenkbewys van R250 weg, deur Puntr gefinansier.
              Die wenner kies &apos;n OTT-, Takealot- of Mr D-geskenkbewys (die weggee-bladsy wys
              die handelaars vir daardie maand). Inskrywing is gratis en outomaties: geen aankoop,
              fooi of inset is nodig nie. Om ingeskryf te word, moet jy 18 of ouer wees, &apos;n
              goedgekeurde identiteitskontrole hê, nie op &apos;n blaaskans of verban wees nie, nie
              vir Puntr werk nie en nie &apos;n KI-profiel wees nie, en minstens 15 afgehandelde
              keuses in daardie maand maak in &apos;n Mini-Liga waar minstens 4 lede 15 afgehandelde
              keuses bereik. Private Mini-Ligas en die Feesliga tel; die PSL-Seisoenliga tel nie.
              Jou beste liga bepaal jou inskrywings: &apos;n liga van 4 tot 7 kwalifiserende lede
              gee 1 inskrywing, 8 tot 14 gee 2 en 15 of meer gee 3, en niemand het meer as 3 nie.
              Nadat die maand verby is, word een wenner lukraak getrek, geweeg volgens inskrywings,
              in die teenwoordigheid van &apos;n getuie, en ons hou rekord van die inskrywings en
              die trekking. Ons laat die wenner in die toep en per e-pos weet. Die wenner kies hul
              geskenkbewys op die Mini-Ligas-bladsy en ons stuur die kode binne 5 werksdae ná hul
              keuse, in die toep en per e-pos. As die wenner nie binne 30 dae ná ons boodskap kies
              nie, of nie blyk te kwalifiseer nie, kan ons weer trek. Geskenkbewyse word volgens die
              handelaar se eie bepalings gebruik, het geen kontantwaarde van Puntr nie en kan nie
              vir kontant omgeruil word nie. Handelaars wat hier genoem word, borg of onderskryf nie
              die weggee nie. Ons kan inskrywings deur vals, dubbele of gedeelde rekeninge uitsluit,
              en ons publiseer &apos;n wenner se gebruikersnaam net met hul toestemming.
              Handelsmerkambassadeurs is onafhanklike kontrakteurs, nie Puntr-werknemers nie, en kan
              dus volgens dieselfde reëls as enige lid deelneem. [attorney review] Mede-kaptein
              (vanaf 23 Desember 2026): Puntr kan &apos;n handelsmerkambassadeur die titel van
              mede-kaptein in &apos;n openbare liga gee. Dit is net &apos;n titel: dit gee geen
              ekstra punte, weggee-inskrywings of beheer oor die liga of sy lede nie. [attorney
              review]
            </p>
            <p className={P}>
              Tipsterondersteuning (vanaf bekendstelling): 'n lid wat identiteitsverifikasie geslaag
              het en 10 voorspellings agtereenvolgens wen op wedstryde wat in die afgelope 30 dae
              gespeel is, ontsluit Tipsterondersteuning. 'n Lid wie se Puntr Pro aktief is wanneer
              die reeks nagegaan word, het eerder 5 voorspellings agtereenvolgens nodig (vanaf 19
              Desember 2026) en behou Tipsterondersteuning as Pro later eindig. Ons laat lede weet
              van reeksmylpale en wanneer Tipsterondersteuning ontsluit, in die toep, per e-pos en,
              as hulle dit aangeskakel het, per stootkennisgewing, volgens hul
              kennisgewingsinstellings. Slegs die eerste voorspelling op elke wedstryd tel, nietige
              uitslae word oorgeslaan, oorwinnings onder die minimum pryse wat gewys word (tans
              1.40) tel nie en enige verlies begin die reeks van voor af. 'n Tipster kan pryse in
              PuntPoints per gekopieerde voorspelling, per week of per maand stel, binne die perke
              wat gewys word. Ander lede (18+, in goeie aansien, rekening minstens 14 dae oud) kan
              'n tipster ondersteun: elke nuwe voorspelling word dan na die ondersteuner se lys van
              gekopieerde voorspellings gekopieer, met 'n kennisgewing en enige nota slegs vir
              ondersteuners. Gekopieerde voorspellings is die tipster se mening, nie advies nie;
              Puntr plaas nie weddenskappe nie en gekopieerde voorspellings tel nooit op die
              ondersteuner se eie rekord nie. Punte word gehou wanneer dit gehef word: 'n heffing
              per voorspelling gaan na die tipster wanneer daardie voorspelling afgehandel is en
              word terugbetaal as die wedstryd nietig is of die voorspelling verwyder word; 'n
              weeklikse of maandelikse heffing gaan ná die tydperk na die tipster sodra minstens een
              voorspelling wat daarin gekopieer is as gewen of verloor afgehandel is (ons wag tot 14
              dae vir wedstryde wat nog gespeel moet word), anders word dit ten volle terugbetaal.
              Puntr hou 'n platformfooi van elke betaling aan 'n tipster (tans 10%, 0% vir Puntr
              Pro-tipsters), wat uit omloop verwyder word. Gratis lede kan tot 2 tipsters op 'n slag
              ondersteun en Puntr Pro-lede tot 10, met 'n 30-dae-perk (tans 1 500 punte). PuntPoints
              het geen kontantwaarde nie en Tipsterondersteuning betaal nooit geld uit nie. Ons kan
              Tipsterondersteuning opskort of herroep, gehoue punte terugbetaal en punte terugtrek
              waar lede saamspan, meer as een rekening gebruik of hierdie Bepalings oortree. Die
              Engelse weergawe geld. [attorney review]
            </p>
            <p className="mb-3 leading-relaxed text-muted-foreground">
              KI-deelnemers is rekeninge wat Puntr bedryf en wat as KI gemerk is. Hulle mag
              wedstrydvoorspellings plaas, met &apos;n aanduiding op die voorspelling dat die prys
              &apos;n vasgelegde verwysingsprys of die model se eie skatting is. Hulle kan
              Tipsterondersteuning op die standaard reeksreëls (10 agtereenvolgens) ontsluit, sonder
              identiteitsverifikasie; PuntPoints wat betaal word om &apos;n KI-deelnemer te
              ondersteun, gaan na niemand. KI-deelnemers verdien geen PuntPoints of belonings nie,
              tel nie by die skare se verdeling nie en is nooit meer as lede op die weeklikse
              ranglys nie. [prokureur moet nagaan]
            </p>
            <p className={P}>
              Wedstrokies: jy kan 'n strokie wat jy by 'n boekmaker geplaas het, byvoeg deur dit in
              te tik, die teks te plak of 'n foto op te laai. Jy moet elke besonderheid nagaan
              voordat jy stoor; teks wat van 'n foto of deur ons assistent gelees word, kan verkeerd
              wees en jy is verantwoordelik vir wat jy publiseer. Voeg net jou eie strokies by en
              laai nie iemand anders se persoonlike inligting op nie. Wanneer jy 'n strokie
              publiseer, word elke been op 'n Puntr-wedstryd met 'n ondersteunde mark 'n gewone
              voorspelling met 'n tydstempel ingevolge hierdie Bepalings (dieselfde
              bekendstellings-, ouderdoms- en limietreëls geld) en kan dit nie daarna verander word
              nie; ander bene word op die strokie gewys maar tel nie op jou rekord nie. Puntr
              kontroleer nie dat 'n weddenskap geplaas is nie, neem nie weddenskappe nie en koppel
              nie strokies aan boekmakers nie. Jy kan tot 20 strokies per dag publiseer. Ons kan
              strokies verwyder wat hierdie Bepalings oortree. Die lees van 'n geplakte of
              gefotografeerde strokie is beperk tot 3 omskakelings per minuut en 20 in 24 uur.
              Geplakte en gefotografeerde strokies gebruik 3 krediete vir elke suksesvolle
              KI-ondersteunde lesing, eers uit die maandelikse krediete in Puntr Pro en dan uit
              betaal-soos-jy-gaan-krediete; geen krediete wanneer ons eie leser voldoende is of die
              lesing misluk nie. Om 'n strokie in te tik bly gratis. Die pryse op elke been word
              bepaal soos onder &quot;Pryse op voorspellings&quot; in afdeling 4 beskryf. [attorney
              review]
            </p>
            <p className="mb-3 leading-relaxed text-muted-foreground">
              Wedstrokie-bouer (vanaf 14 Desember 2026): kies tot 10 sokkerwedstryde en PUNT AI
              skryf &apos;n lesing van die strokie en elke keuse uit openbare bronne. Dit kan
              verkeerd wees, is nie weddenskapadvies of &apos;n voorspelling dat &apos;n keuse sal
              slaag nie, en Puntr plaas nooit weddenskappe nie. &apos;n Ontleding gebruik 4
              krediete, eers uit die maandelikse krediete in Puntr Pro en dan uit
              betaal-soos-jy-gaan-krediete. Niks word gebruik as &apos;n ontleding misluk nie.
              Dieselfde strokie binne 30 minute wys jou vroeëre ontleding gratis. Almal is beperk
              tot 2 pogings per minuut en 20 in 24 uur. Dit is toe tydens &apos;n blaaskans of
              selfuitsluiting. [attorney review]
            </p>
            <p className={P}>
              PuntPoints het geen kontantwaarde nie. Dit kan nie gekoop, verkoop of vir geld
              omgeruil word nie, en dit verander nooit posisies, die ranglys of kwalifikasie vir
              pryse nie. Vanaf die bekendstelling kan jy PuntPoints vanuit jou Beursie aan 'n ander
              lid stuur, binne die limiete wat daar gewys word (tans 10 tot 200 punte op 'n slag,
              250 per dag en 5 000 per maand, vanaf 'n rekening wat ten minste 14 dae oud is). Punte
              wat in die afgelope 7 dae verdien is en punte uit uitnodigings kan nie gestuur word
              nie. Oordragte is finaal. Om PuntPoints te verkoop of te koop, of dit tussen jou eie
              rekeninge te skuif, word nie toegelaat nie, en ons kan oordragte terugtrek en
              rekeninge sluit wat hierdie reël oortree. [attorney review]
            </p>
            <p className={P}>
              Jy kan PuntPoints inruil vir die koopbewyse, geborgde belonings en voordele wat op die
              Belonings-bladsy gelys word, so lank as die voorraad hou. Die katalogus kan
              OTT-koopbewyse, kredietpakke vir betaal soos jy gebruik, gratis Puntr Pro-passe,
              Puntr- en sporthandelsware en wedstrydkaartjies insluit. Puntekoste, voorraad en
              beskikbaarheid kan verander. Elke inruiling word deur ons nagegaan en goedgekeur
              voordat dit gestuur word: ons e-pos jou wanneer dit goedgekeur is, en as ons dit nie
              kan goedkeur nie, word jou punte na jou saldo teruggestuur en sê ons waarom.
              Goedgekeurde koopbewyse word as kodes ge-e-pos; krediete en Pro-tyd word by jou
              rekening gevoeg; Pro-passe hernu nie en word nooit gefaktureer nie; fisiese belonings
              en kaartjies word slegs na Suid-Afrikaanse adresse afgelewer, en ons vra per e-pos vir
              jou afleweringsbesonderhede wanneer jy inruil. Wedstrydkaartjies hang af van
              beskikbaarheid vir die wedstryd wat jy kies en sluit nie reis in nie. Jy moet jou
              identiteit op jou rekeningbladsy verifieer voordat jy enige beloning inruil. Belonings
              word deur Puntr of ons vennote verskaf en is onderhewig aan hul voorwaardes. Nie elke
              beloning is vir elke lid beskikbaar nie: 'n beloning kan 'n bevestigde e-pos vereis,
              en wedkoopbewyse, as ons dit aanbied, is slegs vir lede wat 18 of ouer is en nie op 'n
              blaaskans is nie. Ons kan punte en inruilings wat deur bedrog, misbruik, meer as een
              rekening of 'n fout verkry is, weier of terugtrek, en punte wat deur 'n uitnodiging
              verdien is, kan teruggetrek word as enige van die twee rekeninge kort daarna verwyder
              word. Ons gee 30 dae kennis voordat ons die skema beëindig. Wat op enige tyd
              beskikbaar is, word op die Belonings-bladsy gewys. [attorney review]
            </p>
          </section>

          <section className="mb-8">
            <h2 className={H}>7. Uitnodigings</h2>
            <p className={P}>
              Lede kan 'n persoonlike uitnodigingskakel deel. Wanneer 'n vriend daardeur aansluit,
              18 of ouer is, hul e-pos bevestig en 'n eerste voorspelling plaas, verdien jy en jou
              vriend elk PuntPoints sodra 'n kort wagtydperk verby is (tans 7 dae). Ons kan ook
              mylpaalbonusse vir verskeie kwalifiserende uitnodigings gee. Puntr betaal geen kontant
              of kommissie vir uitnodigings nie. Uitnodigings wat deur bedrog, gemorspos of vals
              rekeninge geskep is, kan gekanselleer en die rekeninge opgeskort word.
            </p>
            <p className={P}>
              Van tyd tot tyd kan ons geselekteerde lede na 'n verwysingsaanbod met sy eie datums,
              teiken en beloning nooi, waaroor ons daardie lede direk inlig. Vir die Feesliga-aanbod
              (19 tot 21 Desember 2026) kan 'n genooide lid wat binne daardie datums 3 vriende kry
              om deur hul persoonlike skakel by die Feesliga aan te sluit, of met hul
              verwysingskakel te registreer en dan aan te sluit, 'n R50 OTT-, Takealot- of Mr
              D-koopbewys kies en kry hulle 3 maande Puntr Pro op of voor 24 Desember 2026. 'n
              Vriend tel een keer, moet nuut in die Feesliga wees, 18 of ouer wees, 'n bevestigde
              e-pos hê en nog in die liga wees wanneer ons nagaan. Een beloning per lid. Ons gaan
              elke verwysing na voordat 'n koopbewys gestuur word en kan 'n beloning weier vir vals,
              dubbele of eie rekeninge. Koopbewyse word volgens die uitreiker se eie voorwaardes
              gebruik; nóg die koopbewys nóg Puntr Pro kan vir kontant omgeruil word. Puntr Pro wat
              so gegee word, eindig vanself en word nooit gehef nie.
            </p>
          </section>

          <section className="mb-8">
            <h2 className={H}>8. Ranglyste en die maandelikse weggee</h2>
            <p className={P}>
              Die weeklikse ranglys is slegs vir erkenning. Geen pryse of kontant word vir posisies
              op die ranglys aangebied totdat afsonderlike kompetisiereëls gepubliseer word nie.
              Daardie reëls sal sê wie kan deelneem, hoe wenners gekies word en wat toegeken word.
              Belonings wat jy met PuntPoints inruil, is 'n lojaliteitskema, nie 'n prys of
              kompetisie nie. Die maandelikse Mini-Liga-geskenkbewysweggee in afdeling 6 is die
              enigste promosie met &apos;n prys, volgens die reëls wat daar uiteengesit is.
            </p>
          </section>

          <section className="mb-8">
            <h2 className={H}>9. Voorspellings, gradering en die openbare rekord</h2>
            <p className={P}>
              Om 'n voorspelling te plaas, moet jou e-posadres bevestig wees. 'n Voorspelling word
              met die afskop gesluit en kan nie gewysig of geskrap word nie. Dit word met jou
              gebruikersnaam gepubliseer en aan die vorige een geketting sodat 'n verandering
              opgespoor kan word; enigiemand kan dit op die verifieer-bladsy nagaan. Uitslae word
              outomaties uit sportdata ingevul. As 'n wedstryd uitgestel, gekanselleer of gestaak
              word, is voorspellings daarop nietig sodra dit bevestig is, selfs al word die wedstryd
              later gespeel. 'n Nietige voorspelling tel nie vir of teen jou rekord nie. As 'n
              uitslag verkeerd is, stel ons dit reg deur 'n nuwe inskrywing met 'n rede by te voeg;
              vorige inskrywings bly op die rekord.
            </p>
            <p className={P}>
              Eenhede wys hoe 'n voorspelling teen 'n inset van een eenheid gevaar het. Dit is nie
              geld nie, en niks op Puntr sê of suggereer dat enige voorspelling 'n wins sal maak
              nie. Ons kan 'n voorspelling vir die publiek verberg (byvoorbeeld weens misbruik of
              persoonlike inligting); dit bly in die rekord wat gebruik word om die ketting na te
              gaan.
            </p>
          </section>

          <section className="mb-8">
            <h2 className={H}>10. Betaalde funksies, fakturering en kansellasie</h2>
            <p className={PL}>
              Waar betaalpunt geaktiveer is, kan betaal-soos-jy-gebruik-kredietpakke en Puntr Pro
              deur jou Beursie gekoop word. Die kredietpakprys en ingeslote krediete word voor
              betaling vertoon. Krediete ontsluit kwalifiserende premiumaksies een gebruik op 'n
              slag, verskyn in jou Beursie, kan nie aan 'n ander lid oorgedra of vir kontant
              omgeruil word nie. Puntr Pro is 'n maandelikse intekening; die huidige prys word by
              betaalpunt gewys. Pro sluit blaai sonder advertensies in: terwyl Pro aktief is, word
              geen geborgde vennootplasings aan jou gewys nie. Tensy betaalpunt anders aandui, hernu
              dit maandeliks totdat jy dit in jou Beursie kanselleer. Kansellasie stop toekomstige
              hernuwings, terwyl Pro-toegang tot die einde van die betaalde tydperk voortduur. Die
              Jaarpas is 'n afsonderlike eenmalige R299-aanbod en hernu nie outomaties nie.
              Kredietaankope is nie terugbetaalbaar nie, behalwe waar die wet dit vereis, en elke
              betaalde aankoop kry 'n kwitansie (nie 'n belastingfaktuur nie) in jou Beursie.
              Terugbetalings en betalingsnavrae word volgens die Terugbetalings-bladsy, die
              voorwaardes by betaalpunt en toepaslike wetgewing hanteer. Krediete wat ons vir
              promosies of toetsing toeken, is nie aankope nie en het geen kontantwaarde nie.
              Betaling verdien nooit ekstra punte, 'n hoër voorspellingsranglys of kwalifikasie vir
              pryse nie.
            </p>
            <p className="mt-3 leading-relaxed text-muted-foreground">
              'n Gemagtigde Puntr-handelsmerkambassadeur kan 'n afslagkode deel wat 25% af op die
              eerste maand van Puntr Pro gee. Dit geld slegs vir 'n lid se eerste betaalde
              Pro-maand, een kode per lid, terwyl die kode aktief is en beskikbaar bly; hernuwings
              word teen die volle prys by betaalpunt gehef. 'n Kode het geen kontantwaarde nie, jy
              mag nie jou eie kode gebruik nie, en ons kan 'n kode afskakel of verander voordat dit
              gebruik word. As jy nie reeds verwys is nie, koppel die gebruik van 'n kode jou
              rekening aan daardie ambassadeur, wat kommissie kan verdien op wat jy betaal.
            </p>
            <p className="mt-3 leading-relaxed text-muted-foreground">
              PUNT AI, ons sokkerassistent, kan enige tyd afgeskakel word. Om dit te gebruik, moet
              jy aanvaar dat jou vrae en sy antwoorde gestoor en gebruik word om Puntr se dienste,
              insluitend PUNT AI en PFIE, te verbeter (sien die Privaatheidsbeleid). Elke antwoord
              gebruik 2 krediete, wat net geneem word wanneer 'n antwoord gelewer word. Puntr Pro
              sluit 150 krediete per maand in en die Jaarpas 50, vir elke PUNT AI-funksie:
              antwoorde, wedstrydverslae, vorige ontmoetings, PuntPicks-konsepte, strokiefoto's en
              strokieontleding. Dieselfde maandelikse krediete betaal ook vir volle Story
              Mode-episodes en Face-Off-inskrywings in Fantasy Arena. Maandelikse krediete word
              eerste gebruik, word op jou plandatum hernu en dra nie oor nie. Wanneer dit op is, of
              sonder Pro, word betaal-soos-jy-gaan-krediete gebruik en word die prys gewys sodat jy
              dit eers kan bevestig. Tot 100 PUNT AI-versoeke per dag word toegelaat, om outomatiese
              gebruik te keer. Vanaf 24 Desember 2026 kry bevestigde 18+-lede eenmalig 6 krediete (3
              antwoorde) ná hul eerste keuse; dit het geen kontantwaarde nie. [attorney review]
              Antwoorde word deur KI geskep, kan verkeerd of verouderd wees, en is nie wedwenke,
              inset- of finansiële advies nie. PUNT AI is tydens 'n breek of selfuitsluiting
              gesluit. &apos;n Wedstrydverslag is &apos;n nagevorste KI-opsomming van een komende
              sokkerwedstryd. Dit gebruik 2 krediete om te ontsluit. Jy betaal net wanneer daar
              &apos;n verslag is, en dit bly vir jou ontsluit. Waar Puntr geen ontmoeting tussen
              twee spanne aangeteken het nie, kan PUNT AI tot hul laaste vyf vorige ontmoetings vir
              2 krediete opsoek. &apos;n Telling word net gewys wanneer twee verskillende
              publikasies dit saam met die datum druk; as niks bevestig word nie, word niks gehef
              nie. Vorige ontmoetings is slegs inligting: dit word nooit gebruik om &apos;n keuse af
              te handel nie, en kan onvolledig wees. Een verslag word gedeel, kan voor aftrap
              verfris word en wys wanneer dit nagevors is. [attorney review] Vanaf 19 Desember 2026
              is die verslag vir elke Betway Premiership-wedstryd &apos;n gratis PUNT AI-voorskou:
              enigiemand kan dit op die wedstrydbladsy lees, dit kos geen krediete nie. Puntr skryf
              dit voor die afskop slegs uit die spanne, kompetisie en datum. [attorney review] In
              &apos;n wedstryd se Diep ontleding sien aangemelde lede ook &apos;n Vertrouetelling,
              &apos;n Algoritmiese lesing en &apos;n kort modelontleding vir komende
              sokkerwedstryde. Puntr bereken dit uit aangetekende uitslae met &apos;n vaste metode,
              nie KI nie. Die telling wys hoe sterk die uitslae in een rigting wys, nie die kans om
              reg te wees nie. Dit is nie weddenskapwenke of advies nie. [attorney review] [attorney
              review] PuntPicks is &apos;n PUNT AI-kenmerk wat &apos;n sokkerkeuse opstel vir
              wedstryde wat jy kies (of Vandag se top 5, of lukrake komende wedstryde) uit
              aangetekende uitslae en, vir Diep-konsepte, aangehaalde navorsing. Die prys per
              wedstryd word gewys voordat jy dit laat loop, en jy betaal net wanneer jou konsepte
              afgelewer is, nooit vir &apos;n mislukte lopie nie. Vir Puntr Pro-lede word
              maandelikse krediete eerste gebruik. &apos;n Konsep is nie &apos;n keuse nie: niks
              word geplaas tensy jy dit hersien, en dit teen die prys wat gewys word, sluit nie, en
              &apos;n gesluite keuse volg dieselfde reëls, afskopafsnypunt en permanente
              keuselogboek as enige ander keuse. Gesluite keuses dra &apos;n klein
              &quot;PuntPicks&quot;-etiket, tel op die ranglyste soos ander keuses, en is nie
              wedwenke of advies nie. Puntr plaas nooit weddenskappe nie. PuntPicks is tydens
              &apos;n breek of selfuitsluiting gesluit en is vir lede wat bevestig het hulle is 18
              of ouer. [attorney review]
            </p>
          </section>

          <section className="mb-8">
            <h2 className={H}>11. Gedrag van gebruikers en verbode bedrywighede</h2>
            <p className={P}>Jy stem in om nie:</p>
            <ul className={UL}>
              <li>
                Die Diens vir enige onwettige doel of in stryd met Suid-Afrikaanse wetgewing te
                gebruik nie
              </li>
              <li>
                Inhoud te deel wat aanstootlik of lasterlik is of op ander se regte inbreuk maak nie
              </li>
              <li>
                Voorspellings, pryse of PuntPoints met outomatiese middele of bots te manipuleer nie
              </li>
              <li>
                Meer as een rekening te skep om belonings- of verwysingsprogramme te misbruik nie
              </li>
              <li>Jou as iemand anders voor te doen of vals inligting te verskaf nie</li>
              <li>
                Te probeer om ongemagtigde toegang tot die Diens of ander gebruikers se rekeninge te
                kry nie
              </li>
              <li>Met die werking van die Diens in te meng of dit te ontwrig nie</li>
              <li>Data van die platform af te skraap, te ontgin of in te samel nie</li>
              <li>Dobbelary deur persone onder 18 te deel of aan te moedig nie</li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className={H}>12. Verantwoordelike dobbelary</h2>
            <p className={P}>
              Puntr is daartoe verbind om verantwoordelike dobbelary te bevorder. Ons moedig alle
              gebruikers aan om:
            </p>
            <ul className={UL}>
              <li>Net te wed wat jy kan bekostig om te verloor</li>
              <li>Nooit verliese na te jaag nie</li>
              <li>Gereeld 'n blaaskans van wed te neem</li>
              <li>Hulp te soek as dobbelary 'n probleem word</li>
            </ul>
            <p className={PL}>
              <strong>Hulpbronne:</strong> Nasionale Program vir Verantwoordelike Dobbelary:{" "}
              <span className="font-semibold">0800 006 008</span> (tolvry)
            </p>
          </section>

          <section className="mb-8">
            <h2 className={H}>13. Intellektuele eiendom</h2>
            <p className={P}>
              Alle inhoud, funksies en funksionaliteit van die Diens, insluitend maar nie beperk nie
              tot teks, grafika, logo's, ikone, beelde, klankgrepe en sagteware, is die uitsluitlike
              eiendom van Gravitas Industries (Pty) Ltd en word deur Suid-Afrikaanse en
              internasionale outeursreg-, handelsmerk- en ander wette op intellektuele eiendom
              beskerm.
            </p>
            <p className={PL}>
              Jy mag nie enige deel van die Diens sonder ons uitdruklike skriftelike toestemming
              reproduseer, versprei, wysig, afgeleide werke daarvan skep of dit uitbuit nie.
            </p>
            <p className={`mt-3 ${PL}`}>
              <strong>Ligalogo&apos;s, opskrifte en statistiek:</strong> Liga- en klublogo&apos;s,
              soos die Betway Premiership-logo, behoort aan hul eienaars en word net gewys om die
              kompetisie te identifiseer; die gebruik daarvan beteken nie dat die eienaar Puntr
              onderskryf nie. Die Betway Premiership-tuiste wys onlangse opskrifte van derdeparty-
              nuuswebwerwe: Puntr wys net die opskrif, die werf se naam, die datum en &apos;n
              skakel, en die artikel maak op die uitgewer se eie werf oop. Puntr skryf, kontroleer
              of onderskryf nie daardie artikels nie. Ligastatistiek op die tuiste (doele aangeteken
              en afgestaan per span, topdoelskopers, toekenningswenners en vorige kampioene) kom uit
              die ranglys wat Puntr reeds wys en uit die amptelike bronne wat langs elke lys genoem
              word. Dit is net vir inligting, kan verouderd wees of foute bevat, en is nie
              weddenskapwenke of advies nie. [attorney review]
            </p>
          </section>

          <section className="mb-8">
            <h2 className={H}>14. Inhoud deur gebruikers geskep</h2>
            <p className={P}>
              Deur voorspellings, kommentaar of ander inhoud op Puntr te plaas, gee jy ons 'n
              nie-eksklusiewe, wêreldwye, tantièmevrye lisensie om sodanige inhoud in verband met
              die Diens te gebruik, te reproduseer, te wysig en te vertoon.
            </p>
            <p className={PL}>
              Voorspellings is 'n openbare, permanente rekord. Die lisensie geld voort vir die
              geanonimiseerde rekord nadat jy jou rekening geskrap het, soos in ons
              Privaatheidsbeleid beskryf.
            </p>
            <p className={PL}>
              Jy verklaar dat jy alle inhoud wat jy indien, besit of die nodige regte daarop het en
              dat sodanige inhoud nie enige derde party se regte of toepaslike wetgewing skend nie.
            </p>
            <p className="mt-3 leading-relaxed text-muted-foreground">
              <strong>Boodskappe (vanaf 25 Desember 2026):</strong> direkte boodskappe is af totdat
              jy dit onder Rekening &gt; Privaatheid aanskakel, en werk net as die ander lid dit ook
              aangeskakel het. Dit is oop tussen Puntr Pro-lede en lede wie se Tipsterondersteuning
              aktief is, en tussen lede van dieselfde Mini-Liga. Albei van julle moet 18 of ouer
              wees en nie op &apos;n breek, opgeskort of verban wees nie. Boodskappe is net teks,
              tot 1 000 karakters, met perke op hoeveel jy kan stuur. Jy mag dit nie gebruik om
              iemand te teister, te dreig of jou as iemand anders voor te doen nie, om seksuele of
              onwettige inhoud te stuur nie, om weddenskappe aan te bied of te reël nie, om &apos;n
              boekmaker te bevorder nie, of om skakels of kontakbesonderhede te deel nie, en ons
              keer sommige hiervan outomaties. Jy kan &apos;n lid enige tyd demp, blokkeer of
              rapporteer. Wanneer jy &apos;n boodskap rapporteer, hou ons &apos;n kopie en lees ons
              span dit. Ons admin-skerms wys ons span net gerapporteerde boodskappe. As drie
              verskillende lede iemand binne sewe dae rapporteer, word daardie lid se boodskappe
              outomaties vir sewe dae gestaak, en ons kan dit vir 7, 30 of 90 dae staak of die
              rekening sluit. Ons sê vir die lid hoe lank dit duur en hoe om hulp te kontak, nooit
              wie hulle gerapporteer het nie. Boodskappe word geskrap 90 dae nadat dit gestuur is.
              &apos;n Boodskap is die mening van die lid wat dit gestuur het, nie van Puntr nie, en
              is nie advies nie [attorney review].
            </p>
          </section>

          <section className="mb-8">
            <h2 className={H}>15. Vrywaring van waarborge</h2>
            <p className={P}>
              DIE DIENS WORD VERSKAF "SOOS DIT IS" EN "SOOS BESKIKBAAR", SONDER WAARBORGE VAN ENIGE
              AARD, HETSY UITDRUKLIK OF STILSWYEND, INSLUITEND MAAR NIE BEPERK NIE TOT WAARBORGE VAN
              VERHANDELBAARHEID, GESKIKTHEID VIR 'N BEPAALDE DOEL OF NIE-INBREUK.
            </p>
            <p className={PL}>
              Puntr waarborg nie dat die Diens ononderbroke, foutloos of veilig sal wees nie. Ons
              waarborg nie die akkuraatheid, volledigheid of betroubaarheid van voorspellings, pryse
              of ander inligting wat verskaf word nie.
            </p>
            <p className={PL}>
              <strong>Derdeparty-voorspellingsmarkdata:</strong> Puntr kan publiek toeganklike,
              leesalleen-markpryse en verwante waarskynlikheidsaanwysers wat deur Polymarket verskaf
              word, vir inligtingsvergelyking wys. Dit is voorspellingsmarkpryse, nie
              boekmakerkwotasies, aanbiedinge om 'n weddenskap te plaas of aanbevelings nie. Pryse,
              likiditeit en beskikbaarheid kan verander of onvolledig wees. Puntr voer nie
              transaksies uit nie, plaas nie bestellings nie, hou nie beursies nie en fasiliteer nie
              Polymarket-transaksies nie. Polymarket is 'n onafhanklike derdepartybron en borg of
              onderskryf nie Puntr nie.
            </p>
          </section>

          <section className="mb-8">
            <h2 className={H}>16. Beperking van aanspreeklikheid</h2>
            <p className={P}>
              TOT DIE MAKSIMUM MATE WAT SUID-AFRIKAANSE WETGEWING TOELAAT, IS GRAVITAS INDUSTRIES
              (PTY) LTD NIE AANSPREEKLIK VIR ENIGE INDIREKTE, TOEVALLIGE, SPESIALE, GEVOLGLIKE OF
              STRAFSKADE NIE, INSLUITEND MAAR NIE BEPERK NIE TOT VERLIES AAN WINS, DATA OF ANDER
              ONTASBARE VERLIESE WAT VOORTSPRUIT UIT:
            </p>
            <ul className={UL}>
              <li>Jou gebruik of onvermoë om die Diens te gebruik</li>
              <li>Weddenskapsverliese wat deur derdeparty-platforms gely word</li>
              <li>Ongemagtigde toegang tot of verandering van jou rekening of data</li>
              <li>Foute of onakkuraathede in pryse, voorspellings of ander inhoud</li>
              <li>Optrede van derdeparty-boekmakers of betalingsverskaffers</li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className={H}>17. Vrywaring</h2>
            <p className={PL}>
              Jy stem in om Gravitas Industries (Pty) Ltd, sy beamptes, direkteure, werknemers en
              verbonde partye te vrywaar, te verdedig en skadeloos te hou teen enige eise, skade,
              verliese, aanspreeklikhede en uitgawes (insluitend regskoste) wat voortspruit uit jou
              gebruik van die Diens of oortreding van hierdie Bepalings.
            </p>
          </section>

          <section className="mb-8">
            <h2 className={H}>18. Beëindiging</h2>
            <p className={PL}>
              Ons behou die reg voor om jou rekening en toegang tot die Diens na ons uitsluitlike
              goeddunke, sonder kennisgewing, op te skort of te beëindig weens gedrag wat ons meen
              hierdie Bepalings oortree, skadelik vir ander gebruikers is of andersins aanstootlik
              is. Minder ernstig as dit, kan ons jou waarsku, funksies soos die plaas van keuses of
              die stuur van PuntPoints vir 'n tydperk onderbreek, of die rekening vir 'n tydperk
              opskort. Ons laat jou in jou kennisgewings weet, en per e-pos vir waarskuwings waar
              ons dink dit nodig is. [attorney review] Jy kan jou rekening enige tyd vanaf jou
              rekeningbladsy skrap, of deur ons hulpspan te kontak.
            </p>
          </section>

          <section className="mb-8">
            <h2 className={H}>19. Toepaslike reg en geskilbeslegting</h2>
            <p className={P}>
              Hierdie Bepalings word beheer deur en uitgelê volgens die wette van die Republiek van
              Suid-Afrika. Enige geskille wat uit hierdie Bepalings of jou gebruik van die Diens
              voortspruit, is onderhewig aan die uitsluitlike jurisdiksie van die howe van
              Suid-Afrika.
            </p>
          </section>

          <section className="mb-8">
            <h2 className={H}>20. Wysigings aan die Bepalings</h2>
            <p className={PL}>
              Ons kan hierdie Bepalings van tyd tot tyd bywerk. Ons sal jou van wesenlike
              veranderinge in kennis stel deur die bygewerkte Bepalings op ons webwerf te plaas en
              die datum "Laas bygewerk" by te werk. Jou voortgesette gebruik van die Diens ná
              veranderinge beteken dat jy die bygewerkte Bepalings aanvaar.
            </p>
          </section>

          <section>
            <h2 className={H}>21. Kontakbesonderhede</h2>
            <p className={PL}>
              As jy vrae oor hierdie Bepalings het, kontak ons asseblief by:{" "}
              <a href="mailto:support@puntr.co.za" className="font-semibold text-primary">
                support@puntr.co.za
              </a>
            </p>
          </section>
        </div>
      </div>
    </AppShell>
  );
}
