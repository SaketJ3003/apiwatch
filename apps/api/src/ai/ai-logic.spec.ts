import { describe, expect, it, vi } from 'vitest';
import { buildEvidence } from './evidence.js';
import { groupErrorLines } from './log-groups.js';
import { redact } from './redact.js';
import { samples } from './samples/incidents.js';
import { BadAnswerError, readAnswer, suggestCause } from './suggest-cause.js';

describe('redact', () => {
  it.each([
    ['password=hunter2 next', 'hunter2'],
    ['{"apiKey": "abc-123", "user": 5}', 'abc-123'],
    ['DB_PASSWORD: "two words"', 'two words'],
    ['Authorization: Bearer abc.def', 'abc.def'],
    ['sent bearer abcdefghijk to host', 'abcdefghijk'],
    ['Cookie: a=1; session=xyz', 'xyz'],
    ['postgres://admin:letmein@db/orders', 'letmein'],
    ['token eyJhbGciOi.eyJzdWIi.c2lnbg', 'eyJzdWIi'],
    ['using gsk_a1B2c3D4e5F6g7H8i9J0', 'a1B2c3D4'],
    ['id 5f4dcc3b5aa765d61d8327deb882cf99', '5f4dcc3b'],
    ['mail to riya@example.co.in failed', 'riya'],
    ['from 203.0.113.7:443', '203.0.113.7'],
    ['from 2001:db8::1 refused', '2001:db8::1'],
    ['-----BEGIN RSA PRIVATE KEY-----\nMIIabc\n-----END RSA PRIVATE KEY-----', 'MIIabc'],
  ])('hides the private part of "%s"', (text, secret) => {
    expect(redact(text)).not.toContain(secret);
  });

  it('keeps ordinary text, times and versions', () => {
    const line = '12:22:05 ERROR v2.3 database timeout after 5000 ms on /orders (token expired)';
    expect(redact(line)).toBe(line);
  });
});

it('groups lines that differ only in numbers, and ignores lines without errors', () => {
  const log = ['2026-01-15T12:22:01Z ERROR timeout after 5000 ms', '2026-01-15T12:22:02Z ERROR timeout after 5100 ms', 'INFO ok', 'ERROR disk full'];
  expect(groupErrorLines(log.join('\n'))).toEqual([
    { example: 'ERROR timeout after 5000 ms', count: 2 },
    { example: 'ERROR disk full', count: 1 },
  ]);
});

const firstSample = samples[0];
if (!firstSample) throw new Error('No samples');
const evidence = buildEvidence(firstSample.facts);

it('writes numbered evidence with its own counts', () => {
  expect(evidence.map(({ id, text }) => `${id} ${text}`)).toEqual([
    'E1 Payments API began slowing at 12:22 UTC. It usually takes 200 ms and reached 640 ms.',
    'E2 Release v2.3 came out 4 minutes before the trouble began. Its note: "New order history query"',
    'E3 87 of 100 log lines (87%) say: "ERROR database connection timeout: pool exhausted after 5000 ms"',
    'E4 None of the 5 other monitors had trouble at the same time.',
  ]);
});

describe('answers', () => {
  const good = { enough_evidence: true, cause: 'Release v2.3 uses up the connections', check_first: 'The pool', evidence_ids: ['E2', 'E3'] };
  const read = (changes: object) => readAnswer(JSON.stringify({ ...good, ...changes }), evidence);

  it('accepts a good answer', () => {
    expect(read({})).toEqual({ cause: good.cause, checkFirst: 'The pool', usedIds: ['E2', 'E3'] });
  });

  it('accepts "not enough evidence"', () => {
    expect(read({ enough_evidence: false, cause: '', evidence_ids: [] }).cause).toBeNull();
  });

  it.each([
    ['evidence that does not exist', { evidence_ids: ['E9'] }],
    ['no evidence', { evidence_ids: [] }],
    ['an empty cause', { cause: ' ' }],
    ['a made-up number', { cause: 'About 95% of requests failed' }],
    ['an unknown field', { extra: 1 }],
  ])('refuses %s', (_, changes) => {
    expect(() => read(changes)).toThrow(BadAnswerError);
  });

  it('refuses text that is not JSON', () => {
    expect(() => readAnswer('Sure! Here is the cause', evidence)).toThrow(BadAnswerError);
  });

  it('asks once more after a bad answer, but not after a connection problem', async () => {
    const ask = vi.fn().mockResolvedValueOnce('oops').mockResolvedValueOnce(JSON.stringify(good));
    expect((await suggestCause({ ask }, evidence)).cause).toBe(good.cause);
    const broken = vi.fn().mockRejectedValue(new Error('status 500'));
    await expect(suggestCause({ ask: broken }, evidence)).rejects.toThrow('status 500');
    expect(broken).toHaveBeenCalledTimes(1);
  });
});
