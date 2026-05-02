import type { AccountRole, User } from "./auth";

const JSON_HEADERS = { "Content-Type": "application/json" };

function messageFromErrorBody(data: unknown): string | undefined {
  if (data === null || typeof data !== "object") return undefined;
  const o = data as { error?: unknown };
  return typeof o.error === "string" ? o.error : undefined;
}

async function parseJson<T>(res: Response): Promise<T> {
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    throw new Error("Invalid response from server");
  }
  if (!res.ok) {
    throw new Error(
      messageFromErrorBody(data) ?? res.statusText ?? "Request failed",
    );
  }
  return data as T;
}

async function throwIfNotOk(res: Response): Promise<void> {
  if (res.ok) return;
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    /* empty or non-JSON body */
  }
  throw new Error(
    messageFromErrorBody(data) ?? res.statusText ?? "Request failed",
  );
}

export const api = {
  async register(name: string, email: string, password: string, accountRole: AccountRole) {
    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: JSON_HEADERS,
      body: JSON.stringify({ name, email, password, accountRole }),
    });
    return parseJson<{ user: User; token: string }>(res);
  },

  async login(email: string, password: string) {
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: JSON_HEADERS,
      body: JSON.stringify({ email, password }),
    });
    return parseJson<{ user: User; token: string }>(res);
  },

  async me(token: string): Promise<User> {
    const res = await fetch("/api/auth/me", {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await parseJson<{ user: User }>(res);
    return data.user;
  },

  async updateProfile(token: string, name: string) {
    const res = await fetch("/api/auth/profile", {
      method: "PATCH",
      headers: { ...JSON_HEADERS, Authorization: `Bearer ${token}` },
      body: JSON.stringify({ name }),
    });
    return parseJson<{ user: User }>(res);
  },

  async changePassword(token: string, currentPassword: string, newPassword: string) {
    const res = await fetch("/api/auth/password", {
      method: "PATCH",
      headers: { ...JSON_HEADERS, Authorization: `Bearer ${token}` },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    await throwIfNotOk(res);
  },

  async projects(token: string) {
    const res = await fetch("/api/projects", {
      headers: { Authorization: `Bearer ${token}` },
    });
    return parseJson<ProjectRow[]>(res);
  },

  async createProject(token: string, name: string, description?: string) {
    const res = await fetch("/api/projects", {
      method: "POST",
      headers: { ...JSON_HEADERS, Authorization: `Bearer ${token}` },
      body: JSON.stringify({ name, description }),
    });
    return parseJson<ProjectRow>(res);
  },

  async project(token: string, id: string) {
    const res = await fetch(`/api/projects/${id}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return parseJson<ProjectDetail>(res);
  },

  async updateProject(token: string, id: string, body: { name?: string; description?: string }) {
    const res = await fetch(`/api/projects/${id}`, {
      method: "PATCH",
      headers: { ...JSON_HEADERS, Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    });
    return parseJson(res);
  },

  async deleteProject(token: string, id: string) {
    const res = await fetch(`/api/projects/${id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    await throwIfNotOk(res);
  },

  async addMember(token: string, projectId: string, email: string, role?: "MEMBER" | "ADMIN") {
    const res = await fetch(`/api/projects/${projectId}/members`, {
      method: "POST",
      headers: { ...JSON_HEADERS, Authorization: `Bearer ${token}` },
      body: JSON.stringify({ email, role }),
    });
    return parseJson(res);
  },

  async removeMember(token: string, projectId: string, userId: string) {
    const res = await fetch(`/api/projects/${projectId}/members/${userId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    await throwIfNotOk(res);
  },

  async dashboard(token: string, projectId: string) {
    const res = await fetch(`/api/projects/${projectId}/dashboard`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return parseJson<Dashboard>(res);
  },

  async tasks(token: string, projectId: string) {
    const res = await fetch(`/api/projects/${projectId}/tasks`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return parseJson<{ tasks: TaskRow[]; myRole: "ADMIN" | "MEMBER" }>(res);
  },

  async createTask(
    token: string,
    projectId: string,
    body: {
      title: string;
      description?: string;
      dueDate?: string | null;
      priority?: string;
      assigneeId?: string | null;
    },
  ) {
    const res = await fetch(`/api/projects/${projectId}/tasks`, {
      method: "POST",
      headers: { ...JSON_HEADERS, Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    });
    return parseJson<TaskRow>(res);
  },

  async updateTask(
    token: string,
    taskId: string,
    body: Partial<{
      title: string;
      description: string | null;
      dueDate: string | null;
      priority: string;
      status: string;
      assigneeId: string | null;
    }>,
  ) {
    const res = await fetch(`/api/tasks/${taskId}`, {
      method: "PATCH",
      headers: { ...JSON_HEADERS, Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    });
    return parseJson<TaskRow>(res);
  },

  async deleteTask(token: string, taskId: string) {
    const res = await fetch(`/api/tasks/${taskId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    await throwIfNotOk(res);
  },
};

export type ProjectRow = {
  id: string;
  name: string;
  description: string | null;
  creatorId: string;
  createdAt: string;
  creator: { id: string; name: string; email: string };
  members: {
    id: string;
    role: "ADMIN" | "MEMBER";
    user: { id: string; name: string; email: string };
  }[];
  _count: { tasks: number };
};

export type ProjectDetail = ProjectRow & { myRole: "ADMIN" | "MEMBER" };

export type TaskRow = {
  id: string;
  projectId: string;
  title: string;
  description: string | null;
  dueDate: string | null;
  priority: string;
  status: string;
  assigneeId: string | null;
  createdById: string;
  createdAt: string;
  updatedAt: string;
  assignee: { id: string; name: string; email: string } | null;
  creator: { id: string; name: string; email: string };
};

export type Dashboard = {
  totalTasks: number;
  tasksByStatus: { TODO: number; IN_PROGRESS: number; DONE: number };
  tasksPerUser: { userId: string | null; name: string; email: string | null; count: number }[];
  overdueTasks: {
    id: string;
    title: string;
    dueDate: string | null;
    assignee: { id: string; name: string; email: string } | null;
  }[];
};
