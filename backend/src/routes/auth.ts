import { Router } from "express";
import bcrypt from "bcryptjs";
import { body, validationResult } from "express-validator";
import { AccountRole } from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import { authMiddleware, signToken } from "../middleware/auth.js";
import { asyncHandler } from "../asyncHandler.js";

const router = Router();

router.post(
  "/register",
  body("name").trim().isLength({ min: 1, max: 120 }),
  body("email").isEmail().normalizeEmail(),
  body("password").isLength({ min: 8, max: 128 }),
  body("accountRole").isIn(["ADMIN", "MEMBER"]),
  asyncHandler(async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }
    const { name, email, password, accountRole } = req.body as {
      name: string;
      email: string;
      password: string;
      accountRole: AccountRole;
    };
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return res.status(409).json({ error: "Email already registered" });
    }
    const hash = await bcrypt.hash(password, 12);
    const user = await prisma.user.create({
      data: {
        name,
        email,
        password: hash,
        accountRole,
      },
      select: { id: true, name: true, email: true, accountRole: true, createdAt: true },
    });
    const token = signToken({ userId: user.id, email: user.email });
    return res.status(201).json({ user, token });
  }),
);

router.post(
  "/login",
  body("email").isEmail().normalizeEmail(),
  body("password").notEmpty(),
  asyncHandler(async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }
    const { email, password } = req.body as { email: string; password: string };
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return res.status(401).json({ error: "Invalid email or password" });
    }
    const ok = await bcrypt.compare(password, user.password);
    if (!ok) {
      return res.status(401).json({ error: "Invalid email or password" });
    }
    const token = signToken({ userId: user.id, email: user.email });
    return res.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        accountRole: user.accountRole,
        createdAt: user.createdAt,
      },
      token,
    });
  }),
);

router.get(
  "/me",
  authMiddleware,
  asyncHandler(async (req, res) => {
    return res.json({ user: req.user });
  }),
);

router.patch(
  "/profile",
  authMiddleware,
  body("name").trim().isLength({ min: 1, max: 120 }),
  asyncHandler(async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }
    const body = req.body as Record<string, unknown>;
    if ("email" in body || "accountRole" in body || "password" in body) {
      return res.status(400).json({
        error: "Only your display name can be updated here (not email, role, or password).",
      });
    }
    const { name } = req.body as { name: string };
    const user = await prisma.user.update({
      where: { id: req.user!.id },
      data: { name },
      select: { id: true, name: true, email: true, accountRole: true },
    });
    req.user = {
      ...req.user!,
      name: user.name,
      email: user.email,
      accountRole: user.accountRole ?? req.user!.accountRole,
    };
    return res.json({ user });
  }),
);

router.patch(
  "/password",
  authMiddleware,
  body("currentPassword").notEmpty(),
  body("newPassword").isLength({ min: 8, max: 128 }),
  asyncHandler(async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }
    const { currentPassword, newPassword } = req.body as {
      currentPassword: string;
      newPassword: string;
    };
    const full = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!full) {
      return res.status(401).json({ error: "Invalid session" });
    }
    const ok = await bcrypt.compare(currentPassword, full.password);
    if (!ok) {
      return res.status(401).json({ error: "Current password is incorrect" });
    }
    const hash = await bcrypt.hash(newPassword, 12);
    await prisma.user.update({
      where: { id: req.user!.id },
      data: { password: hash },
    });
    return res.status(204).send();
  }),
);

export default router;
