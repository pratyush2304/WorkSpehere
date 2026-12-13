import jwt from 'jsonwebtoken';
import type { AuthenticatedUser } from '../types/express.js';

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('JWT_SECRET environment variable is required in production');
    }
    return 'worksphere-dev-secret';
  }
  return secret;
}

export function signToken(payload: AuthenticatedUser): string {
  return jwt.sign(payload, getJwtSecret(), { expiresIn: '7d' });
}

export function verifyToken(token: string): AuthenticatedUser {
  const decoded = jwt.verify(token, getJwtSecret());
  if (
    typeof decoded !== 'object' ||
    decoded === null ||
    typeof decoded.id !== 'string' ||
    typeof decoded.email !== 'string' ||
    typeof decoded.name !== 'string'
  ) {
    throw new Error('Invalid token payload');
  }
  return {
    id: decoded.id,
    email: decoded.email,
    name: decoded.name,
  };
}
