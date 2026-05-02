import { Router } from "express";
import { body, param, validationResult } from "express-validator";
import { ProjectRole, TaskPriority, TaskStatus } from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import { authMiddleware } from "../middleware/auth.js";
import { asyncHandler } from "../asyncHandler.js";

const router = Router();
router.use(authMiddleware);

router.patch(
  "/:taskId",
  param("taskId").isString(),
  body("title").optional().trim().isLength({ min: 1, max: 300 }),
  body("description").optional({ nullable: true }).isString().isLength({ max: 10000 }),
  body("dueDate").optional({ nullable: true }).isISO8601(),
  body("priority").optional().isIn(["LOW", "MEDIUM", "HIGH", "URGENT"]),
  body("status").optional().isIn(["TODO", "IN_PROGRESS", "DONE"]),
  body("assigneeId").optional({ nullable: true }).isString(),
  asyncHandler(async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const { taskId } = req.params;
    const userId = req.user!.id;

    const task = await prisma.task.findUnique({
      where: { id: taskId },
      include: { project: true },
    });
    if (!task) return res.status(404).json({ error: "Task not found" });

    const m = await prisma.projectMember.findUnique({
      where: {
        projectId_userId: { projectId: task.projectId, userId },
      },
    });
    if (!m) return res.status(404).json({ error: "Project not found" });

    const body = req.body as Partial<{
      title: string;
      description: string | null;
      dueDate: string | null;
      priority: TaskPriority;
      status: TaskStatus;
      assigneeId: string | null;
    }>;

    if (m.role === ProjectRole.MEMBER) {
      if (task.assigneeId !== userId) {
        return res.status(403).json({ error: "You can only update tasks assigned to you" });
      }
      const allowed = ["status"] as const;
      const keys = Object.keys(body).filter((k) => body[k as keyof typeof body] !== undefined);
      const forbidden = keys.filter((k) => !allowed.includes(k as "status"));
      if (forbidden.length) {
        return res.status(403).json({
          error: "Members may only update task status",
          rejectedFields: forbidden,
        });
      }
    }

    if (body.assigneeId !== undefined && body.assigneeId !== null) {
      const mem = await prisma.projectMember.findUnique({
        where: {
          projectId_userId: { projectId: task.projectId, userId: body.assigneeId },
        },
      });
      if (!mem) return res.status(400).json({ error: "Assignee must be a project member" });
    }

    const updated = await prisma.task.update({
      where: { id: taskId },
      data: {
        ...(body.title !== undefined && { title: body.title }),
        ...(body.description !== undefined && { description: body.description }),
        ...(body.dueDate !== undefined && {
          dueDate: body.dueDate ? new Date(body.dueDate) : null,
        }),
        ...(body.priority !== undefined && { priority: body.priority }),
        ...(body.status !== undefined && { status: body.status }),
        ...(body.assigneeId !== undefined && { assigneeId: body.assigneeId }),
      },
      include: {
        assignee: { select: { id: true, name: true, email: true } },
        creator: { select: { id: true, name: true, email: true } },
      },
    });
    return res.json(updated);
  }),
);

router.delete("/:taskId", param("taskId").isString(), asyncHandler(async (req, res) => {
  const { taskId } = req.params;
  const userId = req.user!.id;

  const task = await prisma.task.findUnique({ where: { id: taskId } });
  if (!task) return res.status(404).json({ error: "Task not found" });

  const m = await prisma.projectMember.findUnique({
    where: {
      projectId_userId: { projectId: task.projectId, userId },
    },
  });
  if (!m || m.role !== ProjectRole.ADMIN) {
    return res.status(403).json({ error: "Admin only" });
  }

  await prisma.task.delete({ where: { id: taskId } });
  return res.status(204).send();
}));

export default router;
