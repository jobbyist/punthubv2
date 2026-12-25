import { describe, expect, it } from "vitest";

import { corroborate } from "./corroborate";
import { normaliseTeam, resolveTeam } from "./teams";
import type { KnownFixture, Observation } from "./types";

describe("Bundesliga publisher aliases", () => {
  it("normalises Hamburg and Cologne to their canonical Bundesliga clubs", () => {
    expect(normaliseTeam("Hamburg")).toBe("hamburger sv");
    expect(normaliseTeam("Hamburger SV")).toBe("hamburger sv");
    expect(normaliseTeam("Cologne")).toBe("koln");
    expect(normaliseTeam("1. FC Köln")).toBe("koln");
  });
});

describe("CAF team identity", () => {
  it("keeps FAR as part of FAR Rabat rather than stripping it as a publisher code", () => {
    expect(normaliseTeam("FAR Rabat")).toBe("royal armed forces");
    expect(normaliseTeam("AS FAR Rabat")).toBe("royal armed forces");
  });

  it("normalises 1º de Agosto to the canonical Primeiro de Agosto name", () => {
    expect(normaliseTeam("1º de Agosto")).toBe("primeiro de agosto");
    expect(normaliseTeam("Primeiro de Agosto")).toBe("primeiro de agosto");
  });

  it("normalises the Club Sportif Sfaxien publisher name to CS Sfaxien", () => {
    expect(normaliseTeam("Club Sportif Sfaxien")).toBe("cs sfaxien");
    expect(normaliseTeam("CS Sfaxien")).toBe("cs sfaxien");
  });

  it("normalises Black Bulls publisher aliases to the CAF table identity", () => {
    expect(normaliseTeam("Black Bulls Maputo")).toBe("black bulls");
    expect(normaliseTeam("Associação Black Bulls")).toBe("black bulls");
  });

  it("normalises the Réal Bamako accent consistently", () => {
    expect(normaliseTeam("Réal Bamako")).toBe("real bamako");
    expect(normaliseTeam("Real Bamako")).toBe("real bamako");
  });
});

describe("German and CAF publisher aliases", () => {
  it("normalises numbered German club prefixes", () => {
    expect(normaliseTeam("1. FC Union Berlin")).toBe(normaliseTeam("Union Berlin"));
  });

  it("normalises 1º de Agosto to Primeiro de Agosto", () => {
    expect(normaliseTeam("1º de Agosto")).toBe("primeiro de agosto");
  });

  it("normalises Club Sportif Sfaxien to CS Sfaxien", () => {
    expect(normaliseTeam("Club Sportif Sfaxien")).toBe("cs sfaxien");
  });
});

describe("Bundesliga publisher aliases", () => {
  it("normalises Hamburg and Cologne to their canonical Bundesliga clubs", () => {
    expect(normaliseTeam("Hamburg")).toBe("hamburger sv");
    expect(normaliseTeam("Hamburger SV")).toBe("hamburger sv");
    expect(normaliseTeam("Cologne")).toBe("koln");
    expect(normaliseTeam("1. FC Köln")).toBe("koln");
  });
});

describe("trade-mark and similar symbols", () => {
  it("ignores ®, ™, ℠ and © in team names", () => {
    const plain = normaliseTeam("Banyana Banyana");
    for (const name of [
      "Banyana Banyana®",
      "Banyana Banyana™",
      "Banyana Banyana℠",
      "Banyana® Banyana",
      "Banyana Banyana ©",
      " Banyana Banyana ® ",
    ]) {
      expect(normaliseTeam(name)).toBe(plain);
    }
    expect(normaliseTeam("Uzbekistan™")).toBe("uzbekistan");
  });
});

describe("duplicate spellings seen on 12 Dec 2026", () => {
  const same: [string, string][] = [
    ["AS FAR", "FAR Rabat"],
    ["Ahli Tripoli", "Al Ahli Tripoli"],
    ["Brest", "Stade Brestois 29"],
    ["Rennes", "Stade Rennais FC"],
    ["LOSC Lille", "Lille OSC"],
    ["Olympique Lyonnais", "Olympique Lyon"],
    ["Hearts", "Heart of Midlothian"],
    ["Aarhus", "AGF"],
    ["Hapoel Be'er Sheva", "Hapoel Beer-Sheva"],
    ["Iberia Tbilisi", "FC Iberia 1999"],
    ["Primeiro de Agosto", "1º de Agosto"],
    ["South Africa", "Bafana Bafana"],
    ["Queens Park Rangers", "QPR"],
    ["Sheffield United", "Sheffield Utd"],
  ];
  it.each(same)("%s and %s are one club", (a, b) => {
    expect(normaliseTeam(a)).toBe(normaliseTeam(b));
  });
  it("keeps Banyana Banyana, Paris FC and PSG apart", () => {
    expect(normaliseTeam("Banyana Banyana")).not.toBe(normaliseTeam("Bafana Bafana"));
    expect(normaliseTeam("Paris FC")).not.toBe(normaliseTeam("Paris Saint-Germain"));
  });
});

