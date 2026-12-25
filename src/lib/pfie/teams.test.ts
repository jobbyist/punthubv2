import { describe, expect, it } from "vitest";

import { normaliseTeam } from "./teams";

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
