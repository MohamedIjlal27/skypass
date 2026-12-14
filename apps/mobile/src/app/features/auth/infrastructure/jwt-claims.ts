export type Claims = Record<string, unknown>;

/** Reads the payload without verifying the signature; only for tokens received straight from the token endpoint over TLS. */
export function decodeClaims(jwt: string): Claims {
  const payload = jwt.split('.')[1];
  if (!payload) throw new Error('Malformed JWT');
  const padded = payload
    .replace(/-/g, '+')
    .replace(/_/g, '/')
    .padEnd(Math.ceil(payload.length / 4) * 4, '=');
  const bytes = Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes)) as Claims;
}
