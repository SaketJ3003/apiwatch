import { Body, Controller, Get, HttpCode, Post, Req, Res } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import type { User } from '../generated/prisma/client.js';
import { CurrentUser, DemoAllowed, Public } from './auth.decorators.js';
import { type LoginInput, loginSchema, type SignupInput, signupSchema } from './auth.schemas.js';
import { AuthService, SESSION_DAYS } from './auth.service.js';
import { cookieOptions, readSessionToken, SESSION_COOKIE } from './session-cookie.js';

const perMinute = (limit: number) => Throttle({ default: { limit, ttl: 60_000 } });

// Never send the password hash to the browser.
const publicUser = (user: User) => ({ id: user.id, name: user.name, email: user.email, isDemo: user.isDemo });

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @perMinute(5)
  @Post('signup')
  async signup(@Body({ schema: signupSchema }) input: SignupInput, @Res({ passthrough: true }) response: Response) {
    return this.logIn(await this.auth.signup(input), response);
  }

  @Public()
  @perMinute(10)
  @HttpCode(200)
  @Post('login')
  async login(@Body({ schema: loginSchema }) input: LoginInput, @Res({ passthrough: true }) response: Response) {
    return this.logIn(await this.auth.login(input), response);
  }

  /** "Try the demo": logs in to the shared account, which can look but not change anything. */
  @Public()
  @perMinute(10)
  @HttpCode(200)
  @Post('demo')
  async demo(@Res({ passthrough: true }) response: Response) {
    return this.logIn(await this.auth.findDemoUser(), response);
  }

  @DemoAllowed()
  @HttpCode(204)
  @Post('logout')
  async logout(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    const token = readSessionToken(request);
    if (token) await this.auth.endSession(token);
    response.clearCookie(SESSION_COOKIE, cookieOptions);
  }

  @Get('me')
  me(@CurrentUser() user: User) {
    return publicUser(user);
  }

  private async logIn(user: User, response: Response) {
    const token = await this.auth.startSession(user.id);
    response.cookie(SESSION_COOKIE, token, { ...cookieOptions, maxAge: SESSION_DAYS * 24 * 60 * 60 * 1000 });
    return publicUser(user);
  }
}
