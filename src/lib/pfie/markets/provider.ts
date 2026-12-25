import type { OddsFixtureRef, OddsProvider, OddsProviderQuote } from "./types";

export type { OddsFixtureRef, OddsProvider, OddsProviderQuote } from "./types";

/**
 * Registry for source-specific adapters.
 * Prediction-market and bookmaker prices share a quote envelope but retain distinct
 * source kinds and raw price formats. Providers must fail closed by competition.
 */
export class OddsProviderRegistry {
  private readonly providers = new Map<string, OddsProvider>();

  register(provider: OddsProvider): void {
    if (this.providers.has(provider.key)) {
      throw new Error("Odds provider already registered: " + provider.key);
    }
    this.providers.set(provider.key, provider);
  }

  get(key: string): OddsProvider | undefined {
    return this.providers.get(key);
  }

  forCompetition(competition: string): OddsProvider[] {
    return [...this.providers.values()].filter((provider) =>
      provider.supportsCompetition(competition),
    );
  }

  async quotesForFixtures(fixtures: readonly OddsFixtureRef[]): Promise<OddsProviderQuote[]> {
    const grouped = new Map<OddsProvider, OddsFixtureRef[]>();
    for (const fixture of fixtures) {
      for (const provider of this.forCompetition(fixture.competition)) {
        const current = grouped.get(provider) ?? [];
        current.push(fixture);
        grouped.set(provider, current);
      }
    }

    const results = await Promise.all(
      [...grouped.entries()].map(([provider, supportedFixtures]) =>
        provider.getQuotes(supportedFixtures),
      ),
    );
    return results.flat();
  }
}
