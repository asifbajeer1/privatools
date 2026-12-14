export function buildAdsTxt(publisher: string | undefined) {
  if (!publisher || !/^ca-pub-[0-9]{16}$/.test(publisher)) return null;
  return `google.com, ${publisher.slice(3)}, DIRECT, f08c47fec0942fa0\n`;
}