describe("feed team aliases (19 Dec 2026)", () => {
  it("matches ESPN and English names to the stored club", () => {
    expect(normaliseTeam("Hamburg SV")).toBe(normaliseTeam("Hamburger SV"));
    expect(normaliseTeam("Red Star Belgrade")).toBe(normaliseTeam("Crvena Zvezda"));
    expect(normaliseTeam("Bodo/Glimt")).toBe(normaliseTeam("Bodø/Glimt"));
    expect(normaliseTeam("F.C. København")).toBe(normaliseTeam("FC Copenhagen"));
    // Red Star FC (Paris) stays its own club.
    expect(normaliseTeam("Red Star FC")).not.toBe(normaliseTeam("Crvena Zvezda"));
  });
  it("matches ESPN's C.D. Nacional with Nacional Madeira", () => {
    expect(normaliseTeam("C.D. Nacional")).toBe(normaliseTeam("Nacional Madeira"));
  });
});

describe("Duplicate fixture spellings found on 19 Dec 2026", () => {
  it("treats AZ and AZ Alkmaar as one club", () => {
    expect(normaliseTeam("AZ")).toBe(normaliseTeam("AZ Alkmaar"));
  });

  it("treats Dundee Utd and Dundee United as one club, but keeps Dundee separate", () => {
    expect(normaliseTeam("Dundee Utd")).toBe("dundee united");
    expect(normaliseTeam("Dundee United")).toBe("dundee united");
    expect(normaliseTeam("Dundee")).toBe("dundee");
  });

  it("treats N.E.C. and N.E.C. Nijmegen as one club", () => {
    expect(normaliseTeam("N.E.C.")).toBe(normaliseTeam("N.E.C. Nijmegen"));
  });

  it("agrees on every alias pair that produced a stored duplicate", () => {
    const pairs: [string, string][] = [
      ["Petro Atlético", "Petro de Luanda"],
      ["Sporting", "Sporting CP"],
      ["Hapoel Be'er Sheva", "Hapoel Beer-Sheva"],
      ["Sheffield Utd", "Sheffield United"],
      ["West Brom", "West Bromwich Albion"],
      ["Slavia Prague", "Slavia Praha"],
    ];
    for (const [a, b] of pairs) expect(normaliseTeam(a)).toBe(normaliseTeam(b));
  });
});

describe("Dundee and Dundee United (25 Dec 2026)", () => {
  it("never reads one as a short form of the other", () => {
    expect(resolveTeam("Dundee", ["Dundee United", "Rangers"])).toBeNull();
    expect(resolveTeam("Dundee FC", ["Dundee United"])).toBeNull();
    expect(resolveTeam("Dundee United", ["Dundee", "Rangers"])).toBeNull();
    expect(resolveTeam("Dundee Utd", ["Dundee", "Dundee United"])).toBe("Dundee United");
    expect(resolveTeam("Dundee FC", ["Dundee", "Dundee United"])).toBe("Dundee");
  });

  it("still accepts ordinary short names", () => {
    expect(resolveTeam("Leverkusen", ["Bayer Leverkusen", "Mainz"])).toBe("Bayer Leverkusen");
  });

  it("stores Rangers v Dundee as its own match when only Dundee United is known", () => {
    const kickoffUtc = "2026-12-30T19:45:00.000Z";
    const known: KnownFixture[] = [
      {
        providerRef: "scottish-prem:2026:dundee-united:celtic",
        home: "Dundee United",
        away: "Celtic",
        kickoffAt: kickoffUtc,
        status: "scheduled",
      },
    ];
    const observation = {
      source: 1,
      home: "Rangers",
      away: "Dundee",
      date: "2026-12-30",
      status: "scheduled",
      homeScore: null,
      awayScore: null,
      kickoffUtc,
      domain: "spfl.co.uk",
      tier: "official",
    } as unknown as Observation;
    const { decisions } = corroborate({
      competitionKey: "scottish-prem",
      season: 2026,
      observations: [observation],
      known,
    });
    expect(decisions.map((d) => d.providerRef)).toEqual(["scottish-prem:2026:rangers:dundee"]);
  });
});

describe("Club Brugge and Cercle Brugge (25 Dec 2026)", () => {
  it("never reads one as a short form of the other", () => {
    expect(resolveTeam("Club Brugge", ["Cercle Brugge KSV", "KAA Gent"])).toBeNull();
    expect(resolveTeam("Club Brugge KV", ["Cercle Brugge KSV"])).toBeNull();
    expect(resolveTeam("Cercle Brugge", ["Club Brugge", "KAA Gent"])).toBeNull();
    expect(resolveTeam("Cercle Brugge", ["Club Brugge", "Cercle Brugge KSV"])).toBe(
      "Cercle Brugge KSV",
    );
  });

  it("still matches longer spellings of the same club", () => {
    expect(resolveTeam("Club Brugge KV", ["Club Brugge", "Cercle Brugge KSV"])).toBe("Club Brugge");
    expect(resolveTeam("Club Brugge", ["Club Brugge KV", "Arsenal"])).toBe("Club Brugge KV");
  });
});

