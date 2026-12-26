/**
 * Afrikaans translation of /affiliate-disclosure. The English route file is the version that applies; keep this
 * in step with it (Admin > Translations marks the review stale when either file changes).
 */
import { AppShell, PageHeading } from "@/components/layout/app-shell";
import { LegalTranslationNotice } from "@/components/legal-translation-notice";

export function AffiliateDisclosureAf() {
  return (
    <AppShell>
      <PageHeading
        art="shield"
        title="Openbaarmaking oor geaffilieerde skakels"
        subtitle="Hoe advertensies en geaffilieerde skakels werk, en hoe kommersiële verhoudings apart van voorspellings en ranglyste gehou word."
      />
      <LegalTranslationNotice />
      <div className="card-surface space-y-4 p-6 text-sm leading-relaxed text-muted-foreground sm:p-8">
        <p>
          Puntr South Africa word deur Gravitas Industries (Pty) Ltd (CK No.: 2024/596436/07), 'n
          maatskappy wat in Suid-Afrika geregistreer is, bedryf.
        </p>
        <p>
          Puntr kan 'n kommissie verdien as jy op 'n vennootskakel klik en by daardie vennoot
          registreer. Elke sulke skakel is gemerk &quot;Advertensie&quot;. 'n Vennoot verskyn eers
          nadat ons sy lisensie nagegaan en aangeteken het. Waar ons nog nie advertensiemateriaal
          van die vennoot het nie, gebruik die eenheid Puntr se eie standaardbewoording. Waar 'n
          vennoot slegs 'n buitelandse lisensie het (tans 1xBet, Curaçao), sê elke
          advertensie-eenheid dit en waarsku dat dit dalk nie wettig is waar jy woon nie.
        </p>
        <p>
          Wedstrydkaarte kan &apos;n deel bevat wat &quot;Ad&quot; gemerk is, met &apos;n
          vennoot-beroepswedder se pryse vir die uitslag, of &apos;n skakel na daardie wedder.
          Elkeen maak ons vennootskakel oop. Die pryse kom van &apos;n kansdatadiens en wys wanneer
          ons dit gelees het. Ons haal &apos;n prys af sodra dit ses uur oud is, en dit kan voor dan
          verander. Dit is nie Puntr se kanse nie, dit rangskik nie wedders teen mekaar nie, en jou
          keuse gebruik altyd Puntr se eie kanse.
        </p>
        <p>
          Vennootskakels bevat nooit jou naam, e-pos of enige ander persoonlike inligting nie.
          Klik-opsporing word slegs aangeskakel as jy dit in{" "}
          <a className="underline" href="/cookies">
            Privaatheidskeuses
          </a>{" "}
          aanvaar. Advertensies word nie gewys aan iemand wat nie bevestig het dat hulle 18+ is nie,
          of wat op 'n blaaskans is nie. Elke vennootbanier, -kaart, -teksskakel en
          volskermadvertensie is gemerk &quot;Geborg&quot; of &quot;Advertensie&quot;. Puntr
          Pro-lede blaai sonder advertensies. Geen vennootbanier of volskermadvertensie word op
          aanmeld-, rekening-, betaal-, hulp- of regsbladsye, of in Fantasy Arena, gewys nie.
          Vennootadvertensies wys tussen wedstryde, op wedstryd-, regstreekse telling- en
          uitslagbladsye, op die tuisblad en in die sykolom. Ons kan ook 'n gemerkte
          vennootadvertensie tussen antwoorde in PUNT AI wys (afgeskakel totdat 'n vennoot daardie
          plasing goedkeur): nooit binne 'n antwoord nie, nooit gekies uit wat jy getik het nie,
          hoogstens twee per besoek, en nooit tydens 'n blaaskans of na 'n boodskap wat op
          dobbelskade dui nie.
        </p>
        <p>
          Sommige belonings wat jy met PuntPoints kan inruil, word deur vennote befonds. Geborgde
          belonings sê wie dit borg. Wedkoopbewyse, as ons dit aanbied, is vennootpromosies: dit is
          gemerk &quot;Advertensie&quot;, word slegs gewys aan lede wat 18+ is en nie op 'n
          blaaskans is nie, en dra die boodskap oor verantwoordelike dobbelary. Vennote ontvang nie
          jou persoonlike inligting nie.
        </p>
        <p>
          Puntr bedryf ook 'n afsonderlike lede-verwysingsprogram. Goedgekeurde verwysers kan 10–30%
          herhalende kommissie op kwalifiserende Puntr Pro-intekeningsinkomste verdien wanneer 'n
          verwysde lid 'n betalende Pro-intekenaar word. Hierdie kommissie hou verband met
          Puntr-intekeninge, nie boekmakerdeposito's, insette, verliese of winste nie. Tariewe,
          toeskrywing en betalingsvoorwaardes word deur die goedgekeurde programooreenkoms bepaal.
          Sien die{" "}
          <a className="underline" href="/referrals">
            verwysingsprogram
          </a>
          .
        </p>
        <p>
          Kommersiële vennote beheer of beïnvloed nie Puntr se keuses, uitslae,
          voorspellingsbeoordelings, redaksionele inhoud of ranglyste nie.
        </p>
        <p className="text-xs">
          Slegs 18+. Bepalings en voorwaardes geld. Dobbel kan verslawend wees. Hulplyn: 0800 006
          008.
        </p>
      </div>
    </AppShell>
  );
}
