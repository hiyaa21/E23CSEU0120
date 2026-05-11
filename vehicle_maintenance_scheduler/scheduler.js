// =============================================
// Scheduler - Knapsack Algorithm
// Picks best vehicle tasks within budget
// WITHOUT using external algorithm libraries
// =============================================

const { Log } = require("../logging_middleware/logger");

/**
 * Solves the 0/1 Knapsack problem to find the optimal set of tasks.
 *
 * Think of it like packing a bag:
 * - Bag capacity = MechanicHours (budget)
 * - Each item = a vehicle task (has weight=Duration, value=Impact)
 * - Goal = maximize total Impact without exceeding MechanicHours
 *
 * @param {Array} tasks   - List of { TaskID, Duration, Impact }
 * @param {number} budget - Available mechanic hours for the depot
 * @returns {Object}      - { selectedTasks, totalDuration, totalImpact }
 */
async function scheduleTasksForDepot(tasks, budget) {
  const n = tasks.length;

  await Log("backend", "debug", "domain", `Running knapsack: ${n} tasks`);

  // Build a 2D DP table: dp[i][w] = max impact using first i tasks with w hours
  // We use 1D array optimization to save memory
  const dp = new Array(budget + 1).fill(0);

  // Fill the DP table
  for (let i = 0; i < n; i++) {
    const { Duration, Impact } = tasks[i];

    // Traverse backwards to avoid using same task twice (0/1 knapsack)
    for (let w = budget; w >= Duration; w--) {
      dp[w] = Math.max(dp[w], dp[w - Duration] + Impact);
    }
  }

  // Backtrack to find which tasks were actually selected
  const selectedTasks = [];
  let remainingBudget = budget;

  for (let i = n - 1; i >= 0; i--) {
    const { Duration, Impact } = tasks[i];

    if (
      remainingBudget >= Duration &&
      dp[remainingBudget] === dp[remainingBudget - Duration] + Impact
    ) {
      selectedTasks.push(tasks[i]);
      remainingBudget -= Duration;
    }
  }

  const totalDuration = selectedTasks.reduce((sum, t) => sum + t.Duration, 0);
  const totalImpact = selectedTasks.reduce((sum, t) => sum + t.Impact, 0);

  await Log("backend", "info", "domain", `Scheduled ${selectedTasks.length} tasks`);

  return {
    selectedTasks,
    totalDuration,
    totalImpact,
    unusedHours: budget - totalDuration,
  };
}

module.exports = { scheduleTasksForDepot };