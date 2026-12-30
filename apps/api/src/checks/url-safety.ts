import { lookup } from 'node:dns/promises';
import { BlockList, isIP } from 'node:net';

// Addresses on the public internet that are still not for us to call.
const blocked = new BlockList();
const blockedRanges: [address: string, prefix: number][] = [
  ['0.0.0.0', 8], // "this network"
  ['10.0.0.0', 8], // private
  ['100.64.0.0', 10], // shared by internet providers
  ['127.0.0.0', 8], // this computer
  ['169.254.0.0', 16], // link-local, including cloud metadata
  ['168.63.129.16', 32], // Azure's internal services
  ['172.16.0.0', 12], // private
  ['192.0.0.0', 24], // reserved
  ['192.0.2.0', 24], // examples
  ['192.88.99.0', 24], // old IPv6 relay
  ['192.168.0.0', 16], // private
  ['198.18.0.0', 15], // network tests
  ['198.51.100.0', 24], // examples
  ['203.0.113.0', 24], // examples
  ['224.0.0.0', 4], // multicast
  ['240.0.0.0', 4], // reserved and broadcast
];
for (const [address, prefix] of blockedRanges) blocked.addSubnet(address, prefix, 'ipv4');

// Public IPv6 addresses all start with 2000::/3. Everything outside it is refused,
// which covers ::1, private, link-local and IPv4 addresses written as IPv6.
const publicIpv6 = new BlockList();
publicIpv6.addSubnet('2000::', 3, 'ipv6');
blocked.addSubnet('2001::', 23, 'ipv6'); // special uses, including Teredo tunnels
blocked.addSubnet('2001:db8::', 32, 'ipv6'); // examples
blocked.addSubnet('2002::', 16, 'ipv6'); // 6to4, which can hide a private IPv4 address
blocked.addSubnet('3fff::', 20, 'ipv6'); // examples

export function isPublicAddress(address: string): boolean {
  const version = isIP(address);
  if (version === 4) return !blocked.check(address, 'ipv4');
  if (version === 6) return publicIpv6.check(address, 'ipv6') && !blocked.check(address, 'ipv6');
  return false;
}

export class BlockedUrlError extends Error {
  constructor() {
    super("This address is private or reserved, so APIWatch can't check it.");
  }
}

export type SafeAddress = { address: string; family: number };

/**
 * Looks up the URL's host and returns the address to connect to.
 * Refuses the URL if any of its addresses is private, because we can't know which one would be used.
 */
export async function findSafeAddress(url: URL, allowedPrivateHosts: string[]): Promise<SafeAddress> {
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new BlockedUrlError();

  const host = url.hostname.replace(/^\[|\]$/g, ''); // IPv6 addresses have brackets in a URL
  const addresses = await lookup(host, { all: true });
  const first = addresses[0];
  if (!first) throw new BlockedUrlError();

  if (allowedPrivateHosts.includes(url.host)) return first;
  if (!addresses.every(({ address }) => isPublicAddress(address))) throw new BlockedUrlError();
  return first;
}
