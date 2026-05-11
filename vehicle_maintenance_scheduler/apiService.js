
const config = require("./config");
const { Log } = require("../logging_middleware/logger");

/**
 * Makes an authenticated GET request to the Affordmed API
 * @param {string} endpoint - e.g. "/depots" or "/vehicles"
 */
async function fetchFromAPI(endpoint) {
  const url = `${config.baseUrl}${endpoint}`;

  await Log("backend", "info", "service", `Fetching data from ${endpoint}`);

  try {
    const response = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${config.accessToken}`,
        "Content-Type": "application/json",
      },
    });

    if (!response.ok) {
      await Log("backend", "error", "service", `API error: ${response.status}`);
      throw new Error(`API request failed with status ${response.status}`);
    }

    const data = await response.json();
    await Log("backend", "info", "service", `Successfully fetched ${endpoint}`);
    return data;
  } catch (err) {
    await Log("backend", "fatal", "service", `Failed to fetch ${endpoint}`);
    throw err;
  }
}

async function fetchDepots() {
  await Log("backend", "debug", "repository", "Fetching all depots");
  const data = await fetchFromAPI("/depots");
  return data.depots;
}


async function fetchVehicles() {
  await Log("backend", "debug", "repository", "Fetching all vehicles");
  const data = await fetchFromAPI("/vehicles");
  return data.vehicles;
}

module.exports = { fetchDepots, fetchVehicles };
