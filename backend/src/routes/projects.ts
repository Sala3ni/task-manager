import { Router } from "express";
import { body, param, validationResult } from "express-validator";
import {
  AccountRole,
  ProjectRole,
  TaskPriority,
  TaskStatus,
} from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import { authMiddleware } from "../middleware/auth.js";
import { asyncHandler } from "../asyncHandler.js";

const router = Router();
router.use(authMiddleware);

async function getMembership(projectId: string, userId: string) {
  return prisma.projectMember.findUnique({
    where: {
      projectId_userId: { projectId, userId },
    },
  });
}

router.post(
  "/",
  body("name").trim().isLength({ min: 1, max: 200 }),
  body("description").optional().isString().isLength({ max: 5000 }),
  asyncHandler(async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const { name, description } = req.body as { name: string; description?: string };
    const userId = req.user!.id;

    if (req.user!.accountRole !== AccountRole.ADMIN) {
      return res.status(403).json({
        error:
          "Member accounts cannot create projects. Use an Admin account, or wait until a project admin invites you.",
      });
    }

    const project = await prisma.project.create({
      data: {
        name,
        description: description ?? null,
        creatorId: userId,
        members: {
          create: { userId, role: ProjectRole.ADMIN },
        },
      },
      include: {
        members: {
          include: { user: { select: { id: true, name: true, email: true } } },
        },
      },
    });
    return res.status(201).json(project);
  }),
);

router.get("/", asyncHandler(async (req, res) => {
  const userId = req.user!.id;
  const projects = await prisma.project.findMany({
    where: {
      members: { some: { userId } },
    },
    include: {
      creator: { select: { id: true, name: true, email: true } },
      members: {
        include: { user: { select: { id: true, name: true, email: true } } },
      },
      _count: { select: { tasks: true } },
    },
    orderBy: { createdAt: "desc" },
  });
  return res.json(projects);
}));

router.get("/:projectId", param("projectId").isString(), asyncHandler(async (req, res) => {
  const { projectId } = req.params;
  const userId = req.user!.id;
  const m = await getMembership(projectId, userId);
  if (!m) return res.status(404).json({ error: "Project not found" });

  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: {
      creator: { select: { id: true, name: true, email: true } },
      members: {
        include: { user: { select: { id: true, name: true, email: true } } },
      },
      _count: { select: { tasks: true } },
    },
  });
  return res.json({ ...project, myRole: m.role });
}));

router.patch(
  "/:projectId",
  param("projectId").isString(),
  body("name").optional().trim().isLength({ min: 1, max: 200 }),
  body("description").optional().isString().isLength({ max: 5000 }),
  asyncHandler(async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const { projectId } = req.params;
    const userId = req.user!.id;
    const m = await getMembership(projectId, userId);
    if (!m || m.role !== ProjectRole.ADMIN) {
      return res.status(403).json({ error: "Admin only" });
    }
    const { name, description } = req.body as { name?: string; description?: string | null };
    const project = await prisma.project.update({
      where: { id: projectId },
      data: {
        ...(name !== undefined && { name }),
        ...(description !== undefined && { description }),
      },
    });
    return res.json(project);
  }),
);

router.delete("/:projectId", param("projectId").isString(), asyncHandler(async (req, res) => {
  const { projectId } = req.params;
  const userId = req.user!.id;
  const m = await getMembership(projectId, userId);
  if (!m || m.role !== ProjectRole.ADMIN) {
    return res.status(403).json({ error: "Admin only" });
  }
  await prisma.project.delete({ where: { id: projectId } });
  return res.status(204).send();
}));

router.post(
  "/:projectId/members",
  param("projectId").isString(),
  body("email").isEmail().normalizeEmail(),
  body("role").optional().isIn(["MEMBER", "ADMIN"]),
  asyncHandler(async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const { projectId } = req.params;
    const userId = req.user!.id;
    const m = await getMembership(projectId, userId);
    if (!m || m.role !== ProjectRole.ADMIN) {
      return res.status(403).json({ error: "Admin only" });
    }
    const { email, role } = req.body as { email: string; role?: "MEMBER" | "ADMIN" };
    const target = await prisma.user.findUnique({ where: { email } });
    if (!target) return res.status(404).json({ error: "User not found with this email" });

    const existing = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId: target.id } },
    });
    if (existing) return res.status(409).json({ error: "User is already a member" });

    const newRole = role === "ADMIN" ? ProjectRole.ADMIN : ProjectRole.MEMBER;
    const member = await prisma.projectMember.create({
      data: { projectId, userId: target.id, role: newRole },
      include: { user: { select: { id: true, name: true, email: true } } },
    });
    return res.status(201).json(member);
  }),
);

router.delete(
  "/:projectId/members/:memberUserId",
  param("projectId").isString(),
  param("memberUserId").isString(),
  asyncHandler(async (req, res) => {
    const { projectId, memberUserId } = req.params;
    const userId = req.user!.id;
    const m = await getMembership(projectId, userId);
    if (!m || m.role !== ProjectRole.ADMIN) {
      return res.status(403).json({ error: "Admin only" });
    }
    if (memberUserId === userId) {
      return res.status(400).json({ error: "Cannot remove yourself as admin" });
    }
    const victim = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId: memberUserId } },
    });
    if (!victim) return res.status(404).json({ error: "Member not found" });
    await prisma.projectMember.delete({
      where: { projectId_userId: { projectId, userId: memberUserId } },
    });
    return res.status(204).send();
  }),
);

