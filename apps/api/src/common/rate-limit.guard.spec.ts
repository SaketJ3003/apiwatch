import { expect, it } from 'vitest';
import { visitorAddress } from './rate-limit.guard.js';

const request = { ip: '10.0.0.1', headers: { 'cf-connecting-ip': '203.0.113.7' } };

it('counts visitors, not the proxy in front of us', () => {
  expect(visitorAddress(request, 'cf-connecting-ip')).toBe('203.0.113.7');
});

it('ignores the header when no proxy is set up, because then anyone could fake it', () => {
  expect(visitorAddress(request)).toBe('10.0.0.1');
});
