import express, { Application } from "express";
import path from "path";
import dotenv from "dotenv";
import identityRoutes from "./routes/identityRoutes";

dotenv.config();

const app: Application = express();

// ── Middleware ────────────────────────────────────────────────────────────────
app.use(express.json());

// ── Serve frontend static files ───────────────────────────────────────────────
app.use(express.static(path.join(__dirname, "..", "public")));

// ── API Routes ────────────────────────────────────────────────────────────────
app.use("/", identityRoutes);

// ── Health check ──────────────────────────────────────────────────────────────
app.get("/health", (_req, res) => {
  res.status(200).json({ status: "ok", timestamp: new Date().toISOString() });
});

// ── 404 handler ───────────────────────────────────────────────────────────────
app.use((_req, res) => {
  res.status(404).json({ error: "Route not found" });
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`🚀 Server is running on port ${PORT}`);
});

export default app;
