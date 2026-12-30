export type CheckError = 'TIMEOUT' | 'DNS' | 'CONNECTION' | 'TLS' | 'WRONG_STATUS' | 'BLOCKED_URL';

export type CheckOutcome = {
  ok: boolean;
  statusCode: number | null;
  responseMs: number | null;
  errorType: CheckError | null;
};

const reasons: Record<Exclude<CheckError, 'WRONG_STATUS'>, string> = {
  TIMEOUT: 'It did not reply in time.',
  DNS: "The address can't be found.",
  CONNECTION: 'It refused or dropped the connection.',
  TLS: 'Its security certificate has a problem.',
  BLOCKED_URL: "The address is private or reserved, so APIWatch can't check it.",
};

/** Says what happened in one check, in plain words. */
export function describeOutcome({ errorType, statusCode, responseMs }: CheckOutcome): string {
  if (errorType && errorType !== 'WRONG_STATUS') return reasons[errorType];
  return `It replied with status ${statusCode} in ${responseMs} ms.`;
}
