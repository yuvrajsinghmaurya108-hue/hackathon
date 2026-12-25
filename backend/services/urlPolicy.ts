import dns from 'node:dns/promises';
import ipaddr from 'ipaddr.js';
import { config } from '../config.ts';

/** An error whose message is safe and useful to show to the user. */
export class UserError extends Error {}

export function isPublicAddress(address: string): boolean {
  // process() unwraps IPv4-mapped IPv6, so ::ffff:127.0.0.1 is seen as loopback.
  return ipaddr.isValid(address) && ipaddr.process(address).range() === 'unicast';
}

export function isApprovedHost(hostname: string, allowed: string[] = config.allowedHosts): boolean {
  const host = hostname.toLowerCase().replace(/\.$/, '');
  return allowed.some((entry) => entry === '*' || host === entry || host.endsWith(`.${entry}`));
}

/** Checks everything that can be checked without DNS. Returns a URL. */
export function parseApprovedUrl(input: string, base?: string | URL): URL {
  let url: URL;
  try {
    url = new URL(input, base);
  } catch {
    throw new UserError('Enter a full website URL, such as https://www.saucedemo.com');
  }
  if (!['http:', 'https:'].includes(url.protocol)) {
    throw new UserError('Only http and https URLs can be tested.');
  }
  if (url.username || url.password) throw new UserError('Remove the username and password from the URL.');
  if (url.port) throw new UserError('Only the standard web ports (80 and 443) can be tested.');
  if (!isApprovedHost(url.hostname)) {
    throw new UserError(
      `${url.hostname} is not an approved site. If you have permission to test it, add it to ALLOWED_HOSTS in backend/.env and restart the backend.`,
    );
  }
  return url;
}

/** Resolves a hostname and returns one address, only if every address is public. */
export async function resolvePublicHost(hostname: string): Promise<string> {
  const host = hostname.replace(/^\[|\]$/g, '');
  let addresses: { address: string }[];
  try {
    addresses = ipaddr.isValid(host) ? [{ address: host }] : await dns.lookup(host, { all: true });
  } catch {
    throw new UserError(`Could not find ${host}. Check the URL and your internet connection.`);
  }
  if (!addresses.length || !addresses.every(({ address }) => isPublicAddress(address))) {
    throw new UserError(`${host} points to a private or local network address, which is blocked.`);
  }
  return (addresses.find(({ address }) => ipaddr.IPv4.isValid(address)) ?? addresses[0]).address;
}

/** The first line of an error message. Playwright adds long logs after it. */
export function errorSummary(error: unknown): string {
  return (error instanceof Error ? error.message : String(error)).split('\n')[0];
}
