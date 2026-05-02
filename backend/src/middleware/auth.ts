import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { AccountRole } from "@prisma/client";
import { prisma } from "../lib/prisma.js";

export interface AuthPayload {
  userId: string;
  email: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: { id: string; email: string; name: string; accountRole: import("@prisma/client").AccountRole };
    }
  }
}

const JWT_SECRET = process.env.JWT_SECRET;

export function requireEnvJwtSecret(): string {
  if (!JWT_SECRET || JWT_SECRET.length < 16) {
    throw new Error("JWT_SECRET must be set and at least 16 characters");
  }
  return JWT_SECRET;
}

export function signToken(payload: AuthPayload): string {
  return jwt.sign(payload, requireEnvJwtSecret(), { expiresIn: "7d" });
}

export async function authMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const header = req.headers.authorization;
  const token = header?.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }
  let decoded: AuthPayload;
  try {
    decoded = jwt.verify(token, requireEnvJwtSecret()) as AuthPayload;
  } catch {
    res.status(401).json({ error: "Invalid or expired token" });
    return;
  }
  try {
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: { id: true, email: true, name: true, accountRole: true },
    });
    if (!user) {
      res.status(401).json({ error: "Invalid session" });
      return;
    }
    req.user = {
      ...user,
      accountRole: user.accountRole ?? AccountRole.ADMIN,
    };
    next();
  } catch (e) {
    next(e);
  }
}
