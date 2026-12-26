/**
 * Afrikaans translation of /privacy. The English route file is the version that applies; keep this in step with
 * it (Admin > Translations marks the review stale when either file changes). Version shown: see the date line below.
 */
import { Link } from "@tanstack/react-router";

import { AppShell, PageHeading } from "@/components/layout/app-shell";
import { LegalTranslationNotice } from "@/components/legal-translation-notice";

const PURPOSES: [string, string, string, string][] = [
  [
    "Vroeë-toegangslys",
    "Naam, e-pos, opsionele telefoonnommer, gekose plan, of jy vir bemarking ingeteken het, en 'n gehoude stigtersplek",
    "Jou versoek (toestemming)",
    "Totdat jy registreer, uitteken of ons vra om dit te skrap [attorney review]",
  ],
  [
    "Bekendstellingsboodskappe",
    "E-posadres, en telefoonnommer as jy een gegee en ingeteken het",
    "Jou versoek; bemarkingstoestemming vir herinneringe",
    "Totdat jy uitteken of ons vra om dit te skrap",
  ],
  [
    "Bestuur van jou rekening",
    "E-pos (van jou e-pos- of Google-aantekening), 'n eenrigting-hash van jou wagwoord as jy een stel, voornaam en van (by aanmelding gevra), gebruikersnaam, vertoonnaam, profielfoto (opsioneel), bevestiging van 18+, geboortedatum (saam met jou private rekeningbesonderhede), geboortejaar, taal, stigtersnommer, verwysingskode",
    "Kontrak (om Puntr aan jou te verskaf)",
    "Terwyl jou rekening oop is; e-pos- en profielbesonderhede word verwyder wanneer jy dit skrap",
  ],
  [
    "Interne registrasiekennisgewings",
    "Jou rekening se e-posadres, rekening-ID en registrasietyd, wat aan Puntr se ondersteuningsposbus gestuur word wanneer 'n nuwe rekening geskep word",
    "Ons regmatige belang om nuwe registrasies te monitor en rekeningondersteuning te verskaf",
    "Word in die ondersteuningsposbus en e-posstelsels gehou volgens die toepaslike behoudsinstellings en enige regsverpligtinge",
  ],
  [
    "Jou besonderhede (opsioneel)",
    "Telefoonnommer (opsioneel by aanmelding, of later in jou rekening bygevoeg) en provinsie. 'n Telefoonnommer word gehou sodat SMS- of WhatsApp-kennisgewings aangebied kan word; ons stuur dit nog nie en sal vra voordat ons begin. Jy kan ook jou naam en geboortedatum hier wysig. Net jy en Puntr se admins kan hierdie besonderhede sien; dit is nooit openbaar nie",
    "Jou toestemming (jy kies om dit by te voeg)",
    "Terwyl jou rekening oop is; geskrap wanneer jy jou rekening skrap",
  ],
  [
    "Stigterslid-opname",
    "Jou antwoorde (graderings, wat jy verwag, mening oor pryse, belangstelling in die jaarpas, kommentaar in vrye teks), of jy aan die trekking wil deelneem, en of ons jou daaroor mag kontak",
    "Jou toestemming (die opname en trekking is opsioneel)",
    "Gehou nadat jy jou rekening geskrap het, slegs gekoppel aan 'n anonieme ID, sonder jou naam, e-pos of ander besonderhede; ons hou op om jou te kontak [attorney review]",
  ],
  [
    "Oefenmodus",
    "Jou oefenkeuses, oefenpunte, inruilings van demo-belonings en die gebruikersnaam op die ranglys. Dit gebruik 'n fiktiewe liga, word apart van jou regte keuses en PuntPoints gehou, en is nooit openbaar nie, behalwe jou gebruikersnaam op die oefenranglys",
    "Jou toestemming (jy kies om dit te probeer); slegs stigterslede",
    "Terwyl jou rekening oop is; geskrap wanneer jy jou rekening skrap [attorney review]",
  ],
  [
    "Gunstelinge en spanne wat jy volg",
    "Die sportsoorte, kompetisies en spanne wat jy kies om te volg, insluitend spanne wat jy in die spangids volg, en 'n log van wanneer jy 'n span begin of opgehou volg het",
    "Kontrak (aanmelding vra nuwe lede vir minstens een span om Puntr te verpersoonlik) en jou toestemming vir verdere keuses, insluitend 'n opsionele boekmakervoorkeur; verander of verwyder dit enige tyd in jou rekening of die spangids [attorney review]",
    "Terwyl jou rekening oop is; geskrap wanneer jy dit uitvee of jou rekening skrap. Word gebruik om jou eie Wedstryddag-kaart en kortpaaie te orden en om op jou rekeningblad te wys watter spanne jy volg. Ander sien slegs 'n anonieme aantal volgers per span; admins sien totale en die mees gevolgde spanne, nooit wie wie volg nie. Nooit gedeel nie [attorney review]",
  ],
  [
    "Bookmaker-resensies (opsioneel)",
    "Jou stergraderings vir 'n bookmaker in die bookmaker-gids (algeheel, gebruiksgemak, uitbetalings, ondersteuning), 'n opsionele kommentaar van tot 600 karakters, en wanneer jy dit geplaas of gewysig het",
    "Jou toestemming (jy kies om 'n resensie te plaas; wysig of skrap dit enige tyd op die bookmaker se blad)",
    "Terwyl jou rekening oop is; geskrap wanneer jy die resensie of jou rekening skrap. Jou resensie is openbaar, word met jou openbare vertoonnaam of gebruikersnaam gewys en tel by die bookmaker se gemiddelde graderings. Moderators kan 'n resensie wat die gemeenskapsreëls oortree, versteek. Nooit met bookmakers gedeel nie [attorney review]",
  ],
  [
    "Wedstrokies (opsioneel)",
    "Strokies wat jy byvoeg: wedstryde, markte, pryse, en as jy dit invoer die boekmaker, inset en moontlike opbrengs; 'n opsionele foto of skermskoot van die strokie, en die wedstryde, markte en pryse wat Puntr daarop gelees het. Die boekmaker word net aan jou gewys; jou inset en opbrengs word net op 'n gepubliseerde strokie gewys as jy dit aanskakel. Gepubliseerde bene word gewone voorspellings wat met jou gebruikersnaam gewys word",
    "Jou toestemming (jy kies om 'n strokie by te voeg) en kontrak (die publisering van voorspellings wat jy vra dat ons publiseer)",
    "Die kopie van 'n foto wat gestuur word om gelees te word, word geskrap sodra dit gelees is. 'n Foto wat jy saam met 'n strokie stoor, word 30 dae ná oplaai geskrap, of wanneer jy die strokie of jou rekening skrap. Wat Puntr van 'n foto gelees het (wedstryde, markte, pryse en 'n kode wat dieselfde strokieteks herken, geen naam of rekeningnommer nie) word gehou solank jou rekening oop is. Strokiebesonderhede: solank jou rekening oop is; met skrapping word konsepte geskrap en die boekmaker, inset, opbrengs en nota uitgevee, terwyl voorspellings wat reeds gepubliseer is by die anonieme rekening bly soos elke ander voorspelling. 'n Logboek van omskakelpogings (tyd, of dit van teks of 'n foto kom, tekslengte en of KI gebruik is; geen strokieteks nie) word gehou om tempolimiete toe te pas en saam met jou rekening geskrap [attorney review]",
  ],
  [
    "Wedstrokie-bouer (opsioneel, vanaf 14 Desember 2026)",
    "Die wedstryde en keuses wat jy PUNT AI vra om te ontleed, die ontleding, of Pro of krediete gebruik is en wanneer. Slegs wedstrydname, kompetisies, datums en jou keuses word na ons navorsingsverskaffer (Parallel) gestuur; geen naam, rekening- of kontakbesonderhede nie",
    "Kontrak (lewering van die ontleding wat jy vra)",
    "90 dae, of totdat jy jou rekening skrap [attorney review]",
  ],
  [
    "Gemeenskapsduelle (vanaf bekendstelling)",
    "Jou duel-uitdagings, voorspellings, insette, uitslae en stemme. Jou voorspellings word vanaf afskop openbaar saam met jou gebruikersnaam gewys; stemme word slegs getel en nooit by naam gewys nie",
    "Kontrak (om die duelfunksie te verskaf wat jy kies om te gebruik)",
    "Terwyl jou rekening oop is. Wanneer jy jou rekening skrap, word oop uitdagings gekanselleer, aktiewe duelle nietig verklaar met insette terugbetaal en jou stemme geskrap; afgehandelde duelle bly by die anonieme rekening sodat die ander lid se rekord korrek bly [attorney review]",
  ],
  [
    "Mini-Ligas (vanaf 14 Desember 2026)",
    "Die ligas wat jy begin of by aansluit, jou rol (kaptein of lid), wanneer jy aangesluit of verlaat het, en die uitnodigingskakel waardeur jy aangesluit het, met enige openbare veldtogmerkers (UTM) op daardie skakel. Ligamaats sien jou gebruikersnaam, avatar, aantal korrekte voorspellings, akkuraatheid en ligapunte sodra voorspellings afgehandel is; jou voorspellings bly tot afskop van jou liga versteek",
    "Kontrak (om die liga te verskaf wat jy kies om by aan te sluit of te begin)",
    "Terwyl jou rekening oop is en die liga bestaan. Jy kan enige tyd 'n liga verlaat, en 'n kaptein kan die uitnodigingskakel vervang. Wanneer 'n kaptein 'n private liga skrap, kan niemand daarin dit meer oopmaak nie; ons hou die rekord vir 30 dae sodat dit herstel kan word as dit 'n fout was, en wis dit dan uit. Wanneer jou rekening geskrap word, word jou lidmaatskappe verwyder [attorney review]",
  ],
  [
    "Tellingraaiskote in Eenvoudige telling-ligas (vanaf 8 Januarie 2027)",
    "In 'n Eenvoudige telling-Mini-Liga, die telling wat jy vir elke wedstryd raai en wanneer jy dit gestoor of verander het. Net jy sien jou raaiskote voor afskop; jou liga sien hulle, met die punte wat hulle behaal het, ná afskop. Hulle word nooit by jou openbare voorspellings of profiel gevoeg nie",
    "Kontrak (om die liga te verskaf wat jy kies om by aan te sluit of te begin)",
    "Terwyl jou rekening oop is. Jy kan 'n raaiskoot tot afskop verander of uitvee; by skrapping word jou raaiskote geskrap. Raaiskote is by jou data-uitvoer ingesluit [attorney review]",
  ],
  [
    "'n Poel na 'n Mini-Liga skuif (vanaf 19 Desember 2026)",
    "Vir die kaptein: die soort plek waar die poel voorheen geloop het (soos \"WhatsApp-groep of sigblad\"; nooit 'n skakel, naam, ledelys of ID van 'n ander platform nie), die grootte wat jy verwag en wanneer dit geskuif het. Vir mense wat aansluit: die liga se uitnodigingskode word tot 24 uur op jou toestel gehou sodat jy by die liga gevoeg word wanneer registrasie klaar is, en jou aansluiting word aangeteken as van 'n geskuifde poel. Geen kontakte word opgelaai of ingesamel nie",
    "Kontrak (om die liga te verskaf wat jy kies om te begin of by aan te sluit)",
    "Terwyl die liga bestaan; die uitnodigingskode op jou toestel word uitgevee sodra jy aansluit of ná 24 uur [attorney review]",
  ],
  [
    "Fantasy Arena (vanaf 24 Desember 2026)",
    "Of jy vroeë toegang het: ons kyk of jy 'n Stigterslid, handelsmerkambassadeur of Puntr Pro-lid is, of, as ons jou self bygevoeg het, wie in ons span dit gedoen het en wanneer (net jy en Puntr-admins kan dit sien). Enige verslag wat jy oor 'n ronde stuur en ons antwoord (net jy en Puntr-admins sien dit). As ons jou uit die speletjie hou: die rede, wanneer, en wie in ons span dit gedoen het (net jy en Puntr-admins sien dit). Vir elke sport wat jy speel (sokker, rugby of basketbal): jou span van vyf uitgedinkte spelers, jou kaptein, die rondes, sprints en bekers wat jy speel, jou Arena Points en plek, die kentekens wat jy verdien, en jou kop-aan-kop-uitslae in 'n Mini-Liga waarvan die kaptein Fantasy Arena aangeskakel het (net daardie liga sien dit). Ander mense wat Fantasy Arena speel, sien jou vertoonnaam, span, punte en plek sodra 'n ronde afgeskop het; tot dan is jou span vir hulle versteek. In Story Mode: die episodes wat jy begin en klaarmaak, of jy vir die volle weergawe betaal het, die keuses wat jy maak, jou wedstryduitslag, die tonele, stempels en spelers wat jy oopsluit en die Arena Points wat jy op jou speler gebruik (net jy sien dit). In Face-Off: wie jy uitdaag of wie jou uitnodigingskakel oopmaak, die keuses wat julle albei maak, die uitslag, die kitsreëls wat jy stuur, die krediete of gratis inskrywings wat gebruik en teruggegee is, en of jy uitdagings afgeskakel het. Die ander speler sien jou vertoonnaam, jou keuses sodra 'n oomblik verby is, die uitslag en jou kitsreëls. As 'n wedstryd afgestel word omdat een van julle 'n breek begin het, verban is of die rekening gesluit het, word die ander speler nie gesê watter een nie. Sodra ruilkaarte oop is, as jy een ontsluit: watter kaart, sy nommer, die Arena Points wat jy betaal het en wanneer, en, as ons vir jou een gegee of een teruggeneem het, die rede en wie in ons span dit gedoen het. Lede wat aangemeld is, sien dan jou kaarte, hul nommers en jou Arena Points op jou profiel",
    "Kontrak (om die speletjie te verskaf wat jy kies om te speel); regmatige belang vir die lys van vroeë toegang",
    "Terwyl jou rekening oop is. By skrapping word jou spanne, kentekens, kaarte, verslae, toegang, Story Mode-vordering, kitsreëls en enige rekord dat ons jou uitgehou het, geskrap en rondes en Face-Offs wat reeds gespeel is, bly sonder jou naam in die tabelle. Fantasy Arena-data is in jou data-uitvoer [attorney review]",
  ],
  [
    "Openbare ligas, soos die PSL-Seisoenliga (vanaf 19 Desember 2026)",
    "Dieselfde as Mini-Ligas. 'n Openbare liga se gerangskikte tabel (jou gebruikersnaam, avatar, aantal korrekte voorspellings, akkuraatheid en ligapunte) word aan enigiemand op sy Puntr-bladsy gewys, ook besoekers wat nie aangemeld is nie. Jou voorspellings bly tot afskop versteek",
    "Kontrak (om die openbare liga te verskaf waarby jy kies om aan te sluit)",
    "Terwyl jou rekening oop is en die liga bestaan. Verlaat die liga om van sy tabel af te kom; by skrapping word jou lidmaatskap verwyder [attorney review]",
  ],
  [
    "PFIE-leerdata (opsioneel)",
    "As jy inteken: gepseudonimiseerde kenmerk- en wedstrydbetrokkenheid, gekose sportsoorte, kompetisies en markte, spanne wat jy volg of ophou volg, en jou gepubliseerde keuses (mark, keuse, prys en vertroue). Ons sluit e-pos, vertoonnaam, private boodskappe, betalingsbesonderhede, insetbedrae, IP-adresse en toestelvingerafdrukke uit. Slegs die jongste openbare 1X2-keuse per toestemmende lid word saamgevoeg om Match Card-konsensuskenmerke te bereken; die modelmomentopname stoor slegs tellings en persentasies, nie lid-ID's nie. Private keuses en sintetiese profiele word uitgesluit. Keuses word nooit as geverifieerde wedstryd-uitslae behandel nie.",
    "Jou afsonderlike, uitdruklike toestemming. Af by verstek; as jy dit terugtrek, stop nuwe insameling en word rou gebeure en afgeleide leerdata wat aan jou gepseudonimiseerde leerrekord gekoppel is, geskrap.",
    "Tot 12 maande vir gebeurtenisvlak-leerrekords, daarna geskrap of onomkeerbaar saamgevoeg. Jou openbare keuserekord volg sy eie behoudsreëls.",
  ],
  [
    "Direkte boodskappe (vanaf 25 Desember 2026)",
    "As jy direkte boodskappe in Rekening > Privaatheid aanskakel: die boodskappe wat jy stuur en ontvang (net teks, tot 1000 karakters), met wie, wanneer dit gestuur is, of jy 'n gesprek stilgemaak of verwyder het, wie jy geblokkeer het, en enige verslag wat jy oor 'n boodskap maak, wat 'n kopie van daardie boodskap hou. Boodskappe is net moontlik tussen Puntr Pro-lede en lede met aktiewe Tipsterondersteuning, of tussen lede van dieselfde Mini-Liga, en net wanneer albei van julle dit aangeskakel het. Boodskappe mag nie skakels, foonnommers, e-posadresse of weddenskapaanbiedinge bevat nie. Die ander lid sien jou gebruikersnaam en avatar. Jy kry net 'n kennisgewing in die toepassing: geen e-pos of SMS nie, en die kennisgewing wys nooit die boodskap nie. Boodskapteks word nooit na enige KI-diens gestuur nie",
    "Kontrak (om die boodskappe te verskaf wat jy kies om te gebruik) en wettige belang by die veiligheid van lede (verslae, perke en filters)",
    "Boodskappe word 90 dae nadat dit gestuur is uitgevee. 'n Boodskap wat jy uitvee, word dadelik uitgevee. Wanneer jy jou rekening skrap, word die boodskappe wat jy gestuur het, jou boodskapinstellings en jou blokkades uitgevee. 'n Kopie van 'n gerapporteerde boodskap word gehou totdat die verslag gesluit is en dan tot 12 maande. Ingesluit in jou data-uitvoer [attorney review]",
  ],
  [
    "Tipsterondersteuning (vanaf bekendstelling)",
    "Of jy Tipsterondersteuning ontsluit het en jou reeks by ontsluiting; jou pryse en beskrywing; wie jy ondersteun of wie jou ondersteun, die plan, prys en datums; die voorspellings wat na jou gekopieer is; PuntPoints wat gehou, betaal en terugbetaal is; notas slegs vir ondersteuners wat jy skryf. Jou aantal ondersteuners en pryse is openbaar; wie wie ondersteun, is slegs sigbaar vir die twee lede en Puntr-administrateurs",
    "Kontrak (om die Tipsterondersteuning-funksie te verskaf wat jy kies om te gebruik)",
    "Terwyl jou rekening oop is. Puntinskrywings bly in die PuntPoints-grootboek, waarin niks verander of geskrap word nie [attorney review]",
  ],
  [
    "Aankoopkwitansies",
    "Kwitansienommer, wat jy gekoop het, krediete, bedrag, datum betaal, PayFast-verwysing en of die kwitansie-e-pos gestuur is. Die PDF wys jou gebruikersnaam",
    "Kontrak (om jou aankoop te bevestig) en regsverpligting (finansiële rekords)",
    "Word in jou Beursie en rekening gewys; jy kry ook 'n kennisgewing in die toep, 'n stootkennisgewing as jy dit aangeskakel het, en die kwitansie per e-pos. Gehou as 'n finansiële rekord, gekoppel aan die anonieme rekening ná skrapping [attorney review]",
  ],
  [
    "Voorkeurboekmaker (opsioneel)",
    "Die boekmaker wat jy sê jy reeds gebruik",
    "Jou toestemming (jy kies dit en kan dit enige tyd verander of skrap)",
    "Terwyl jou rekening oop is. Gebruik om wat jy op Puntr sien te personaliseer. Nooit aan 'n boekmaker gestuur nie [attorney review]",
  ],
  [
    "Beursie (vanaf bekendstelling)",
    "Jou PuntPoints- en betaal-soos-jy-gebruik-kredietsaldo's en -geskiedenis; PuntPoints wat jy stuur of ontvang (die ander lid se gebruikersnaam, die bedrag, 'n opsionele nota en die tyd)",
    "Kontrak (om die lojaliteitskema en die betaalde funksies aan jou te verskaf)",
    "Terwyl jou rekening oop is; oordragrekords word ná skrapping by die anonieme rekening gehou sodat die ander lid se geskiedenis korrek bly [attorney review]",
  ],
  [
    "Rekeningadministrasie",
    "Jou rekeningtipe (gratis, betaal soos jy gebruik, Pro), toegang wat ons verleen (soos vroeë toegang vir toetsing), waarskuwings, opskortings of onderbreekte funksies met die rede, boodskappe wat ons aan jou stuur, en 'n logboek van wat ons admins verander het en wanneer",
    "Ons regmatige belang om 'n veilige, regverdige platform te bedryf, en die kontrak met jou",
    "Terwyl jou rekening oop is; die admin-logboek word ná die skrapping van jou rekening vir ouditdoeleindes gehou, sonder jou e-pos [attorney review]",
  ],
  [
    "Betalings en intekeninge",
    "Rekening-ID, bestelling- of intekening-ID, gekose kredietpak of plan, tyd van die jaarpas-eis en besprekingverval, PayFast by Network-transaksieverwysing, bedrag, betalingstatus, aankoop- of hernuwingsdatums, toegekende krediete, intekeningstatus en einde van die betaalde tydperk",
    "Kontrak (om betaalde funksies te verskaf), rekeningkundige en regsverpligtinge, en voorkoming van bedrog",
    "Solank as wat belasting- en rekeningkundige wetgewing vereis dat betalingsrekords gehou word en soos nodig om betalingsgeskille op te los",
  ],
  [
    "Aansoeke vir handelsmerkambassadeurs",
    "Jou naam, e-pos, stad/land, bevestiging dat jy 18 of ouer is, rol, platforms, openbare profielskakels, opsionele gehoorgrootte, inhoudsvoorbeelde, sport-/inhoudbelangstellings, beskikbaarheid en aansoekantwoorde. Die aansoek word in ons vormindieningstelsel gestoor en aan partners@puntr.co.za ge-e-pos.",
    "Jou versoek om vir die program oorweeg te word en stappe wat op jou versoek geneem word voordat enige ooreenkoms bestaan",
    "Solank as wat nodig is om die aansoek te beoordeel, enige daaropvolgende ooreenkoms te administreer en regs- of geskilverpligtinge te hanteer; jy kan 'n privaatheidsversoek indien",
  ],
  [
    "Begin-take",
    "Watter take jy begin en voltooi het, die punte wat gegee is, en vir gemeenskapstake die naam of gebruikersnaam wat jy vir ons gee (jou WhatsApp-naam of Telegram-gebruikersnaam), wat ons span in daardie groep nagaan",
    "Jou toestemming (jy kies om 'n taak te doen); ons belang om misbruik van belonings te voorkom",
    "Terwyl jou rekening oop is; hierdie name word 90 dae nadat die taak nagegaan is, geskrap [attorney review]",
  ],
  [
    "Aflewering van belonings (vanaf bekendstelling)",
    "Jou inruilings, en vir fisiese belonings en wedstrydkaartjies die naam, afleweringsadres, telefoonnommer, grootte of klubkeuse wat jy per e-pos stuur; name van kaartjiehouers waar die lokaal dit vereis",
    "Kontrak (om die beloning wat jy ingeruil het, af te lewer)",
    "Afleweringsbesonderhede: 12 maande ná aflewering, dan geskrap; inruilrekords terwyl jou rekening oop is [attorney review]",
  ],
  [
    "Verifikasie van jou identiteit (voor die inruil van belonings)",
    "'n Foto of skandering van jou ID of paspoort (geskrap sodra dit nagegaan is), en die uitslag: geverifieer, 18 of ouer, wie dit nagegaan het en wanneer",
    "Regsverpligting (om dobbelpromosies tot volwassenes te beperk) en ons belang om bedrog te voorkom [attorney review]",
    "Die dokument: totdat dit nagegaan is, hoogstens 30 dae. Die uitslag: terwyl jou rekening oop is",
  ],
  [
    "Veiligheid van rekeninge",
    "Of jou e-pos bevestig is, besonderhede van tweefaktor-aantekening met 'n verifikasie-toep, aantekensessies",
    "Kontrak en ons belang om rekeninge veilig te hou",
    "Terwyl jou rekening oop is",
  ],
  [
    "Drukkennisgewings (opsioneel)",
    "Jou blaaier se druk-eindpunt, geënkripteerde intekeningsleutels, toestel-/blaaierbesonderhede, rekeningkennisgewingvoorkeur en afleweringstatus. Die kennisgewingtitel, boodskap en bestemming word na jou blaaier se drukkennisgewingsdiens gestuur; Puntr sluit nie private rekening- of weddata in kennisgewings in nie.",
    "Jou uitdruklike toestemming om drukkennisgewings te ontvang. Jy kan dit enige tyd in Rekeninginstellings terugtrek of die blaaier se toestemming herroep.",
    "Toestelintekeninge word verwyder wanneer jy kennisgewings afskakel of jou rekening skrap. Beperkte veldtog- en afleweringsouditrekords kan vir platformsekuriteit, misbruikvoorkoming en bedryfsverslagdoening gehou word [prokureur se hersiening]",
  ],

  [
    "Openbare keuserekord",
    "Jou keuses, pryse, uitslae, 'n hash van elke keuse, enige regstelling van 'n uitslag met die rede, en, waar daar een was, die verwysingsprys toe jy geplaas het, waar die prys vandaan kom (Polymarket-pryse, Puntr se model of jou strokiefoto) en, by ouer keuses, of jou pryse as ongeverifieer gemerk is",
    "Regmatige belang: 'n verifieerbare, permanente rekord",
    "Permanent gehou, ná skrapping slegs aan 'n anonieme ID gekoppel",
  ],
  [
    "Market Moves en Beat the market (opsionele kennisgewings, en hoe jou keuses vergelyk)",
    "As jy kennisgewings aanskakel: of dit aan is, van hoe groot 'n skuif jy wil hoor, of jy gevolgde spanne of elke wedstryd wil hê, en watter kennisgewings ons vir jou gestuur het. As jy 'n sokkerwedstryd met 'n markprys kies: die kans toe jy die keuse gesluit het, die kans by afskop en die verskil. Aangemelde lede kan jou gebruikersnaam, aantal vergelykte keuses en gemiddelde op die maandelikse bord sien sodra jy vyf het. Niks oor jou gaan na Polymarket nie.",
    "Jou keuse om kennisgewings aan te skakel, wat jy enige tyd op die Market Moves-bladsy kan verander. Regmatige belang: 'n regverdige rekord langs jou openbare keuses [attorney review]",
    "Gestuurde kennisgewings: 30 dae. Kennisgewingkeuses en vergelykings: totdat jy jou rekening skrap. In jou data-uitvoer ingesluit.",
  ],
  [
    "Verslae en moderering",
    "Verslae wat jy indien (jou ID, die keuse, jou rede) en stappe wat ons doen, soos om 'n keuse te verberg of 'n rekening op te skort",
    "Regmatige belang: regverdigheid en veiligheid",
    "Terwyl jou rekening oop is [attorney review]",
  ],
  [
    "PuntPoints en belonings",
    "Wat punte verdien of spandeer het en wanneer, jou inruilings, en enige koopbewyskode wat aan jou uitgereik is",
    "Kontrak (die lojaliteitskema waarby jy aangesluit het)",
    "Terwyl jou rekening oop is; sonder jou naam gehou nadat jy dit geskrap het [attorney review]",
  ],
  [
    "Maandelikse Mini-Liga-weggee",
    "Of jy kwalifiseer, uitgewerk uit jou ligakeuses, ligagrootte en identiteitskontrole-uitslag; jou aantal inskrywings; die momentopname van inskrywings en die getuie se naam wat met elke trekking gehou word; en, as jy wen, die geskenkbewys wat jy gekies het en die kode wat ons jou stuur",
    "Regmatige belang: om die gratis weggee regverdig te bestuur en rekord van die trekking te hou [attorney review]",
    "Trekkingsrekords vir 3 jaar ná die trekking [attorney review]",
  ],
  [
    "Ambassadeurverwysings",
    "Wanneer jy 'n ambassadeur se skakel oopmaak: die tyd, landingsbladsy en, slegs as jy Ontledings aanvaar, 'n ewekansige blaaier-ID. As jy daarna 'n rekening skep: watter ambassadeur jou verwys het (deur hul skakel of 'n afslagkode wat jy by Pro-betaalpunt invoer), die kode, die verlaagde bedrag, of jy 'n keuse geplaas het, en jou kwalifiserende betalingsbedrae wat gebruik word om kommissie te bereken. As jy deur 'n ambassadeur se skakel by 'n liga aansluit, teken ons aan watter ambassadeur se skakel jy gebruik het, of jou rekening nuut is of nie, en tel ons jou in totale van mense wat aangesluit het en wat keuses maak. Die ambassadeur sien 'n verwysing, datums, statusse, bedrae en daardie totale, nooit jou naam, e-pos of betaalbesonderhede nie",
    "Regmatige belang: krediet aan die ambassadeur wie se skakel jy gebruik het [attorney review]",
    "Terwyl jou rekening oop is; kommissierekords soos nodig vir rekeningkunde [attorney review]",
  ],
  [
    "Ambassadeurprogram (goedgekeurde ambassadeurs)",
    "Jou gekoppelde lidrekening, naam, e-pos, kodes, proeftydperk, teikens, veldtogdatums en -resultate, enige geskenkbewys en kode wat ons jou gee, watter ambassadeur jou voorgestel het, geverifieerde aktiwiteit, kommissies, uitbetalingsbedrae en betalingsverwysings, 'n log van administratiewe veranderinge, en aanboordboodskappe met hul afleweringstatus. Programe-posse gaan deur Resend of Brevo. Jou eie naam, kodes en proefdatums word in jou kopie van programdokumente geskryf",
    "Stappe vir, en uitvoering van, jou ambassadeurreëling; ons belang om bedrog te voorkom [attorney review]",
    "Terwyl jy deelneem, en daarna soos nodig vir rekeningkunde en geskille [attorney review]",
  ],
  [
    "Uitnodigings",
    "'n Verwysingskode wat 'n nuwe lid koppel aan die lid wat hulle uitgenooi het, en of die nuwe lid 'n eerste keuse geplaas het. Wanneer jy deur 'n lid se persoonlike skakel by 'n liga aansluit, wie se skakel jy gebruik het. As jy aan 'n verwysingsaanbod deelneem: die vriende wat aan jou toegeskryf word (hul gebruikersname en aansluitdatums, wat personeel nagaan), die koopbewys wat jy gekies het, en die koopbewyskode wat ons jou stuur",
    "Jou versoek (deur 'n uitnodigingskakel te gebruik)",
    "Terwyl jou rekening oop is",
  ],
  [
    "NO PUNT INTENDED-waglys",
    "E-posadres en die tyd waarop jy ingestem het",
    "Jou uitdruklike versoek",
    "Tot die een Vol. 1-e-pos gestuur is, dan tot 30 dae; nooit later as 31 Maart 2027 as dit nie gestuur word nie; skrapping op versoek",
  ],
  [
    "NO PUNT INTENDED.-tydskrif: PDF-aflaai en e-posse oor nuwe uitgawes",
    "E-posadres, watter uitgawe jy afgelaai het, wanneer, en of jy die aparte, opsionele blokkie gemerk het om 'n e-pos te kry wanneer 'n nuwe uitgawe uit is (met die weergawe van die privaatheidskennisgewing wat gewys is). As jy aangemeld is, word jou e-posadres vir jou ingevul maar nie aan jou rekening gekoppel nie. Die PDF word gestuur deur 'n skakel wat ná 10 minute verval. \"Luister hierna\" gebruik jou eie toestel se stem, so die teks verlaat nooit jou toestel nie; as 'n uitgawe 'n opgeneemde voorlesing het, speel dit vanaf Puntr",
    "Jou versoek (die aflaai); jou toestemming (e-posse oor nuwe uitgawes, by verstek af; trek dit enige tyd terug deur ons te kontak of met die uitteken-skakel in enige sodanige e-pos)",
    "Aflaairekord 90 dae; die keuse oor nuwe uitgawes tot 12 maande vanaf wanneer jy dit gegee het, of tot jy dit terugtrek; skrapping op versoek",
  ],
  [
    "NO PUNT INTENDED.-e-poslys",
    "E-posadres, die blokkie wat jy gemerk het ('n e-pos wanneer 'n nuwe uitgawe uit is, en apart, as jy dit merk, Puntr-nuus en -aanbiedinge), waar jy ingeteken het ('n uitgawe, die tydskrifblad of die PDF-vorm), die eerste uitgawe, die tyd en die weergawe van die privaatheidskennisgewing wat gewys is. Jy bevestig dat jy 18 of ouer is. Aangemelde lede skakel Puntr-e-posse eerder aan deur hul eie rekeningtoestemming, aangeteken as van die tydskrif",
    "Jou toestemming (albei blokkies begin ongemerk; trek dit enige tyd terug met die uitteken-skakel in enige e-pos, in Rekeningprivaatheid, of deur ons te kontak)",
    "Tot jy dit terugtrek; skrapping op versoek [attorney review]",
  ],
  [
    "NO PUNT INTENDED.-kommentaar en reaksies",
    "Jou kommentaar of reaksie, die uitgawe, die tyd, en jou openbare gebruikersnaam of vertoonnaam daarby. Admins kan 'n kommentaar versteek of verwyder",
    "Jou versoek (deur dit te plaas) en ons regmatige belang om die gemeenskap te modereer",
    "Tot jy dit of jou rekening skrap; verwyderde kommentaar tot 12 maande vir moderasierekords [attorney review]",
  ],
  [
    "Ontledings",
    "Bladsybesoeke en knoppiegebruik, met die veldtogmerkers van die advertensie of skakel wat jou gebring het (byvoorbeeld utm_source=x). Ook produkkeuses soos die bladsy, wedstryd, kredietpak, mark of boekmakerprofiel. In ons eie databasis gestoor met 'n lukrake blaaier-ID en, as jy aangemeld is, jou rekening-ID. Nooit jou naam, e-posadres of enigiets wat jy tik nie. Ons gebruik totale om Puntr te verbeter",
    "Jou toestemming",
    "Tot 14 maande [attorney review]",
  ],
  [
    "Geaffilieerde opsporing",
    "Watter geborgde advertensie, boekmaker-gidskaart of vennootprofiel op Puntr gewys, geklik of toegemaak is. Om unieke en herhaalde klikke te tel, stoor ons 'n vervormde sleutel uit jou toestemmings-ID, die vennoot en die datum; dit verander daagliks en verskil per vennoot. Geen rekening, naam, IP-adres of toestel-ID word daarmee gestoor nie. Operateurs ontvang slegs totale",
    "Jou toestemming (Geaffilieerde opsporing)",
    "Gebeure tot 90 dae; daaglikse totale sonder sleutel word vir verslagdoening gehou [attorney review]",
  ],
  [
    "Veldtogtoekenning vir nuwe rekeninge",
    "Wanneer jy jou rekening skep, teken ons bediener aan waar jy vandaan gekom het: die openbare veldtogmerkers (utm_source, utm_medium, utm_campaign, utm_content, utm_term) en Puntr-kortskakelkode van die eerste en die laaste veldtogskakel wat jy in daardie blaaieroortjie gevolg het, die bladsy waarop jy beland het (nooit die volle adres of enige kode daarin nie), of jy deur 'n ligauitnodiging of 'n lid of ambassadeur se verwysingskakel gekom het, en of jy 'n foon, tablet of rekenaar gebruik het. As jy sonder enige hiervan gekom het, word dit as direk aangeteken. Ons stoor nie jou IP-adres, blaaierbesonderhede of enige toestel-ID hiervoor nie, en geen merker of skakel bevat ooit persoonlike inligting nie. Gebruik om registrasies per veldtog te tel en te kontroleer dat uitnodigings en verwysings reg toegeskryf word; personeel sien totale per bron, nie 'n profiel van wat jy deurblaai het nie",
    "Ons wettige belang om te meet watter veldtogte lede bring en uitnodigings reg toe te ken (POPIA artikel 11(1)(f)). Jy kan beswaar maak deur ons te kontak [attorney review]",
    "Terwyl jou rekening oop is; verwyder wanneer dit geskrap word",
  ],
  [
    "Bemarking per e-pos, WhatsApp en SMS",
    "E-posadres en, vir WhatsApp of SMS, telefoonnommer",
    "Jou toestemming, by verstek af",
    "Totdat jy dit terugtrek",
  ],
  [
    "Aanmeldpogings onder 18",
    "As die geboortedatum by aanmelding wys dat die persoon onder 18 is: slegs die rekening-ID en tyd (die datum word nie gehou nie), saam met die aanmeld-e-pos wat gehou word om die rekening te blokkeer",
    "Wetlike plig en ons regmatige belang om minderjariges uit te hou",
    "Tot 12 maande, dan word die aanmelding geskrap; vroeër op versoek",
  ],
  [
    "Laat weet my wanneer dit gereed is",
    "Jou rekening-ID, die funksie waaroor jy gevra het en wanneer; by vrystelling jou voornaam of gebruikersnaam in die boodskap",
    "Jou versoek",
    "Totdat jy ingelig is, of jy jou rekening skrap",
  ],
  [
    "Privaatheidsversoeke",
    "E-pos, waarvoor jy gevra het",
    "Regsverpligting",
    "3 jaar [attorney review]",
  ],
];

