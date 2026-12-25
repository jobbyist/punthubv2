/**
 * Afrikaans translation of /cookies (Privacy choices). The English route file is the version that applies and
 * owns the consent logic; this component only renders the translated page. Keep it in step with the English page.
 */
import { AppShell, PageHeading } from "@/components/layout/app-shell";
import { LegalTranslationNotice } from "@/components/legal-translation-notice";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";

export function CookiesAf({
  analytics,
  affiliate,
  pfieLearning,
  setAnalytics,
  setAffiliate,
  setPfieLearning,
  save,
}: {
  analytics: boolean;
  affiliate: boolean;
  pfieLearning: boolean;
  setAnalytics: (v: boolean) => void;
  setAffiliate: (v: boolean) => void;
  setPfieLearning: (v: boolean) => void;
  save: (analytics: boolean, affiliate: boolean, pfieLearning: boolean) => void;
}) {
  return (
    <AppShell>
      <PageHeading
        art="shield"
        title="Privaatheidskeuses"
        subtitle="Koekies en opsporing op Puntr. Alles wat opsioneel is, is af tensy jy dit aanskakel."
      />
      <LegalTranslationNotice />
      <div className="mx-auto max-w-3xl space-y-6 px-4 py-8">
        <p className="text-sm leading-relaxed text-muted-foreground">
          Puntr South Africa word deur Gravitas Industries (Pty) Ltd (CK No.: 2024/596436/07), 'n
          maatskappy wat in Suid-Afrika geregistreer is, bedryf.
        </p>
        <section>
          <h2 className="font-display text-lg font-bold">Noodsaaklik (altyd aan)</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Puntr kan nie sonder hierdie werk nie. Dit word slegs gestel om funksies te laat werk
            wat jy gebruik, nie om jou op te spoor nie.
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
            <li>
              Jou aantekensessie, in jou blaaier se berging gehou terwyl jy aangeteken is (en
              uitgevee wanneer jy uitteken).
            </li>
            <li>
              Koekie <code>puntr_consent</code> (180 dae): onthou jou keuses op hierdie bladsy.
            </li>
            <li>
              Koekie <code>puntr_lang</code> (1 jaar): onthou die taal wat jy kies.
            </li>
            <li>
              Koekie <code>puntr_lang_preview</code> (30 dae): word slegs gestel wanneer 'n
              Puntr-admin 'n taal wat nog hersien word, voorskou, sodat die voorskou ná 'n herlaai
              bly.
            </li>
            <li>
              Blaaierberging <code>puntr:ref</code>: die uitnodigingskode van 'n skakel wat jy
              oopgemaak het, gehou totdat jy klaar geregistreer het.
            </li>
            <li>
              Blaaierberging <code>puntr:pending-league</code>: die Mini-Liga se uitnodigingskode
              van 'n skakel wat jy voor registrasie oopgemaak het, sodat jy by daardie liga gevoeg
              word wanneer registrasie klaar is. Uitgevee sodra jy aansluit, of ná 24 uur.
            </li>
            <li>
              Blaaierberging <code>puntr:pending-picks</code>: die uitslae wat jy voor registrasie
              gekies het (die wedstryd en jou keuse), sodat jy dit kan sluit sodra jy 'n rekening
              het. Niks word gestuur voordat jy dit sluit nie. Uitgevee wanneer jy dit sluit, by die
              afskop, of ná 24 uur.
            </li>
            <li>
              Blaaierberging <code>puntr:betslip</code>: die keuses op die strokie wat jy in die
              Betslip Builder saamstel (die wedstryd en jou keuse), sodat dit nog daar is wanneer jy
              terugkom. Niks word gestuur voordat jy die strokie ontleed, stoor of sluit nie. Elke
              keuse word by afskop verwyder, en almal wanneer jy die strokie skoonmaak of sluit.
            </li>
            <li>
              Blaaierberging <code>puntr:ambassador</code>: as jy 'n Puntr-ambassadeur se skakel
              oopmaak, die kode en 'n verwysing vir daardie besoek, vir hoogstens 30 dae of totdat
              jy 'n rekening skep.
            </li>
            <li>
              Blaaierberging <code>puntr:ambassador-visitor</code> (slegs as jy Ontledings aanvaar):
              'n ewekansige blaaier-ID sodat herhaalde besoeke deur ambassadeurskakels een keer
              getel word.
            </li>
            <li>
              Blaaierberging <code>puntr:touch</code> (sessieberging, slegs hierdie oortjie): die
              openbare veldtogmerkers, Puntr-kortskakelkode, ligauitnodiging- of verwysingskode,
              landingsbladsy en tyd van die eerste en laaste veldtogskakel wat jy gevolg het. Dit
              bevat geen persoonlike inligting nie en word nêrens heen gestuur totdat jy 'n rekening
              skep nie, wanneer ons bediener dit saam met jou nuwe rekening aanteken (sien
              Privaatheid, "Veldtogtoekenning vir nuwe rekeninge"). Dit word verwyder as jy die
              oortjie toemaak [prokureur se hersiening].
            </li>
            <li>
              Blaaierberging <code>puntr:security-prompt</code>: onthou dat jy die herinnering oor
              rekeningsekuriteit weggewys het (3 dae).
            </li>
            <li>
              Blaaierberging <code>puntr:context:v1</code>: onthou op hierdie toestel hoeveel keer
              jy al besoek het, die laaste paar Puntr-bladsye en wedstryd wat jy oopgemaak het, en
              wenke wat jy versteek het, sodat Ontdek en die tuisblad die volgende stap kan wys wat
              by jou pas. Dit verlaat nooit jou blaaier nie.
            </li>
            <li>
              Blaaierberging <code>puntr:npi</code>: hoeveel keer die NO PUNT INTENDED-waglysvenster
              gewys is, wanneer, en of jy aangesluit het.
            </li>
            <li>
              Blaaierberging <code>puntr:promo</code>: watter aanbodvensters jy gesien of voltooi
              het, en wanneer, sodat dit nie herhaal word nie. Sessieberging{" "}
              <code>puntr:welcome</code> wys die welkomboodskap een keer ná aanmelding.
            </li>
            <li>
              Blaaierberging <code>puntr:has-account</code>: onthou dat iemand al op hierdie toestel
              aangemeld het, sodat die aanmeldvorm eerste oopmaak.
            </li>
            <li>
              Blaaierberging <code>puntr:punt-ai:history:…</code> en{" "}
              <code>puntr:punt-ai:notch-dismissed</code> en{" "}
              <code>puntr:punt-ai:notch-position</code>: jou PUNT AI-geskiedenis op hierdie toestel
              (tot 60 boodskappe, totdat jy dit uitvee), of jy die PUNT AI-oortjie toegevou het en
              waarheen jy dit gesleep het.
            </li>
            <li>
              Blaaierberging <code>puntr:search:recent</code>: jou laaste ses soektogte op hierdie
              toestel, gewys wanneer jy soek oopmaak. Maak dit skoon in die soekvenster.
            </li>
            <li>
              Blaaier-sessieberging <code>puntr:claim:…</code>: keer dat dieselfde eenmalige
              kontrole vir 'n stigtersplek twee keer in een besoek loop.
            </li>
            <li>
              Blaaier-sessieberging <code>puntr:affiliate-age-confirmed</code>: onthou vir hierdie
              besoek dat jy bevestig het dat jy 18+ is, sodat geborgde vennootaanbiedinge gewys kan
              word.
            </li>
            <li>
              Blaaier-sessieberging <code>puntr:ads:overlay</code>: tel bladsye in hierdie besoek
              sodat 'n volskermadvertensie selde verskyn (hoogstens drie keer 'n besoek, minstens
              drie minute uitmekaar) en nooit op registrasie-, betaal-, hulp- of regsbladsye nie.
              Puntr Pro-lede sien geen advertensies nie.
            </li>
            <li>
              Blaaierberging <code>puntr-theme</code>: onthou of jy die ligte of donker voorkoms
              gekies het.
            </li>
            <li>
              Blaaier-sessieberging <code>puntr-preloaded</code> en <code>puntr-splash</code>: keer
              dat die openingsanimasie twee keer in een besoek speel.
            </li>
            <li>
              Blaaierberging <code>puntr:first-visit</code> en <code>puntr:last-auth-prompt</code>:
              wanneer jy die eerste keer hier was en wanneer ons jou laas genooi het om te
              registreer, sodat die uitnodiging nie te dikwels herhaal word nie.
            </li>
            <li>
              Blaaierberging <code>puntr:popup:…</code>, <code>puntr:npi-promo:dismissed</code>,{" "}
              <code>puntr:home:voucher-banner-dismissed:v1</code>,{" "}
              <code>puntr:kickoff:hidden:v2</code> en <code>puntr:punt-ai:walkthrough</code>: watter
              opspringvensters, baniere, kontrolelyste en gidse jy gesien of toegemaak het, en
              wanneer.
            </li>
            <li>
              Blaaierberging <code>puntr:push-prompt-dismissed-until</code> (14 dae),{" "}
              <code>puntr-pwa-install-dismissed</code> en <code>puntr-pwa-install-hidden</code>, en
              sessieberging <code>puntr:pwa:…</code>: of jy die uitnodigings om kennisgewings aan te
              skakel of die toep te installeer toegemaak het, en die bladsye en tyd in hierdie
              besoek wat bepaal wanneer die installasie-uitnodiging verskyn. Dit bly in jou blaaier.
            </li>
            <li>
              Blaaierberging vir die kortpaaie op jou Ontdek-bladsy: hul volgorde en dié wat jy
              versteek het.
            </li>
            <li>
              Blaaier-sessieberging <code>puntr:topup:return</code> en{" "}
              <code>puntr:topup:question</code>: die bladsy waarop jy was, en &apos;n PUNT AI-vraag
              wat gewag het, terwyl jy krediete koop. Dit word verwyder wanneer dit gebruik is of
              wanneer jy die oortjie toemaak.
            </li>
            <li>
              Blaaier-sessieberging <code>puntr:asset-retry</code>: tel hoe dikwels hierdie oortjie
              herlaai het om &apos;n lêer reg te maak wat nie gelaai het nie, sodat dit nooit aanhou
              herlaai nie.
            </li>
            <li>
              Blaaier-sessieberging <code>puntr:utm</code>: die openbare veldtogmerkers van die
              skakel wat jy gevolg het. Dit word net gestuur as jy Ontledings aanvaar.
            </li>
            <li>
              Blaaier-sessieberging <code>puntr:analytics:…</code> (slegs as jy Ontledings aanvaar):
              &apos;n ewekansige ID vir hierdie besoek en wat reeds getel is.
            </li>
          </ul>
        </section>
        <Separator />
        <section>
          <h2 className="font-display text-lg font-bold">Video (slegs wanneer jy speel druk)</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Die „Kyk na die video”-knoppie op die tuisblad maak 'n YouTube Short oop. Niks van
            YouTube laai voordat jy dit druk nie. Dan laai Google se YouTube-speler vanaf die
            privaatheidsverbeterde domein youtube-nocookie.com, en Google kan inligting op jou
            toestel stoor en jou IP-adres ontvang, soos in Google se eie privaatheidsbeleid
            uiteengesit. Kies „Kyk op YouTube” of slaan die video oor as jy dit liewer nie wil hê
            nie.
          </p>
        </section>
        <Separator />
        <section className="flex items-start justify-between gap-4">
          <div>
            <Label htmlFor="analytics" className="font-display text-lg font-bold">
              Ontledings
            </Label>
            <p className="mt-1 text-sm text-muted-foreground">
              Tel bladsybesoeke en knoppiegebruik sodat ons Puntr kan verbeter. Word nie vir
              advertensies gebruik nie.
            </p>
          </div>
          <Switch id="analytics" checked={analytics} onCheckedChange={setAnalytics} />
        </section>
        <section className="flex items-start justify-between gap-4">
          <div>
            <Label htmlFor="affiliate" className="font-display text-lg font-bold">
              Geaffilieerde opsporing
            </Label>
            <p className="mt-1 text-sm text-muted-foreground">
              Tel watter gemerkte advertensies, boekmaker-gidskaarte en vennootprofiele gewys en
              geklik word, met 'n sleutel wat daagliks verander, sodat vennote totale kan kry. Geen
              persoonlike inligting word in vennootskakels geplaas nie.
            </p>
          </div>
          <Switch id="affiliate" checked={affiliate} onCheckedChange={setAffiliate} />
        </section>
        <section className="flex items-start justify-between gap-4">
          <div>
            <Label htmlFor="pfie-learning" className="font-display text-lg font-bold">
              PFIE-leerdata (opsioneel)
            </Label>
            <p className="mt-1 text-sm text-muted-foreground">
              Laat Puntr toe om gepseudonimiseerde funksie-interaksies en gepubliseerde keuses te
              gebruik om PFIE se sportintelligensie te verbeter. Apart van ontledings; af tensy jy
              inteken. Jy kan dit onder Rekeningprivaatheid terugtrek.
            </p>
          </div>
          <Switch id="pfie-learning" checked={pfieLearning} onCheckedChange={setPfieLearning} />
        </section>
        <div className="flex flex-wrap gap-3">
          <Button variant="outline" onClick={() => save(false, false, false)}>
            Weier alles
          </Button>
          <Button variant="outline" onClick={() => save(true, true, true)}>
            Aanvaar alles
          </Button>
          <Button onClick={() => save(analytics, affiliate, pfieLearning)}>Stoor keuses</Button>
        </div>
        <p className="text-xs text-muted-foreground">
          Jy moet 18+ wees om Puntr te gebruik. Dobbelhulplyn: 0800 006 008.
        </p>
      </div>
    </AppShell>
  );
}
