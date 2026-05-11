
const { fetchDepots, fetchVehicles } = require("./apiService");
const { scheduleTasksForDepot } = require("./scheduler");
const { Log } = require("../logging_middleware/logger");

async function main() {
  console.log("======================================");
  console.log("  Vehicle Maintenance Scheduler");
  console.log("======================================\n");

  await Log("backend", "info", "route", "Scheduler service started");

  // Step 1: Fetch all depots and vehicles from Affordmed API
  let depots, vehicles;

  try {
    console.log("Fetching depots and vehicles from API...\n");
    [depots, vehicles] = await Promise.all([fetchDepots(), fetchVehicles()]);

    await Log("backend", "info", "controller", `Fetched ${depots.length} depots`);
    await Log("backend", "info", "controller", `Fetched ${vehicles.length} vehicles`);

    console.log(`✅ Fetched ${depots.length} depots`);
    console.log(`✅ Fetched ${vehicles.length} vehicle tasks\n`);
  } catch (err) {
    await Log("backend", "fatal", "controller", "Failed to fetch data from API");
    console.error("❌ Failed to fetch data:", err.message);
    console.error("Check your accessToken in config.js and try again.");
    process.exit(1);
  }

  // Step 2: For each depot, run the scheduler
  console.log("======================================");
  console.log("  Scheduling Results by Depot");
  console.log("======================================\n");

  const results = [];

  for (const depot of depots) {
    await Log("backend", "info", "handler", `Scheduling depot ID: ${depot.ID}`);

    console.log(`📦 Depot ${depot.ID} | Budget: ${depot.MechanicHours} hours`);
    console.log("─".repeat(50));

    const { selectedTasks, totalDuration, totalImpact, unusedHours } =
      await scheduleTasksForDepot(vehicles, depot.MechanicHours);

    // Print each selected task
    if (selectedTasks.length === 0) {
      console.log("  No tasks fit within the available budget.");
    } else {
      selectedTasks.forEach((task, idx) => {
        console.log(
          `  ${idx + 1}. TaskID: ${task.TaskID}`
        );
        console.log(
          `     Duration: ${task.Duration}h | Impact: ${task.Impact}`
        );
      });
    }

    console.log(`\n  📊 Summary:`);
    console.log(`     Tasks Selected : ${selectedTasks.length}`);
    console.log(`     Total Duration : ${totalDuration} / ${depot.MechanicHours} hours`);
    console.log(`     Unused Hours   : ${unusedHours} hours`);
    console.log(`     Total Impact   : ${totalImpact}`);
    console.log();

    await Log("backend", "info", "handler", `Depot ${depot.ID} impact: ${totalImpact}`);

    results.push({
      depotID: depot.ID,
      mechanicHoursBudget: depot.MechanicHours,
      tasksSelected: selectedTasks.length,
      totalDuration,
      totalImpact,
      unusedHours,
      selectedTaskIDs: selectedTasks.map((t) => t.TaskID),
    });
  }

  // Step 3: Print overall summary
  console.log("======================================");
  console.log("  Overall Summary");
  console.log("======================================");

  const grandTotalImpact = results.reduce((sum, r) => sum + r.totalImpact, 0);
  const grandTotalTasks = results.reduce((sum, r) => sum + r.tasksSelected, 0);

  console.log(`  Depots Processed : ${results.length}`);
  console.log(`  Total Tasks      : ${grandTotalTasks}`);
  console.log(`  Grand Impact     : ${grandTotalImpact}\n`);

  await Log("backend", "info", "controller", `Scheduler complete. Impact: ${grandTotalImpact}`);
  await Log("backend", "info", "route", "Scheduler service completed");

  console.log("✅ Scheduling complete!");
}

main();