describe("Other names that sit inside another team's name (25 Dec 2026)", () => {
  it("keeps Inter and AC Milan apart, whichever is already known", () => {
    for (const inter of ["Inter", "Inter Milan", "Internazionale", "FC Inter"]) {
      expect(resolveTeam(inter, ["Milan", "Sassuolo"])).toBeNull();
      expect(resolveTeam(inter, ["AC Milan", "Sassuolo"])).toBeNull();
      expect(resolveTeam(inter, ["Milan", "Inter Milan"])).toBe("Inter Milan");
    }
    for (const milan of ["Milan", "AC Milan"]) {
      expect(resolveTeam(milan, ["Inter Milan", "Sassuolo"])).toBeNull();
      expect(resolveTeam(milan, ["Inter Milan", "Milan"])).toBe("Milan");
    }
  });

  it("stores Lazio v Inter as its own match when only Milan is known", () => {
    const kickoffUtc = "2027-01-06T19:45:00.000Z";
    const known: KnownFixture[] = [
      {
        providerRef: "seriea:2026:milan:fiorentina",
        home: "Milan",
        away: "Fiorentina",
        kickoffAt: "2027-01-05T19:45:00.000Z",
        status: "scheduled",
      },
    ];
    const observation = {
      source: 1,
      home: "Lazio",
      away: "Inter",
      date: "2027-01-06",
      status: "scheduled",
      homeScore: null,
      awayScore: null,
      kickoffUtc,
      domain: "legaseriea.it",
      tier: "official",
    } as unknown as Observation;
    const { decisions } = corroborate({
      competitionKey: "seriea",
      season: 2026,
      observations: [observation],
      known,
    });
    expect(decisions.map((d) => d.providerRef)).toEqual(["seriea:2026:lazio:inter-milan"]);
  });

  it.each([
    ["Al Ahly", "Al Ahli Tripoli"],
    ["Al Ahly", "Al Ahly Tripoli"],
    ["Al Riyadh", "Al Shabab FC Riyadh"],
    ["Al Riyadh", "Al Hilal Riyadh"],
    ["Al Riyadh", "Al Nassr Riyadh"],
    ["Marseille", "US Marseille Endoume"],
    ["FC Rouen", "Quevilly-Rouen"],
    ["Guinea", "Guinea-Bissau"],
    ["Guinea", "Equatorial Guinea"],
    ["Guinea", "Eq. Guinea"],
    ["Sudan", "South Sudan"],
    ["Congo", "DR Congo"],
    ["Congo", "Congo DR"],
  ])("never reads %s as %s, or the other way round", (a, b) => {
    expect(normaliseTeam(a)).not.toBe(normaliseTeam(b));
    expect(resolveTeam(a, [b, "Arsenal"])).toBeNull();
    expect(resolveTeam(b, [a, "Arsenal"])).toBeNull();
    expect(resolveTeam(a, [a, b])).toBe(a);
    expect(resolveTeam(b, [a, b])).toBe(b);
  });

  it("still reads longer spellings as the same team", () => {
    const pairs: [string, string][] = [
      ["Al Shabab FC Riyadh", "Al Shabab"],
      ["Al Hilal Riyadh", "Al Hilal"],
      ["Al Ahly Cairo", "Al Ahly"],
      ["Olympique de Marseille", "Marseille"],
      ["FC Rouen 1899", "FC Rouen"],
    ];
    for (const [long, short] of pairs)
      expect(resolveTeam(long, [short, "Al Riyadh", "Al Ahli Tripoli"])).toBe(short);
    expect(normaliseTeam("Congo DR")).toBe(normaliseTeam("DR Congo"));
    expect(normaliseTeam("Al Ahly Tripoli")).toBe(normaliseTeam("Ahli Tripoli"));
  });

  it("treats AC Douane and AS Douanes as one club", () => {
    expect(normaliseTeam("AC Douane")).toBe(normaliseTeam("AS Douanes"));
    expect(resolveTeam("AS Douanes (MTN)", ["AC Douane", "CR Belouizdad"])).toBe("AC Douane");
  });

  it("treats every spelling of Union Saint-Gilloise as one club", () => {
    for (const name of [
      "Royale Union Saint-Gilloise",
      "Union Saint-Gilloise",
      "R. Union Saint-Gilloise",
      "Union St. Gilloise",
      "Union St.Gilloise",
      "Union SG",
    ])
      expect(normaliseTeam(name)).toBe(normaliseTeam("Union St.-Gilloise"));
  });
});
