const COOKIE_NAME = "csrf_token";
const HEADER_NAME = "x-csrf-token";

function getCookie(name: string): string | undefined {
  if (typeof document === "undefined") return undefined;
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : undefined;
}

export function csrfHeaders(): Record<string, string> {
  const token = getCookie(COOKIE_NAME);
  return token ? { [HEADER_NAME]: token } : {};
}
