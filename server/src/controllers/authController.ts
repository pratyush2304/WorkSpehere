import bcrypt from 'bcryptjs';
import type { NextFunction, Request, Response } from 'express';
import type { AuthResponse, LoginInput, RegisterInput, UserDTO } from '../../../shared/types.js';
import { prisma } from '../prisma/client.js';
import { signToken } from '../utils/jwt.js';

function toUserDTO(user: { id: string; email: string; name: string; createdAt: Date }): UserDTO {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    createdAt: user.createdAt.toISOString(),
  };
}

export async function register(
  req: Request<unknown, unknown, RegisterInput>,
  res: Response<AuthResponse | { error: string }>,
  next: NextFunction
): Promise<void> {
  try {
    const email = req.body.email.toLowerCase().trim();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists' });
      return;
    }

    const passwordHash = await bcrypt.hash(req.body.password, 12);
    const user = await prisma.user.create({
      data: {
        email,
        passwordHash,
        name: req.body.name.trim(),
      },
    });

    const token = signToken({ id: user.id, email: user.email, name: user.name });
    res.status(201).json({ token, user: toUserDTO(user) });
  } catch (err) {
    next(err);
  }
}

export async function login(
  req: Request<unknown, unknown, LoginInput>,
  res: Response<AuthResponse | { error: string }>,
  next: NextFunction
): Promise<void> {
  try {
    const email = req.body.email.toLowerCase().trim();
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }

    const valid = await bcrypt.compare(req.body.password, user.passwordHash);
    if (!valid) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }

    const token = signToken({ id: user.id, email: user.email, name: user.name });
    res.status(200).json({ token, user: toUserDTO(user) });
  } catch (err) {
    next(err);
  }
}
