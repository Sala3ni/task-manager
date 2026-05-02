import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, type ProjectRow } from "../api";
import { useAuth } from "../auth";

export function ProjectListPage() {
  const { token, user } = useAuth();
  const canCreateProjects = user?.accountRole === "ADMIN";
  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    (async () => {
      try {
        const list = await api.projects(token);
        if (!cancelled) setProjects(list);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Failed to load");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token]);

  async function createProject(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    setCreating(true);
    setError(null);
    try {
      const p = await api.createProject(token, name, description || undefined);
      setProjects((prev) => [p, ...prev]);
      setName("");
      setDescription("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create project");
    } finally {
      setCreating(false);
    }
  }

  if (loading) {
    return (
      <div className="page">
        <p className="muted">Loading projects…</p>
      </div>
    );
  }

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Projects</h1>
          <p className="muted">
            {canCreateProjects
              ? "Create a project — you become its admin and can invite members."
              : "Member account: projects appear here after an admin adds you."}
          </p>
        </div>
      </header>

      {canCreateProjects ? (
        <section className="card">
          <h2>New project</h2>
          <form onSubmit={createProject} className="form row-form">
            {error && <div className="alert error">{error}</div>}
            <label className="grow">
              Name
              <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={200} />
            </label>
            <label className="grow">
              Description (optional)
              <input value={description} onChange={(e) => setDescription(e.target.value)} />
            </label>
            <button type="submit" className="btn primary" disabled={creating}>
              {creating ? "Creating…" : "Create"}
            </button>
          </form>
        </section>
      ) : (
        <section className="card">
          <h2>Member account</h2>
          <p className="muted">
            You cannot create projects. Share your email with a team admin; when they add you to a project, it will
            show up here.
          </p>
        </section>
      )}

      <section className="grid projects-grid">
        {projects.length === 0 ? (
          <p className="muted">
            {canCreateProjects ? "No projects yet — create one above." : "No projects assigned yet."}
          </p>
        ) : (
          projects.map((p) => (
            <Link key={p.id} to={`/projects/${p.id}`} className="card project-card">
              <h3>{p.name}</h3>
              {p.description && <p className="muted clamp">{p.description}</p>}
              <div className="project-meta">
                <span>{p._count.tasks} tasks</span>
                <span>{p.members.length} members</span>
              </div>
            </Link>
          ))
        )}
      </section>
    </div>
  );
}
