import { describe, expect, it } from 'vitest';
import { BlockedUrlError, findSafeAddress, isPublicAddress } from './url-safety.js';

describe('isPublicAddress', () => {
  it.each(['8.8.8.8', '93.184.215.14', '172.32.0.1', '2606:4700::6810:84e5'])('allows %s', (address) => {
    expect(isPublicAddress(address)).toBe(true);
  });

  it.each([
    '0.0.0.0',
    '10.1.2.3',
    '100.64.0.1',
    '127.0.0.1',
    '169.254.169.254',
    '172.16.0.1',
    '192.168.1.1',
    '224.0.0.1',
    '255.255.255.255',
    '::',
    '::1',
    'fc00::1',
    'fd00:ec2::254',
    'fe80::1',
    'ff02::1',
    '::ffff:127.0.0.1',
    '::ffff:7f00:1',
    '64:ff9b::7f00:1',
    '2002:7f00:1::',
    '2001:db8::1',
    'not an address',
  ])('refuses %s', (address) => {
    expect(isPublicAddress(address)).toBe(false);
  });
});

describe('findSafeAddress', () => {
  const find = (url: string, allowed: string[] = []) => findSafeAddress(new URL(url), allowed);

  it.each([
    'http://localhost/',
    'http://127.1/',
    'http://2130706433/', // 127.0.0.1 as one number
    'http://0x7f000001/', // 127.0.0.1 in hex
    'http://[::1]/',
    'http://[::ffff:10.0.0.1]/',
    'file:///etc/passwd',
  ])('refuses %s', async (url) => {
    await expect(find(url)).rejects.toThrow(BlockedUrlError);
  });

  it('allows a private host only with the exact port we listed', async () => {
    await expect(find('http://localhost:3002/', ['localhost:3002'])).resolves.toBeDefined();
    await expect(find('http://localhost:5434/', ['localhost:3002'])).rejects.toThrow(BlockedUrlError);
  });
});
