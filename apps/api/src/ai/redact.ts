import { isIPv6 } from 'node:net';

// Each rule finds one kind of private text. The order matters: whole headers first, loose guesses last.
const rules: [RegExp, string][] = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(-----END [A-Z ]*PRIVATE KEY-----|$)/g, '[secret]'],
  [/\b((?:set-)?cookie|(?:proxy-)?authorization)(["']?\s*[:=]\s*).+/gi, '$1$2[secret]'],
  [/\b(bearer|basic)\s+[\w.~+/=-]{8,}/gi, '$1 [secret]'],
  // The user name and password in an address, such as postgres://user:password@host
  [/:\/\/[^\s/@]+@/g, '://[secret]@'],
  [
    /([\w-]*(?:password|passwd|pwd|secret|token|api[_-]?key|access[_-]?key|private[_-]?key|session[_-]?id))(["']?\s*[:=]\s*)("[^"]*"|'[^']*'|[^\s,;&}]+)/gi,
    '$1$2[secret]',
  ],
  [/\beyJ[\w-]+\.[\w-]+\.[\w-]*/g, '[secret]'], // login tokens (JWT)
  [/\b(?:sk|pk|rk|re|gsk|gh[pousr]|github_pat|xox[a-z]|AKIA|AIza)[-_]?[\w-]{16,}/g, '[secret]'],
  [/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, '[email]'],
  [/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, '[ip]'],
  // Any long mix of letters and digits is probably a key.
  [/\b(?=\w*\d)(?=\w*[a-z])\w{32,}\b/gi, '[secret]'],
];

/** Removes passwords, tokens, keys, emails and IP addresses. Runs before we save or send any log. */
export function redact(text: string): string {
  const cleaned = rules.reduce((result, [pattern, replacement]) => result.replace(pattern, replacement), text);
  // Times such as 12:22:05 look a little like IPv6, so ask Node which ones are real.
  return cleaned.replace(/[0-9a-f]*:[0-9a-f:]*:[0-9a-f]*/gi, (part) => (isIPv6(part) ? '[ip]' : part));
}
