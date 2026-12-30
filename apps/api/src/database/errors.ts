import { Prisma } from '../generated/prisma/client.js';

/** True when a row breaks a unique rule in the database, such as a second user with the same email. */
export function isUniqueError(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}