router.get("/:projectId/dashboard", param("projectId").isString(), asyncHandler(async (req, res) => {
  const { projectId } = req.params;
  const userId = req.user!.id;
  const m = await getMembership(projectId, userId);
  if (!m) return res.status(404).json({ error: "Project not found" });

  const isAdmin = m.role === ProjectRole.ADMIN;
  const taskWhere = isAdmin
    ? { projectId }
    : { projectId, assigneeId: userId };

  const [total, byStatus, overdueList, perUserRaw] = await Promise.all([
    prisma.task.count({ where: taskWhere }),
    prisma.task.groupBy({
      by: ["status"],
      where: taskWhere,
      _count: true,
    }),
    prisma.task.findMany({
      where: {
        ...taskWhere,
        dueDate: { lt: new Date() },
        status: { not: TaskStatus.DONE },
      },
      select: {
        id: true,
        title: true,
        dueDate: true,
        assignee: { select: { id: true, name: true, email: true } },
      },
    }),
    isAdmin
      ? prisma.task.groupBy({
          by: ["assigneeId"],
          where: { projectId },
          _count: true,
        })
      : Promise.resolve([]),
  ]);

  let tasksPerUser: { userId: string | null; name: string; email: string | null; count: number }[] =
    [];

  if (isAdmin && perUserRaw.length) {
    const ids = perUserRaw.map((r) => r.assigneeId).filter(Boolean) as string[];
    const users = await prisma.user.findMany({
      where: { id: { in: ids } },
      select: { id: true, name: true, email: true },
    });
    const userMap = new Map(users.map((u) => [u.id, u]));
    tasksPerUser = perUserRaw.map((row) => {
      const u = row.assigneeId ? userMap.get(row.assigneeId) : null;
      return {
        userId: row.assigneeId,
        name: u?.name ?? "Unassigned",
        email: u?.email ?? null,
        count: row._count,
      };
    });
  } else if (!isAdmin) {
    const mine = await prisma.task.count({
      where: { projectId, assigneeId: userId },
    });
    tasksPerUser = [
      {
        userId,
        name: req.user!.name,
        email: req.user!.email,
        count: mine,
      },
    ];
  }

  const statusCounts = {
    TODO: 0,
    IN_PROGRESS: 0,
    DONE: 0,
  };
  for (const row of byStatus) {
    statusCounts[row.status] = row._count;
  }

  return res.json({
    totalTasks: total,
    tasksByStatus: statusCounts,
    tasksPerUser,
    overdueTasks: overdueList,
  });
}));

router.get("/:projectId/tasks", param("projectId").isString(), asyncHandler(async (req, res) => {
  const { projectId } = req.params;
  const userId = req.user!.id;
  const m = await getMembership(projectId, userId);
  if (!m) return res.status(404).json({ error: "Project not found" });

  const where =
    m.role === ProjectRole.ADMIN
      ? { projectId }
      : { projectId, assigneeId: userId };

  const tasks = await prisma.task.findMany({
    where,
    include: {
      assignee: { select: { id: true, name: true, email: true } },
      creator: { select: { id: true, name: true, email: true } },
    },
    orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
  });
  return res.json({ tasks, myRole: m.role });
}));

router.post(
  "/:projectId/tasks",
  param("projectId").isString(),
  body("title").trim().isLength({ min: 1, max: 300 }),
  body("description").optional().isString().isLength({ max: 10000 }),
  body("dueDate").optional().isISO8601(),
  body("priority").optional().isIn(["LOW", "MEDIUM", "HIGH", "URGENT"]),
  body("assigneeId").optional().isString(),
  asyncHandler(async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const { projectId } = req.params;
    const userId = req.user!.id;
    const m = await getMembership(projectId, userId);
    if (!m || m.role !== ProjectRole.ADMIN) {
      return res.status(403).json({ error: "Admin only" });
    }

    const body = req.body as {
      title: string;
      description?: string;
      dueDate?: string;
      priority?: TaskPriority;
      assigneeId?: string | null;
    };

    if (body.assigneeId) {
      const mem = await prisma.projectMember.findUnique({
        where: { projectId_userId: { projectId, userId: body.assigneeId } },
      });
      if (!mem) return res.status(400).json({ error: "Assignee must be a project member" });
    }

    const task = await prisma.task.create({
      data: {
        projectId,
        title: body.title,
        description: body.description ?? null,
        dueDate: body.dueDate ? new Date(body.dueDate) : null,
        priority: body.priority ?? TaskPriority.MEDIUM,
        status: TaskStatus.TODO,
        assigneeId: body.assigneeId ?? null,
        createdById: userId,
      },
      include: {
        assignee: { select: { id: true, name: true, email: true } },
        creator: { select: { id: true, name: true, email: true } },
      },
    });
    return res.status(201).json(task);
  }),
);

export default router;
