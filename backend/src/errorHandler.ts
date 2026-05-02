import type { NextFunction, Request, Response } from "express";
import { Prisma } from "@prisma/client";

function isDbUnreachable(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    /P1001|Can't reach database|reach database server|ECONNREFUSED/i.test(msg) ||
    (typeof err === "object" &&
      err !== null &&
      "code" in err &&
      (err as { code?: string }).code === "P1001")
  );
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  console.error(err);

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      res.status(409).json({ error: "A record with this value already exists" });
      return;
    }
  }

  if (isDbUnreachable(err)) {
    res.status(503).json({
      error:
        "Database unavailable. Check DATABASE_URL and that PostgreSQL is reachable.",
    });
    return;
  }

  if (err instanceof Error && err.message.includes("JWT_SECRET")) {
    res.status(500).json({
      error: "Server misconfiguration: JWT_SECRET must be set (16+ characters).",
    });
    return;
  }

  const dev = process.env.NODE_ENV !== "production";
  const message =
    dev && err instanceof Error ? err.message : "Internal server error";

  res.status(500).json({ error: message });
}
