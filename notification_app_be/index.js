// =============================================
// Notification App - Express Server
// Campus Notifications Microservice
// =============================================

const express = require("express");
const config = require("./config");
const notificationRoutes = require("./routes");
const { Log } = require("../logging_middleware/logger");

const app = express();

// ---- Middleware ----
app.use(express.json());

// Request logger middleware - logs every incoming request
app.use(async (req, res, next) => {
  await Log("backend", "info", "middleware", `${req.method} ${req.path}`);
  next();
});

// ---- Routes ----
app.use("/api/v1/notifications", notificationRoutes);

// ---- Health Check ----
app.get("/health", async (req, res) => {
  await Log("backend", "info", "route", "Health check called");
  return res.status(200).json({
    success: true,
    message: "Notification service is running",
    timestamp: new Date().toISOString(),
  });
});

// ---- 404 Handler ----
app.use(async (req, res) => {
  await Log("backend", "warn", "middleware", `Route not found: ${req.path}`);
  return res.status(404).json({
    success: false,
    error: `Route ${req.path} not found`,
  });
});

// ---- Global Error Handler ----
app.use(async (err, req, res, next) => {
  await Log("backend", "error", "middleware", "Unhandled server error");
  return res.status(500).json({
    success: false,
    error: "Internal server error",
  });
});

// ---- Start Server ----
app.listen(config.port, async () => {
  await Log("backend", "info", "route", `Server started on port ${config.port}`);
  console.log(`\n🚀 Notification Service running on http://localhost:${config.port}`);
  console.log(`\nAvailable endpoints:`);
  console.log(`  GET  /health`);
  console.log(`  GET  /api/v1/notifications`);
  console.log(`  GET  /api/v1/notifications?type=Placement`);
  console.log(`  GET  /api/v1/notifications/priority`);
  console.log(`  GET  /api/v1/notifications/priority?top=5`);
  console.log(`  GET  /api/v1/notifications/:id\n`);
});

module.exports = app;