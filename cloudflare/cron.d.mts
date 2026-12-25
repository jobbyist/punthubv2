export const JOBS: Record<string, string[]>;
export function runScheduled(
  cron: string,
  env: Record<string, string | undefined>,
  fetchApp: (request: Request) => Promise<Response> | Response,
): Promise<{ path: string; status: number }[]>;
