// =============================================
// Priority Inbox - Stage 6
// Min-Heap to find Top N priority notifications
// Priority: Placement(3) > Result(2) > Event(1)
// Recency breaks ties within same type
// =============================================

const { Log } = require("../logging_middleware/logger");

// Type weights as specified: Placement > Result > Event
const TYPE_WEIGHT = {
  Placement: 3,
  Result: 2,
  Event: 1,
};

/**
 * Calculates priority score for a notification.
 * Formula: typeWeight * 1_000_000_000 + timestamp_seconds
 * Large multiplier ensures type always dominates over recency.
 *
 * @param {Object} notification - { ID, Type, Message, Timestamp }
 * @returns {number} priority score
 */
function getPriorityScore(notification) {
  const weight = TYPE_WEIGHT[notification.Type] || 0;
  const timestampSeconds = Math.floor(
    new Date(notification.Timestamp).getTime() / 1000
  );
  return weight * 1_000_000_000 + timestampSeconds;
}

// ---- Min-Heap Implementation ----
// A Min-Heap always keeps the SMALLEST element at the top.
// We use a min-heap of size N to track the TOP N notifications:
// - If a new notification's priority > heap top → replace the top
// - This way the heap always contains the N highest-priority items

class MinHeap {
  constructor() {
    this.heap = [];
  }

  size() {
    return this.heap.length;
  }

  // Returns the minimum priority element (at the top)
  peek() {
    return this.heap[0];
  }

  // Insert a new element and maintain heap property
  push(item) {
    this.heap.push(item);
    this._bubbleUp(this.heap.length - 1);
  }

  // Remove and return the minimum element
  pop() {
    const top = this.heap[0];
    const last = this.heap.pop();
    if (this.heap.length > 0) {
      this.heap[0] = last;
      this._sinkDown(0);
    }
    return top;
  }

  // Move element up until heap property is restored
  _bubbleUp(idx) {
    while (idx > 0) {
      const parent = Math.floor((idx - 1) / 2);
      if (this.heap[parent].priority <= this.heap[idx].priority) break;
      [this.heap[parent], this.heap[idx]] = [this.heap[idx], this.heap[parent]];
      idx = parent;
    }
  }

  // Move element down until heap property is restored
  _sinkDown(idx) {
    const n = this.heap.length;
    while (true) {
      let smallest = idx;
      const left = 2 * idx + 1;
      const right = 2 * idx + 2;

      if (left < n && this.heap[left].priority < this.heap[smallest].priority)
        smallest = left;
      if (right < n && this.heap[right].priority < this.heap[smallest].priority)
        smallest = right;

      if (smallest === idx) break;

      [this.heap[smallest], this.heap[idx]] = [this.heap[idx], this.heap[smallest]];
      idx = smallest;
    }
  }
}

/**
 * Returns the top N highest-priority notifications using a Min-Heap.
 * Time complexity: O(n log k) where n = total notifications, k = topN
 *
 * @param {Array} notifications - All notifications from API
 * @param {number} topN - How many top notifications to return (default: 10)
 * @returns {Array} Top N notifications sorted by priority descending
 */
async function getTopNotifications(notifications, topN = 10) {
  await Log("backend", "info", "service", `Finding top ${topN} notifications`);
  await Log("backend", "debug", "domain", `Total notifications: ${notifications.length}`);

  const heap = new MinHeap();

  for (const notification of notifications) {
    const priority = getPriorityScore(notification);
    const item = { priority, notification };

    if (heap.size() < topN) {
      // Heap not full yet — just add it
      heap.push(item);
    } else if (priority > heap.peek().priority) {
      // New item has higher priority than the current minimum in heap
      // Replace the minimum with this new item
      heap.pop();
      heap.push(item);
    }
  }

  // Extract all items from heap and sort descending by priority
  const result = [];
  while (heap.size() > 0) {
    result.push(heap.pop());
  }

  // Sort highest priority first
  result.sort((a, b) => b.priority - a.priority);

  await Log("backend", "info", "domain", `Returning top ${result.length} notifications`);

  return result.map((item) => ({
    ...item.notification,
    priorityScore: item.priority,
    typeWeight: TYPE_WEIGHT[item.notification.Type],
  }));
}

module.exports = { getTopNotifications, getPriorityScore };