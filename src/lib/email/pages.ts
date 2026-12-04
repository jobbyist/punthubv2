/** The API returns at most 1000 rows a request, and long id lists overflow the request URL. */
export const PAGE = 1000;
export const ID_BATCH = 100;

interface Page<T> {
  data: T[] | null;
  error: { message: string } | null;
}

/** Reads every row, a page at a time. Throws rather than return a partial list. */
export async function allRows<T>(read: (from: number, to: number) => PromiseLike<Page<T>>) {
  const out: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await read(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    out.push(...(data ?? []));
    if ((data?.length ?? 0) < PAGE) return out;
  }
}

export function batches<T>(items: T[], size = ID_BATCH): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}
