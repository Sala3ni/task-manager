import type { NextFunction, Request, Response } from "express";

/**
 * Express 4 does not catch rejected promises from async route handlers.
 * Wrap async handlers so errors reach `next(err)` and the global error middleware.
 */
export function asyncHandler<
  Req extends Request = Request,
  Res extends Response = Response,
>(
  fn: (req: Req, res: Res, next: NextFunction) => Promise<void | Response | unknown>,
) {
  return (req: Req, res: Res, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
