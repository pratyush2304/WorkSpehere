import { rateLimit } from 'express-rate-limit';

const isTestEnv = () => process.env.NODE_ENV === 'test';

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: isTestEnv,
  message: { error: 'Too many authentication attempts. Please try again later.' },
});

export const inviteRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: isTestEnv,
  message: { error: 'Too many member invitations. Please try again later.' },
});

export const aiRateLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 15,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: isTestEnv,
  message: { error: 'AI brief rate limit reached. Please wait a few minutes.' },
});