export function PrivacyAf() {
  return (
    <AppShell>
      <PageHeading
        art="shield"
        title="Privaatheidsbeleid"
        subtitle="'n Duidelike verduideliking van die persoonlike inligting wat ons hanteer, waarom ons dit nodig het en die keuses en regte wat jy het."
      />
      <LegalTranslationNotice />
      <div className="card-surface space-y-8 p-6 text-sm leading-relaxed text-muted-foreground sm:p-8">
        <p>
          <strong>Laas bygewerk:</strong> 29 Desember 2026 (weergawes 2026-12-29-market-features,
          2026-12-28-fantasy-arena-credits, 2026-12-25-fantasy-arena-pilot,
          2026-12-28-fantasy-arena-open, 2026-12-26-fantasy-arena-sports, 2026-12-25-delete-league,
          2026-12-25-fantasy-arena-groups, 2026-12-25-direct-messages, 2026-12-24-punt-ai-140,
          2026-12-24-puntr-odds en 2026-12-24-fantasy-arena-leagues). Konsep wat op hersiening deur
          'n prokureur wag.
        </p>

        <section>
          <h2 className="mb-2 text-xl font-semibold text-foreground">1. Wie verantwoordelik is</h2>
          <p>
            Puntr South Africa (puntr.co.za) word deur Gravitas Industries (Pty) Ltd (CK No.:
            2024/596436/07), 'n maatskappy wat in Suid-Afrika geregistreer is, bedryf. Gravitas
            Industries (Pty) Ltd is die verantwoordelike party ingevolge die Wet op die Beskerming
            van Persoonlike Inligting (POPIA). Ons inligtingsbeampte is die stigter, [naam word
            bevestig], geregistreer by die Inligtingsreguleerder [registrasie hangend]. Kontak:{" "}
            <a className="underline" href="mailto:privacy@puntr.co.za">
              privacy@puntr.co.za
            </a>
            .
          </p>
        </section>

        <section>
          <h2 className="mb-2 text-xl font-semibold text-foreground">
            2. Wat ons insamel en waarom
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border text-foreground">
                  <th className="py-2 pr-3">Doel</th>
                  <th className="pr-3">Wat</th>
                  <th className="pr-3">Grondslag</th>
                  <th>Gehou vir</th>
                </tr>
              </thead>
              <tbody>
                {PURPOSES.map((row) => (
                  <tr key={row[0]} className="border-b border-border align-top">
                    {row.map((cell, i) => (
                      <td key={i} className="py-2 pr-3">
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3">
            Ons samel jou ID-dokument slegs in as jy kies om jou identiteit te verifieer, wat jy
            moet doen voordat jy belonings inruil. Jy laai 'n foto of skandering van jou ID of
            paspoort op; 'n Puntr-admin vergelyk dit met jou naam en geboortejaar en ons skrap die
            dokument sodra die kontrole klaar is (en binne 30 dae as dit nooit nagegaan word nie).
            Ons hou slegs die uitslag: geverifieer of nie, dat jy 18 of ouer is, wie dit nagegaan
            het en wanneer. Ons teken nooit jou ID-nommer aan nie, en ons samel nie 'n selfie of
            biometriese data in nie. [attorney review] Ons stoor nie jou IP-adres of
            toestelbesonderhede saam met jou registrasie nie. Betalings word op PayFast gedoen, dus
            hou ons geen kaart- of bankbesonderhede nie. Ons sien nooit jou wagwoord nie: ons
            aantekenverskaffer hou slegs 'n eenrigting-hash daarvan.
          </p>
          <p className="mt-3">
            Besigheidsvennote: as jy vir 'n boekmaker of ander operateur werk en ons jou
            Puntr-rekening aan daardie vennoot koppel, stoor ons die koppeling, jou
            werkskontakbesonderhede, notas van besigheidsvergaderings en 'n log van elke keer dat
            die vennootpaneelbord bekyk word. Die paneelbord wys net daardie vennoot se totale,
            nooit individuele lede nie. Wedstryddata wat 'n vennoot onder 'n getekende ooreenkoms
            stuur, word apart gehou; persoonlike en weddata word geweier en die data word nie na
            enige KI-diens gestuur nie. [prokureursoorsig]
          </p>

          <p className="mt-3">
            <strong>Openbare voorspellingsmarkdata:</strong> Om die pryse op voorspellings te bepaal
            en inligtingsvergelykings te wys, ook hoe pryse voor afskop geskuif het, haal ons
            publiek toeganklike gebeurtenisbesonderhede en orderboekpryse uit Polymarket se
            leesalleen-API's. Ons stoor markbesonderhede en tydgestempelde markprys- en
            likiditeitsopnames, wat gebruik kan word om geïmpliseerde waarskynlikhede en desimale
            ekwivalente te bereken. Hierdie toevoer handel oor openbare markte en wedstryde, nie
            individuele Puntr-lede nie. Ons stuur nie lede se name, rekeningbesonderhede, keuses,
            boodskappe, kletsgeskiedenis, betalingsinligting of ander persoonlike inligting aan
            Polymarket nie. Puntr koppel nie beursies nie, plaas nie bestellings nie en voer nie
            transaksies deur hierdie API's uit nie. Vertoonde markdata word aan Polymarket
            toegeskryf en kan verander, vertraag of onbeskikbaar wees.
          </p>
        </section>

        <section>
          <h2 className="mb-2 text-xl font-semibold text-foreground">3. Hoe jy aanteken</h2>
          <p>
            Jy kan met 'n e-pos en wagwoord, met 'n ge-e-posde kode of skakel, of met Google
            registreer en aanteken. As jy Google kies, vertel Google ons jou e-posadres en dat dit
            geverifieer is; ons ontvang nie jou Google-wagwoord nie, en Google se eie
            privaatheidsbeleid geld vir wat Google doen. Jy kan ook met jou gebruikersnaam en
            wagwoord aanteken: ons soek jou e-pos op ons bediener op om die aantekening te voltooi
            en wys dit nooit aan iemand nie. Jy kan tweefaktor-aantekening met 'n verifikasie-toep
            op jou rekeningbladsy aanskakel. Wanneer jy met 'n e-pos registreer, e-pos ons vir jou
            'n kode of skakel en bevestig jy jou adres voordat jy kan aanteken. Sodra tweefaktor aan
            is, het plasings en profielveranderings die kode van jou toep nodig.
          </p>
        </section>

        <section id="marketing">
          <h2 className="mb-2 text-xl font-semibold text-foreground">
            4. Vroeë toegang, bekendstellingsboodskappe en bemarking
          </h2>
          <p>
            Registrasie vir stigterslede en die vroeë-toegangslys het op 1 Desember 2026 gesluit, en
            ons neem nie meer nuwe versoeke vir vroeë toegang nie. As jy voor daardie datum vir
            vroeë toegang gevra het, hou ons jou naam, e-pos, opsionele telefoonnommer en of jy
            bemarking gemerk het. Ons stuur 'n kort reeks e-posse rondom die bekendstelling: een
            wanneer registrasie vir stigterslede oopmaak (2 November 2026) en, as jy nog nie
            geregistreer het nie, tot twee herinneringe. Elke e-pos het 'n uitteken-skakel. Die
            herinneringe gaan slegs aan mense wat bemarking gemerk het. As jy ingeteken en 'n
            telefoonnommer gegee het, kan 'n persoon by Puntr jou ook 'n eenmalige
            bekendstellingsboodskap op WhatsApp of SMS vanaf ons eie rekeninge stuur. Bemarking is
            nooit 'n voorwaarde om aan te sluit nie en is af tensy jy dit merk. Jy kan jou keuse
            enige tyd op{" "}
            <Link to="/account/privacy" className="underline">
              jou privaatheidsbladsy
            </Link>{" "}
            of met die uitteken-skakel verander.
          </p>
          <p className="mt-3">
            Op 1 Desember 2026 om 09:00 SAST stuur ons een e-pos aan elke stigterslid om te sê dat
            Puntr aan die gang is en wat volgende oopgaan. Ons stuur dit of jy bemarking gemerk het
            of nie, omdat dit oor jou eie stigtersnommer en voordele gaan. Dit het 'n
            uitteken-skakel, ons eer dit, en ons teken aan dat die e-pos gestuur is. Dit word nie
            herhaal nie. [attorney review]
          </p>
          <p className="mt-3">
            As jy as stigterslid aangesluit en bemarking gemerk het, het ons jou ook kort nadat jy
            geregistreer het een verwelkomings-e-pos van die stigter gestuur, en ons het aangeteken
            dat dit gestuur is. As jy die beperkte Jaarpas opeis, stoor ons jou rekening-ID, wanneer
            jy dit opgeëis het, hoe lank jou plek gehou word, en sodra jy betaal, die
            betaalverwysing, bedrag, status en datum. PayFast by Network ontvang jou
            betaalbesonderhede direk; ons sien of stoor nie jou volle kaart- of bankbesonderhede
            nie. As jy 'n Handelsmerkambassadeur-aansoek indien, stoor ons die besonderhede en
            antwoorde wat jy verskaf sodat ons vennootskapspan dit kan beoordeel en jou kan kontak.
            Ons e-pos die aansoek aan partners@puntr.co.za deur ons e-posverskaffer. As jy 'n
            profielfoto byvoeg, stoor ons 'n saamgeperste afskrif en wys dit openbaar op jou profiel
            en langs jou gebruikersnaam; jy kan dit enige tyd op jou rekeningbladsy verwyder.
            [attorney review]
          </p>
          <p className="mt-3">
            Ons kan ook outomatiese e-posse stuur. As jy jou e-posadres bevestig maar nie jou
            rekening klaar skep nie, kan ons jou een herinnering stuur. As jy bemarking gemerk het,
            kan ons een e-pos elk stuur oor jou eerste keuse en oor spanne om te volg, asook e-posse
            oor groot wedstryde wat 'n persoon by Puntr eers goedkeur. Ons stuur nie bemarkingspos
            aan lede wat 'n blaaskans neem of hulself uitgesluit het nie. Ons teken aan wat gestuur
            is. [attorney review]
          </p>
        </section>

        <section>
          <h2 className="mb-2 text-xl font-semibold text-foreground">
            5. Jou keuses is 'n openbare, permanente rekord
          </h2>
          <p>
            Keuses word met jou gebruikersnaam gepubliseer sodat enigiemand 'n rekord kan nagaan, en
            elke keuse is aan die vorige een geketting sodat dit nie stilletjies verander kan word
            nie. Daarom kan keuses nie geskrap of gewysig word nie. Uitslae word outomaties uit
            sportdata ingevul. As ons 'n uitslag moet regstel, word die regstelling as 'n nuwe
            inskrywing met 'n rede bygevoeg en bly die vorige inskrywing op die rekord. Wanneer jy
            jou rekening skrap, verwyder ons jou naam, e-pos en profielbesonderhede en bly jou
            keuses onder 'n anonieme ID. Moenie persoonlike inligting in die redenasie by 'n keuse
            plaas nie.
          </p>
        </section>

        <section>
          <h2 className="mb-2 text-xl font-semibold text-foreground">
            6. Wie data namens ons verwerk
          </h2>
          <p>
            Supabase (databasis, aantekening en regstreekse kennisgewings aan ons admins, gehuisves
            in Ierland, EU), Vercel (webwerfhuisvesting), Google (slegs as jy kies om met Google aan
            te teken, en YouTube slegs as jy op „Kyk na die video” op die tuisblad druk, wat dan
            Google se YouTube-speler in jou blaaier laai), PayFast by Network (Suid-Afrika; dit
            verwerk betaalde Puntr-transaksies en stuur die transaksieverwysing, bedrag en status
            terug), en Resend (transaksionele e-pos, insluitend Handelsmerkambassadeur-aansoeke aan
            partners@puntr.co.za). Ons kan sommige e-posse deur Brevo ('n e-posverskaffer) in plaas
            van Resend stuur; die verskaffer wat 'n e-pos stuur, ontvang jou e-posadres, die naam in
            die aanhef en die inhoud van daardie e-pos. Google AdSense is &apos;n beplande
            advertensieverskaffer; dit is nog nie aangeskakel nie (sien afdeling 10). Ozow is 'n
            beplande toekomstige betaalopsie; dit is nog nie geïntegreer nie en ontvang tans geen
            persoonlike of betalingsinligting deur Puntr nie. Ons sal hierdie kennisgewing bywerk
            voordat dit geaktiveer word. Ons kry ook wedstryde en uitslae van 'n
            sportdataverskaffer; geen persoonlike inligting word daarheen gestuur nie. Borge van
            belonings ontvang nie jou persoonlike inligting van ons nie: koopbewyse kom uit
            grootmaatkodes wat die borg verskaf, en 'n borg se eie webwerf samel data in wanneer jy
            'n kode gebruik. Om data buite Suid-Afrika te stuur, word ingevolge artikel 72 van POPIA
            toegelaat waar die ontvangende land of kontrak vergelykbare beskerming bied. Ons stuur
            nooit jou rekeningbesonderhede na KI-dienste nie. Wanneer jy 'n strokiefoto oplaai, lees
            Puntr se eie bediener die teks en skrap dan daardie kopie (die foto word nooit na 'n
            KI-diens gestuur nie). Voordat strokieteks gebruik word, verwyder ons die persoonlike
            besonderhede wat ons kan opspoor (e-posadresse, telefoonnommers, lang rekening-, ID- of
            kaartnommers, en reëls met 'n naam, gebruikersnaam, saldo, rekening of ID); as ons eie
            leser nie die weddenskap kan vind nie, kan net daardie skoongemaakte teks na Google
            Gemini gestuur word om die wedstryde, markte en pryse te lees. Ons gebruik tans Google
            se onbetaalde Gemini-diens, waaronder Google dit wat gestuur word mag gebruik om sy
            produkte te verbeter en mense by Google dit mag nagaan. Ons kan nie waarborg dat ons
            verwydering van persoonlike besonderhede alles vang nie, so bedek asseblief jou
            rekeningnaam en saldo voordat jy oplaai, en verwyder persoonlike besonderhede uit teks
            wat jy plak. [attorney review] Om nuuskamerartikels te skryf en sokkerwedstryde en
            -uitslae van openbare webblaaie te lees, gebruik ons Parallel (soektogte op die web),
            Firecrawl (lees van bladsye) en Google Gemini (opsomming van daardie bladsye): hulle
            ontvang slegs openbare webblaaie en Puntr se eie goedgekeurde projekopdaterings, nooit
            inligting oor jou nie. Ons verkoop nie jou data nie.
          </p>
          <p className="mt-3">
            <strong>PUNT AI</strong> (ons sokkerassistent). Voor jou eerste vraag wys ons hoe PUNT
            AI-data gebruik word en jy moet dit aanvaar om PUNT AI te gebruik: jou vrae en sy
            antwoorde word gestoor en gebruik om Puntr se dienste te verbeter, insluitend PUNT AI en
            PFIE (ons sportdata-enjin). Voordat ons 'n vraag stoor of stuur, verwyder ons die
            kontakbesonderhede, skakels en lang nommers wat ons kan bespeur; ons kan nie waarborg
            dat alles verwyder word nie, dus moenie persoonlike besonderhede tik nie. Ons hou die
            skoongemaakte vrae en antwoorde tot 12 maande, en jy kan hulle uitvee met &quot;Vee my
            PUNT AI-geskiedenis uit&quot;. As jy nie wil hê jou vrae moet so gestoor of gebruik word
            nie, moenie PUNT AI gebruik nie; die res van Puntr werk daarsonder. Om 'n sokkervraag te
            beantwoord, stuur ons die skoongemaakte vraag, tot drie vorige uitruilings uit dieselfde
            gesprek en, as jy oor &quot;my span&quot; vra, die naam van die eerste span wat jy volg,
            na Parallel. Parallel deursoek eksterne sokkerbronne (kompetisie-, klub- en
            federasiewerwe, gevestigde sportnuus- en statistiekwerwe) en skryf die antwoord, en ons
            wys die bronne wat gebruik is. Vrae oor hoe Puntr werk, word uit ons eie produknotas
            beantwoord. As Parallel se skryfstap misluk, word Google Gemini (onbetaalde diens,
            waaronder Google mag gebruik wat gestuur word en mense by Google dit mag nagaan) as
            rugsteun gebruik. Vrae wat ons bespeur as oor jou rekening of persoonlike inligting,
            word nie gestuur nie. Voorgestelde vrae word op ons bedieners gebou uit die spanne wat
            jy volg, jou keuses en komende wedstryde; as jy 'n sokkervoorstel druk, word net daardie
            vraag, met die span- of wedstrydname daarin, gestuur. &quot;Jou syfers&quot;-kaarte word
            uit jou eie rekord op ons bedieners bereken en word nooit na 'n KI-diens gestuur nie.
            Die gesprek vra nou en dan hoe PUNT AI vaar; as jy antwoord, stoor ons jou gradering en
            enige kommentaar (kontakbesonderhede verwyder, kommentaar tot 12 maande gehou en
            uitgevee wanneer jy jou geskiedenis uitvee). As jy duim af druk, kan jy ook 'n rede kies
            en kommentaar byvoeg, wat op dieselfde manier gehou word. Ons administrateurs gaan
            afgemerkte antwoorde, met die vraag maar sonder jou naam, na om PUNT AI te verbeter. Ons
            teken aan dat jy gevra het, wanneer, die taal, watter model geantwoord het, hoe lank dit
            geneem het, krediete gehef, of dit gewerk het, enige gradering, en wanneer jy 'n
            &quot;jou syfers&quot;-kaart oopmaak, 'n opgraderingsaansporing sien of druk, 'n
            dobbelskade-boodskap sien of jou geskiedenis uitvee. Ons tel ook watter
            volgende-stap-knoppies onder antwoorde gewys en gedruk word; daardie tellings word
            sonder jou rekening, vraag of wedstryd gestoor. Watter knoppies verskyn, word deur vaste
            reëls op jou plan, balans, keuses, gevolgde spanne en ons rekord van gebruikte krediete
            bepaal, nie deur 'n KI nie. As jy 'n wedstrydverslag ontsluit, teken ons aan watter
            wedstryd en wanneer; om dit te skryf stuur ons net die spanne, kompetisie en datum aan
            Parallel (of die rugsteunskrywer), niks oor jou nie. As jy PUNT AI vra vir die vorige
            ontmoetings van twee spanne, teken ons aan watter wedstryd jy ontsluit het en wanneer,
            en stuur ons net die spanname en die kompetisie na Parallel; wat gevind word, word een
            keer gestoor en tussen lede gedeel. As jy PuntPicks gebruik, teken ons elke lopie aan
            (watter wedstryde, Vinnig of Diep, en die krediete gebruik), elke konsep en of jy dit
            gesluit of oorgeslaan het; 'n gesluite konsep word aan die keuse gekoppel wat jy gemaak
            het, en so word die klein PuntPicks-etiket gewys. Diep-konsepte stuur net die spanne,
            kompetisie en datum aan Parallel, en die navorsing vir 'n wedstryd word een keer gestoor
            en tussen lede gedeel. [attorney review] 'n Kopie van die gesprek word ook in jou
            blaaier gehou. Ons kyk vir woorde wat op dobbelskade dui en antwoord dan met die hulplyn
            in plaas van 'n KI-antwoord. [attorney review]
          </p>
        </section>

        <section>
          <h2 className="mb-2 text-xl font-semibold text-foreground">7. Kinders</h2>
          <p>
            Puntr is vir mense van 18 jaar en ouer. Ons vra jou geboortedatum by aanmelding. 'n
            Aanmelding onder 18 word geblokkeer en geen profiel word geskep nie. As ons uitvind dat
            iemand onder 18 'n rekening het, sal ons dit verwyder.
          </p>
        </section>

        <section>
          <h2 className="mb-2 text-xl font-semibold text-foreground">8. Jou regte</h2>
          <p>
            Jy kan enige tyd vra om jou data te sien, dit reg te stel, dit te skrap, beswaar teen
            die gebruik daarvan te maak, of toestemming terug te trek. Gebruik{" "}
            <Link to="/privacy/request" className="underline">
              ons versoekvorm
            </Link>{" "}
            of die kontroles op{" "}
            <Link to="/cookies" className="underline">
              Privaatheidskeuses
            </Link>
            . Ons poog om binne 30 dae te antwoord. As jy ontevrede is, kan jy by die
            Inligtingsreguleerder kla by{" "}
            <a className="underline" href="https://inforegulator.org.za" rel="noreferrer">
              inforegulator.org.za
            </a>
            .
          </p>
        </section>

        <section>
          <h2 className="mb-2 text-xl font-semibold text-foreground">9. As iets verkeerd loop</h2>
          <p>
            As jou persoonlike inligting in gevaar gestel word, sal ons die Inligtingsreguleerder en
            die betrokke mense so gou as redelikerwys moontlik laat weet.
          </p>
        </section>

        <section>
          <h2 className="mb-2 text-xl font-semibold text-foreground">
            10. Koekies, blaaierberging, geaffilieerde skakels en advertensies
          </h2>
          <p>
            Slegs wat nodig is om Puntr te laat werk, word gebruik totdat jy tot meer instem. Sien{" "}
            <Link to="/cookies" className="underline">
              Privaatheidskeuses
            </Link>{" "}
            en die{" "}
            <Link to="/affiliate-disclosure" className="underline">
              openbaarmaking oor geaffilieerde skakels
            </Link>
            .
          </p>
          <p className="mt-3">
            <strong>Advertensies deur Google.</strong> Ons beplan om advertensies wat Google AdSense
            bedien op sommige redaksionele bladsye te wys (die Nuuskamer, ligatabelle, en span- en
            ligabladsye). Hierdie advertensies is nog nie aangeskakel nie. Voordat hulle aangeskakel
            word, voeg ons &apos;n &quot;Advertensies&quot;-keuse by Privaatheidskeuses, en Google
            se advertensiekode laai eers in jou blaaier nadat jy dit aanskakel. Tot dan, of as jy
            dit afgeskakel laat, wys Puntr jou nie Google-advertensies nie en laat Puntr Google nie
            toe om advertensiekoekies deur Puntr te stel nie. Wanneer dit aan is, kan derde partye,
            insluitend Google, koekies in jou blaaier plaas en lees (of soortgelyke identifiseerders
            en webbakens gebruik) om advertensies te wys, te beperk hoe gereeld jy dieselfde
            advertensie sien, advertensies te meet en bedrog te voorkom. Google kan jou besoeke aan
            Puntr en ander webwerwe gebruik om jou advertensies volgens jou belangstellings te wys.
            Google gebruik hierdie inligting onder sy eie privaatheidsbeleid; sien hoe Google
            inligting gebruik van werwe wat sy dienste gebruik by{" "}
            <a
              className="underline"
              href="https://policies.google.com/technologies/partner-sites"
              target="_blank"
              rel="noreferrer"
            >
              policies.google.com/technologies/partner-sites
            </a>
            . Jy kan gepersonaliseerde advertensies van Google afskakel by{" "}
            <a
              className="underline"
              href="https://adssettings.google.com"
              target="_blank"
              rel="noreferrer"
            >
              adssettings.google.com
            </a>
            , en gepersonaliseerde advertensies van ander advertensiemaatskappye by{" "}
            <a
              className="underline"
              href="https://www.aboutads.info"
              target="_blank"
              rel="noreferrer"
            >
              www.aboutads.info
            </a>
            . Puntr Pro-lede sal nie hierdie advertensies sien nie, en bladsye met
            Google-advertensies sal nie bookmaker-advertensies hê nie. Ons gee nie jou naam,
            e-posadres of rekeningbesonderhede aan Google nie. [attorney review]
          </p>
        </section>

        <p className="text-xs">Slegs 18+. Dobbel kan verslawend wees. Hulplyn: 0800 006 008.</p>
      </div>
    </AppShell>
  );
}
