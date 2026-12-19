/** True only for http(s) URLs; blocks javascript:, data:, file: and custom schemes from server data. */
export function isSafeWebUrl(url: string): boolean {
  try {
    const { protocol } = new URL(url);
    return protocol === "https:" || protocol === "http:";
  } catch {
    return false;
  }
}
