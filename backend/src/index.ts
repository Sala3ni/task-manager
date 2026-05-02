import "dotenv/config";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import cors from "cors";
import authRoutes from "./routes/auth.js";
import projectRoutes from "./routes/projects.js";
import taskRoutes from "./routes/tasks.js";
import { requireEnvJwtSecret } from "./middleware/auth.js";
import { errorHandler } from "./errorHandler.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const app = express();
const PORT = Number(process.env.PORT) || 4000;

// Validate JWT at startup in production
if (process.env.NODE_ENV === "production") {
  requireEnvJwtSecret();
}

app.use(
  cors({
    origin: process.env.CORS_ORIGIN?.split(",").map((s) => s.trim()) ?? true,
    credentials: true,
  }),
);
app.use(express.json());

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "team-task-manager-api" });
});

app.use("/api/auth", authRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/tasks", taskRoutes);

app.use("/api", (_req, res) => {
  res.status(404).json({ error: "Not found" });
});

const staticDir = path.join(__dirname, "..", "public");
app.use(express.static(staticDir));
app.get("*", (_req, res, next) => {
  res.sendFile(path.join(staticDir, "index.html"), (err) => {
    if (err) next(err);
  });
});

app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`API listening on port ${PORT}`);
});
