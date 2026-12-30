import { createHash, randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { AppError } from '../common/app-error.js';
import { isUniqueError } from '../database/errors.js';
import { PrismaService } from '../database/prisma.service.js';
import type { User } from '../generated/prisma/client.js';
import type { LoginInput, SignupInput } from './auth.schemas.js';
import { hashPassword, passwordMatches } from './password.js';

export const SESSION_DAYS = 30;

// Compared against when the email is unknown, so both cases take the same time.
const unusedHash = await hashPassword(randomBytes(16).toString('hex'));

// We store only this hash. A leaked database then holds no usable session tokens.
const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService) {}

  async signup(input: SignupInput): Promise<User> {
    const passwordHash = await hashPassword(input.password);
    try {
      return await this.prisma.user.create({ data: { name: input.name, email: input.email, passwordHash } });
    } catch (error) {
      if (isUniqueError(error)) {
        throw new AppError(409, 'EMAIL_TAKEN', 'An account with this email already exists.');
      }
      throw error;
    }
  }

  async login(input: LoginInput): Promise<User> {
    const user = await this.prisma.user.findUnique({ where: { email: input.email } });
    const matches = await passwordMatches(input.password, user?.passwordHash ?? unusedHash);
    if (!user || !matches) throw new AppError(401, 'WRONG_LOGIN', 'The email or password is wrong.');
    return user;
  }

  async findDemoUser(): Promise<User> {
    const user = await this.prisma.user.findFirst({ where: { isDemo: true } });
    if (!user) throw new AppError(404, 'NO_DEMO', 'The demo is not set up here yet.');
    return user;
  }

  /** Saves a new session and returns the token for the cookie. */
  async startSession(userId: string): Promise<string> {
    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
    await this.prisma.session.create({ data: { userId, tokenHash: hashToken(token), expiresAt } });
    return token;
  }

  async findUser(token: string): Promise<User | null> {
    const session = await this.prisma.session.findUnique({
      where: { tokenHash: hashToken(token), expiresAt: { gt: new Date() } },
      include: { user: true },
    });
    return session?.user ?? null;
  }

  async endSession(token: string): Promise<void> {
    await this.prisma.session.deleteMany({ where: { tokenHash: hashToken(token) } });
  }
}
