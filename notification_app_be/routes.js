// =============================================
// Notification Routes
// All API endpoints for the notification app
// =============================================

const express = require("express");
const router = express.Router();
const { fetchNotifications } = require("./notificationService");
const { getTopNotifications } = require("./priorityInbox");
const { Log } = require("../logging_middleware/logger");

// ---- GET /api/v1/notifications ----
// Returns all notifications, with optional type filter
router.get("/", async (req, res) => {
  await Log("backend", "info", "route", "GET /api/v1/notifications called");

  try {
    const { type } = req.query;
    let notifications = await fetchNotifications();

    // Optional filter by type
    if (type) {
      const validTypes = ["Placement", "Event", "Result"];
      if (!validTypes.includes(type)) {
        await Log("backend", "warn", "handler", `Invalid type filter: ${type}`);
        return res.status(400).json({
          success: false,
          error: `Invalid type. Must be one of: ${validTypes.join(", ")}`,
        });
      }
      notifications = notifications.filter((n) => n.Type === type);
      await Log("backend", "debug", "handler", `Filtered by type: ${type}`);
    }

    await Log("backend", "info", "controller", `Returning ${notifications.length} notifications`);

    return res.status(200).json({
      success: true,
      data: {
        total: notifications.length,
        notifications,
      },
    });
  } catch (err) {
    await Log("backend", "error", "handler", "Failed to get notifications");
    return res.status(500).json({
      success: false,
      error: "Failed to fetch notifications",
    });
  }
});

// ---- GET /api/v1/notifications/priority ----
// Stage 6: Returns top N notifications by priority
// Priority: Placement > Result > Event, recency breaks ties
router.get("/priority", async (req, res) => {
  await Log("backend", "info", "route", "GET /api/v1/notifications/priority");

  try {
    // Allow client to specify how many top notifications they want (default 10)
    const topN = parseInt(req.query.top) || 10;

    if (topN < 1 || topN > 100) {
      await Log("backend", "warn", "handler", `Invalid top value: ${topN}`);
      return res.status(400).json({
        success: false,
        error: "top must be between 1 and 100",
      });
    }

    const notifications = await fetchNotifications();
    const topNotifications = await getTopNotifications(notifications, topN);

    await Log("backend", "info", "controller", `Priority inbox: top ${topN} returned`);

    return res.status(200).json({
      success: true,
      data: {
        topN,
        total: notifications.length,
        notifications: topNotifications,
      },
    });
  } catch (err) {
    await Log("backend", "error", "handler", "Failed to get priority inbox");
    return res.status(500).json({
      success: false,
      error: "Failed to fetch priority notifications",
    });
  }
});

// ---- GET /api/v1/notifications/:id ----
// Returns a single notification by ID
router.get("/:id", async (req, res) => {
  await Log("backend", "info", "route", `GET /api/v1/notifications/${req.params.id}`);

  try {
    const { id } = req.params;
    const notifications = await fetchNotifications();
    const notification = notifications.find((n) => n.ID === id);

    if (!notification) {
      await Log("backend", "warn", "handler", `Notification not found: ${id}`);
      return res.status(404).json({
        success: false,
        error: "Notification not found",
      });
    }

    await Log("backend", "info", "controller", `Returning notification: ${id}`);

    return res.status(200).json({
      success: true,
      data: notification,
    });
  } catch (err) {
    await Log("backend", "error", "handler", "Failed to get notification by ID");
    return res.status(500).json({
      success: false,
      error: "Failed to fetch notification",
    });
  }
});

module.exports = router;