import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, type Dashboard, type TaskRow } from "../api";
import { useAuth } from "../auth";

const PRIORITIES = ["LOW", "MEDIUM", "HIGH", "URGENT"] as const;
const STATUSES = ["TODO", "IN_PROGRESS", "DONE"] as const;

export function ProjectPage() {
  const { projectId = "" } = useParams();
  const { token, user } = useAuth();
  const [project, setProject] = useState<Awaited<ReturnType<typeof api.project>> | null>(null);
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [tasks, setTasks] = useState<TaskRow[]>([]);
  const [myRole, setMyRole] = useState<"ADMIN" | "MEMBER" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [memberEmail, setMemberEmail] = useState("");
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDesc, setTaskDesc] = useState("");
  const [taskDue, setTaskDue] = useState("");
  const [taskPriority, setTaskPriority] = useState<string>("MEDIUM");
  const [taskAssignee, setTaskAssignee] = useState("");

  const refresh = useCallback(async () => {
    if (!token || !projectId) return;
    const [p, dash, t] = await Promise.all([
      api.project(token, projectId),
      api.dashboard(token, projectId),
      api.tasks(token, projectId),
    ]);
    setProject(p);
    setDashboard(dash);
    setTasks(t.tasks);
    setMyRole(t.myRole);
  }, [token, projectId]);

  useEffect(() => {
    if (!token || !projectId) return;
    let cancelled = false;
    setLoading(true);
    refresh()
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : "Failed to load");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token, projectId, refresh]);

  async function addMember(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    setError(null);
    try {
      await api.addMember(token, projectId, memberEmail);
      setMemberEmail("");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add member");
    }
  }

  async function removeMember(userId: string) {
    if (!token) return;
    if (!window.confirm("Remove this member?")) return;
    setError(null);
    try {
      await api.removeMember(token, projectId, userId);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to remove");
    }
  }

  async function createTask(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    setError(null);
    try {
      await api.createTask(token, projectId, {
        title: taskTitle,
        description: taskDesc || undefined,
        dueDate: taskDue ? new Date(taskDue).toISOString() : undefined,
        priority: taskPriority,
        assigneeId: taskAssignee || null,
      });
      setTaskTitle("");
      setTaskDesc("");
      setTaskDue("");
      setTaskPriority("MEDIUM");
      setTaskAssignee("");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create task");
    }
  }

  async function patchTask(taskId: string, patch: Parameters<typeof api.updateTask>[2]) {
    if (!token) return;
    setError(null);
    try {
      await api.updateTask(token, taskId, patch);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed");
    }
  }

  async function deleteTask(taskId: string) {
    if (!token) return;
    if (!window.confirm("Delete this task?")) return;
    try {
      await api.deleteTask(token, taskId);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    }
  }

  if (loading || !project) {
    return (
      <div className="page">
        <p className="muted">{error ? error : "Loading project…"}</p>
        {error && (
          <Link to="/projects" className="btn ghost">
            Back
          </Link>
        )}
      </div>
    );
  }

  const isAdmin = myRole === "ADMIN";
  const sortedMembers = [...(project.members ?? [])].sort((a, b) =>
    a.user.name.localeCompare(b.user.name, undefined, { sensitivity: "base" }),
  );
  const memberOptions = sortedMembers.map((m) => (
    <option key={m.user.id} value={m.user.id}>
      {m.user.name}
      {m.user.id === user?.id ? " (you)" : ""} — {m.user.email}
    </option>
  ));

  return (
    <div className="page">
      <div className="breadcrumb">
        <Link to="/projects">Projects</Link>
        <span className="muted">/</span>
        <span>{project.name}</span>
      </div>
      <header className="page-head">
        <div>
          <h1>{project.name}</h1>
          {project.description && <p className="muted">{project.description}</p>}
          <p className="badge">{myRole}</p>
        </div>
      </header>

      {error && <div className="alert error">{error}</div>}

      {dashboard && (
        <section className="card dashboard-card">
          <div className="dashboard-head">
            <div>
              <h2 className="dashboard-title">Dashboard</h2>
              <p className="muted dashboard-sub">Overview for your role in this project</p>
            </div>
          </div>

          <div className="stats stats-grid">
            <div className="stat stat-total">
              <span className="stat-label">Total tasks</span>
              <strong className="stat-value">{dashboard.totalTasks}</strong>
            </div>
            <div className="stat stat-todo">
              <span className="stat-label">To do</span>
              <strong className="stat-value">{dashboard.tasksByStatus.TODO}</strong>
            </div>
            <div className="stat stat-doing">
              <span className="stat-label">In progress</span>
              <strong className="stat-value">{dashboard.tasksByStatus.IN_PROGRESS}</strong>
            </div>
            <div className="stat stat-done">
              <span className="stat-label">Done</span>
              <strong className="stat-value">{dashboard.tasksByStatus.DONE}</strong>
            </div>
          </div>

          {dashboard.totalTasks > 0 && (
            <div className="dashboard-progress-wrap">
              <span className="dashboard-progress-label">Status mix</span>
              <div className="dashboard-progress" aria-hidden>
                <span
                  className="dashboard-progress-chunk chunk-todo"
                  style={{ flex: `${dashboard.tasksByStatus.TODO} 1 0%` }}
                  title={`To do: ${dashboard.tasksByStatus.TODO}`}
                />
                <span
                  className="dashboard-progress-chunk chunk-doing"
                  style={{ flex: `${dashboard.tasksByStatus.IN_PROGRESS} 1 0%` }}
                  title={`In progress: ${dashboard.tasksByStatus.IN_PROGRESS}`}
                />
                <span
                  className="dashboard-progress-chunk chunk-done"
                  style={{ flex: `${dashboard.tasksByStatus.DONE} 1 0%` }}
                  title={`Done: ${dashboard.tasksByStatus.DONE}`}
                />
              </div>
            </div>
          )}

          <div className="dashboard-split">
            <div className="dashboard-panel">
              <h3 className="dashboard-panel-title">Tasks per assignee</h3>
              <ul className="list dashboard-list">
                {dashboard.tasksPerUser.map((row) => (
                  <li key={row.userId ?? "unassigned"}>
                    <span className="dashboard-assignee">{row.name}</span>
                    <span className="pill pill-accent">{row.count}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="dashboard-panel dashboard-panel-overdue">
              <h3 className="dashboard-panel-title">Overdue (not done)</h3>
              {dashboard.overdueTasks.length === 0 ? (
                <p className="dashboard-empty muted">All clear — nothing overdue.</p>
              ) : (
                <ul className="list dashboard-list overdue-list">
                  {dashboard.overdueTasks.map((t) => (
                    <li key={t.id}>
                      <span className="overdue-title">{t.title}</span>
                      <span className="muted small overdue-due">
                        {t.dueDate ? new Date(t.dueDate).toLocaleDateString() : "—"}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>
      )}

      {isAdmin && (
        <section className="card">
          <h2>Members</h2>
          <form onSubmit={addMember} className="form row-form">
            <label className="grow">
              Add by email
              <input
                type="email"
                value={memberEmail}
                onChange={(e) => setMemberEmail(e.target.value)}
                placeholder="colleague@company.com"
                required
              />
            </label>
            <button type="submit" className="btn primary">
              Add member
            </button>
          </form>
          <ul className="member-list">
            {project.members.map((m) => (
              <li key={m.id}>
                <div>
                  <strong>{m.user.name}</strong>
                  <span className="muted small">{m.user.email}</span>
                </div>
                <div className="member-actions">
                  <span className="pill subtle">{m.role}</span>
                  {m.user.id !== user?.id && (
                    <button
                      type="button"
                      className="btn ghost small"
                      onClick={() => removeMember(m.user.id)}
                    >
                      Remove
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {isAdmin && (
        <section className="card">
          <h2>New task</h2>
          <form onSubmit={createTask} className="form">
            <label>
              Title
              <input value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} required />
            </label>
            <label>
              Description
              <textarea value={taskDesc} onChange={(e) => setTaskDesc(e.target.value)} rows={3} />
            </label>
            <div className="form-row">
              <label>
                Due date
                <input type="datetime-local" value={taskDue} onChange={(e) => setTaskDue(e.target.value)} />
              </label>
              <label>
                Priority
                <select value={taskPriority} onChange={(e) => setTaskPriority(e.target.value)}>
                  {PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Assignee
                <select value={taskAssignee} onChange={(e) => setTaskAssignee(e.target.value)}>
                  <option value="">Unassigned</option>
                  {memberOptions}
                </select>
              </label>
            </div>
            <button type="submit" className="btn primary">
              Create task
            </button>
          </form>
        </section>
      )}

      <section className="card">
        <h2>Tasks</h2>
        {!isAdmin && (
          <p className="muted small">As a member, you only see tasks assigned to you.</p>
        )}
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Status</th>
                <th>Priority</th>
                <th>Due</th>
                <th>Assignee</th>
                {isAdmin && <th />}
              </tr>
            </thead>
            <tbody>
              {tasks.map((task) => {
                const canEditStatus = isAdmin || task.assigneeId === user?.id;
                return (
                  <tr key={task.id}>
                    <td>
                      <div className="task-title">{task.title}</div>
                      {task.description && <div className="muted small clamp">{task.description}</div>}
                    </td>
                    <td>
                      {canEditStatus ? (
                        <select
                          value={task.status}
                          onChange={(e) => patchTask(task.id, { status: e.target.value })}
                        >
                          {STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s.replace("_", " ")}
                            </option>
                          ))}
                        </select>
                      ) : (
                        task.status
                      )}
                    </td>
                    <td>
                      {isAdmin ? (
                        <select
                          value={task.priority}
                          onChange={(e) => patchTask(task.id, { priority: e.target.value })}
                        >
                          {PRIORITIES.map((p) => (
                            <option key={p} value={p}>
                              {p}
                            </option>
                          ))}
                        </select>
                      ) : (
                        task.priority
                      )}
                    </td>
                    <td className="muted small">
                      {task.dueDate ? new Date(task.dueDate).toLocaleString() : "—"}
                    </td>
                    <td>{task.assignee?.name ?? "—"}</td>
                    {isAdmin && (
                      <td>
                        <button type="button" className="btn ghost small" onClick={() => deleteTask(task.id)}>
                          Delete
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
          {tasks.length === 0 && <p className="muted">No tasks in this view.</p>}
        </div>
      </section>
    </div>
  );
}
