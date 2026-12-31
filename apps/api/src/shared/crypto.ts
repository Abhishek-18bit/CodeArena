import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { RoleName } from '@codearena/shared-types';
import { env } from '../config/environment.js';

export interface AccessTokenPayload {
  sub: string;
  email: string;
  roles: RoleName[];
  emailVerified?: boolean;
}

const BCRYPT_ROUNDS = 12;
const ACCESS_TOKEN_TTL = '15m';

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function generateOpaqueToken(): string {
  return randomBytes(48).toString('hex');
}

export function hashToken(rawToken: string): string {
  return createHash('sha256').update(rawToken).digest('hex');
}

export function generateEmailOtp(): string {
  return String(randomInt(100000, 1000000));
}

export function hashEmailOtp(userId: string, otp: string): string {
  return createHmac('sha256', env.OTP_PEPPER).update(`${userId}:${otp}`).digest('hex');
}

export function verifyEmailOtpHash(userId: string, otp: string, storedHash: string): boolean {
  const expected = hashEmailOtp(userId, otp);
  const a = Buffer.from(expected, 'hex');
  const b = Buffer.from(storedHash, 'hex');
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function signAccessToken(payload: AccessTokenPayload): string {
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, {
    expiresIn: ACCESS_TOKEN_TTL,
  });
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  return jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessTokenPayload;
}
