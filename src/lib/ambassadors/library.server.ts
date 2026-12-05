/** The library files are bundled into server code only, so they have no public URL. */
const files = import.meta.glob<string>("./library-files/*", {
  query: "?inline",
  import: "default",
});

export async function libraryBytes(file: string): Promise<Uint8Array> {
  const load = files[`./library-files/${file}`];
  if (!load) throw new Error("File missing.");
  const url = await load();
  return new Uint8Array(Buffer.from(url.slice(url.indexOf(",") + 1), "base64"));
}

export async function librarySizes(): Promise<Record<string, number>> {
  const entries = await Promise.all(
    Object.keys(files).map(async (path) => {
      const name = path.slice(path.lastIndexOf("/") + 1);
      return [name, (await libraryBytes(name)).length] as const;
    }),
  );
  return Object.fromEntries(entries);
}
