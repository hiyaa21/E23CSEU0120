// =============================================
// Notification API Service
// Fetches notifications from Affordmed server
// =============================================

const config = require("./config");
const { Log } = require("../logging_middleware/logger");

/**
 * Fetches all notifications from Affordmed evaluation API
 * @returns {Promise<Array>} Array of notification objects
 */
async function fetchNotifications() {
  await Log("backend", "info", "service", "Fetching notifications from API");

  try {
    const response = await fetch(
      `${config.affordmedBaseUrl}/notifications`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${config.accessToken}`,
          "Content-Type": "application/json",
        },
      }
    );

    if (!response.ok) {
      await Log("backend", "error", "service", `API error: ${response.status}`);
      throw new Error(`Failed to fetch notifications: ${response.status}`);
    }

    const data = await response.json();
    await Log("backend", "info", "service", `Fetched ${data.notifications.length} notifications`);
    return data.notifications;
  } catch (err) {
    await Log("backend", "fatal", "service", "Failed to fetch notifications");
    throw err;
  }
}

module.exports = { fetchNotifications };