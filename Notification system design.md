# Notification System Design

---

# Stage 1

## Overview

A campus notification platform where students receive real-time updates regarding **Placements**, **Events**, and **Results**.

---

## Core Actions (REST API Endpoints)

### 1. Get All Notifications for a Student

```
GET /api/v1/notifications
```

**Headers:**
```json
{
  "Authorization": "Bearer <token>",
  "Content-Type": "application/json"
}
```

**Query Parameters:**
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| type | string | No | Filter by type: `Placement`, `Event`, `Result` |
| isRead | boolean | No | Filter by read status |
| page | integer | No | Page number (default: 1) |
| limit | integer | No | Items per page (default: 20) |

**Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "notifications": [
      {
        "id": "d146095a-0d86-4a34-9e69-3900a14576bc",
        "type": "Placement",
        "message": "Google hiring drive on 25th May",
        "isRead": false,
        "createdAt": "2026-04-22T17:51:30Z"
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 100
    }
  }
}
```

---

### 2. Get a Single Notification

```
GET /api/v1/notifications/:id
```

**Headers:**
```json
{
  "Authorization": "Bearer <token>"
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "id": "d146095a-0d86-4a34-9e69-3900a14576bc",
    "type": "Placement",
    "message": "Google hiring drive on 25th May",
    "isRead": false,
    "createdAt": "2026-04-22T17:51:30Z"
  }
}
```

**Response (404 Not Found):**
```json
{
  "success": false,
  "error": "Notification not found"
}
```

---

### 3. Mark a Notification as Read

```
PATCH /api/v1/notifications/:id/read
```

**Headers:**
```json
{
  "Authorization": "Bearer <token>"
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Notification marked as read",
  "data": {
    "id": "d146095a-0d86-4a34-9e69-3900a14576bc",
    "isRead": true
  }
}
```

---

### 4. Mark All Notifications as Read

```
PATCH /api/v1/notifications/read-all
```

**Headers:**
```json
{
  "Authorization": "Bearer <token>"
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "message": "All notifications marked as read",
  "data": {
    "updatedCount": 42
  }
}
```

---

### 5. Send a Notification (Admin Only)

```
POST /api/v1/notifications
```

**Headers:**
```json
{
  "Authorization": "Bearer <admin-token>",
  "Content-Type": "application/json"
}
```

**Request Body:**
```json
{
  "type": "Placement",
  "message": "Google hiring drive on 25th May",
  "studentIds": ["student-id-1", "student-id-2"]
}
```

**Response (201 Created):**
```json
{
  "success": true,
  "message": "Notifications sent successfully",
  "data": {
    "sentCount": 2
  }
}
```

---

### 6. Delete a Notification

```
DELETE /api/v1/notifications/:id
```

**Headers:**
```json
{
  "Authorization": "Bearer <token>"
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Notification deleted successfully"
}
```

---

### 7. Get Unread Notification Count

```
GET /api/v1/notifications/unread-count
```

**Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "unreadCount": 5
  }
}
```

---

## Real-Time Notification Mechanism

### Chosen Approach: Server-Sent Events (SSE)

**Why SSE over WebSockets?**

| Factor | SSE | WebSockets |
|--------|-----|------------|
| Direction | Server → Client (one-way) | Bidirectional |
| Use case fit | Perfect — server pushes notifications | Overkill for notifications |
| Complexity | Simple, uses HTTP | Requires separate WS server |
| Auto-reconnect | Built-in | Manual implementation |
| Firewall/proxy | Works through standard HTTP | Often blocked |

Notifications are purely server → client (student doesn't send notifications back), making SSE the ideal fit.

### SSE Endpoint

```
GET /api/v1/notifications/stream
```

**Headers:**
```json
{
  "Authorization": "Bearer <token>",
  "Accept": "text/event-stream"
}
```

**Server Response (streaming):**
```
Content-Type: text/event-stream
Cache-Control: no-cache
Connection: keep-alive

data: {"id":"abc123","type":"Placement","message":"Google hiring","createdAt":"2026-04-22T17:51:30Z"}

data: {"id":"def456","type":"Result","message":"mid-sem results out","createdAt":"2026-04-22T18:00:00Z"}
```

### How It Works

```
Student opens app
      ↓
Browser connects to GET /api/v1/notifications/stream
      ↓
Server keeps connection open
      ↓
When admin sends notification → server pushes event
      ↓
Browser receives it instantly → UI updates in real-time
      ↓
Connection auto-reconnects if dropped
```

---

# Stage 2

## Recommended Database: PostgreSQL

### Why PostgreSQL?

| Reason | Explanation |
|--------|-------------|
| Relational structure | Notifications belong to students — a clear relational model |
| ACID compliance | No notification should be lost or duplicated |
| Rich indexing | Supports composite, partial, and GIN indexes for fast querying |
| JSON support | Can store metadata as JSONB if needed |
| Scalability | Handles millions of rows efficiently with proper indexing |
| Industry standard | Widely used, well-documented, strong community |

NoSQL (e.g. MongoDB) would work but offers no advantage here — our data is structured and relational.

---

## Database Schema

### Table: `students`

```sql
CREATE TABLE students (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        VARCHAR(100) NOT NULL,
  email       VARCHAR(150) UNIQUE NOT NULL,
  created_at  TIMESTAMP DEFAULT NOW()
);
```

### Table: `notifications`

```sql
CREATE TYPE notification_type AS ENUM ('Placement', 'Event', 'Result');

CREATE TABLE notifications (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id  UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  type        notification_type NOT NULL,
  message     TEXT NOT NULL,
  is_read     BOOLEAN DEFAULT FALSE,
  created_at  TIMESTAMP DEFAULT NOW()
);
```

### Indexes

```sql
-- Speed up fetching all notifications for a student
CREATE INDEX idx_notifications_student_id ON notifications(student_id);

-- Speed up filtering unread notifications per student
CREATE INDEX idx_notifications_student_unread ON notifications(student_id, is_read);

-- Speed up ordering by time
CREATE INDEX idx_notifications_created_at ON notifications(created_at DESC);

-- Composite index for the most common query pattern
CREATE INDEX idx_notifications_student_read_time 
  ON notifications(student_id, is_read, created_at DESC);
```

---

## SQL Queries for REST APIs

### GET /api/v1/notifications (with pagination)

```sql
SELECT id, type, message, is_read, created_at
FROM notifications
WHERE student_id = $1
ORDER BY created_at DESC
LIMIT $2 OFFSET $3;
```

### GET /api/v1/notifications/:id

```sql
SELECT id, type, message, is_read, created_at
FROM notifications
WHERE id = $1 AND student_id = $2;
```

### PATCH /api/v1/notifications/:id/read

```sql
UPDATE notifications
SET is_read = TRUE
WHERE id = $1 AND student_id = $2;
```

### PATCH /api/v1/notifications/read-all

```sql
UPDATE notifications
SET is_read = TRUE
WHERE student_id = $1 AND is_read = FALSE;
```

### POST /api/v1/notifications

```sql
INSERT INTO notifications (student_id, type, message)
VALUES ($1, $2, $3)
RETURNING id, student_id, type, message, is_read, created_at;
```

### DELETE /api/v1/notifications/:id

```sql
DELETE FROM notifications
WHERE id = $1 AND student_id = $2;
```

### GET /api/v1/notifications/unread-count

```sql
SELECT COUNT(*) AS unread_count
FROM notifications
WHERE student_id = $1 AND is_read = FALSE;
```

---

## Problems as Data Volume Increases

| Problem | Description | Solution |
|---------|-------------|----------|
| Slow queries | Full table scans on 5M+ rows | Composite indexes |
| Table bloat | Old notifications pile up | Partition by `created_at` or archive old rows |
| Write contention | Mass inserts during placement season | Use a message queue (Stage 5) |
| Connection exhaustion | Too many DB connections | Connection pooling (PgBouncer) |
| Storage costs | Storing millions of messages | Archive notifications older than 6 months to cold storage |

---

# Stage 3

## Is the Original Query Accurate?

```sql
SELECT * FROM notifications
WHERE studentID = 1042 AND isRead = false
ORDER BY createdAt DESC;
```

**Yes, the logic is correct** — it fetches all unread notifications for a student, newest first. But it has serious performance problems at scale.

---

## Why Is It Slow?

**1. `SELECT *` fetches all columns** — wasteful when you only need a few fields. Increases memory usage and network transfer.

**2. No index on `(studentID, isRead)`** — the database does a full sequential scan across all 5,000,000 rows to find matches for one student.

**3. `ORDER BY createdAt DESC` without an index** — after filtering, PostgreSQL must sort the result set in memory (filesort), which is expensive.

**4. No `LIMIT`** — if a student has 10,000 unread notifications, all 10,000 are returned at once. The application likely only shows 20 at a time.

---

## Improved Query

```sql
SELECT id, type, message, created_at
FROM notifications
WHERE student_id = 1042 AND is_read = false
ORDER BY created_at DESC
LIMIT 20 OFFSET 0;
```

**Changes made:**
- `SELECT *` → `SELECT id, type, message, created_at` (only needed columns)
- Added `LIMIT 20` for pagination
- Relies on the composite index: `(student_id, is_read, created_at DESC)`

**Add this index:**
```sql
CREATE INDEX idx_notifications_student_read_time
  ON notifications(student_id, is_read, created_at DESC);
```

With this index, PostgreSQL performs an **index range scan** instead of a full table scan — reducing query time from seconds to milliseconds even at 5M rows.

---

## Should We Add Indexes on Every Column?

**No. This is bad advice.**

| Issue | Explanation |
|-------|-------------|
| Write overhead | Every INSERT/UPDATE/DELETE must update all indexes — slows writes significantly |
| Storage cost | Each index consumes disk space |
| Query planner confusion | Too many indexes can confuse PostgreSQL's query planner |
| Diminishing returns | Low-cardinality columns (like `is_read` with only true/false) are poor standalone index candidates |

**Good indexing strategy:** only index columns used in `WHERE`, `ORDER BY`, or `JOIN` clauses in your most frequent queries. Use **composite indexes** that match your query patterns.

---

## Query: Students Who Got a Placement Notification in Last 7 Days

```sql
SELECT DISTINCT s.id, s.name, s.email
FROM students s
JOIN notifications n ON n.student_id = s.id
WHERE n.type = 'Placement'
  AND n.created_at >= NOW() - INTERVAL '7 days';
```

**Supporting index:**
```sql
CREATE INDEX idx_notifications_type_created 
  ON notifications(type, created_at DESC);
```

---

# Stage 4

## Problem

Notifications are fetched from the database on **every page load for every student**. With 50,000 students, this causes:
- Thousands of DB queries per minute
- DB CPU/memory exhaustion
- Slow response times
- Poor user experience

---

## Suggested Solutions

### Solution 1: In-Memory Caching (Redis) — Recommended

Cache each student's notifications in Redis with a short TTL (Time To Live).

```
Student page loads
      ↓
Check Redis cache for student_id
      ↓
Cache HIT → return cached data instantly (< 1ms)
Cache MISS → query DB → store in Redis with TTL → return data
      ↓
When new notification arrives → invalidate that student's cache
```

**Implementation:**
```
Cache key:   notifications:student:{studentId}
Cache value: JSON array of notifications
TTL:         60 seconds
```

**Tradeoffs:**
| Pro | Con |
|-----|-----|
| Dramatically reduces DB load | Slight data staleness (up to TTL seconds) |
| Sub-millisecond reads | Added infrastructure (Redis server) |
| Scales to millions of users | Cache invalidation logic needed |

---

### Solution 2: Pagination + Limit

Never fetch all notifications at once. Always use `LIMIT` and `OFFSET`:

```sql
SELECT * FROM notifications
WHERE student_id = $1
ORDER BY created_at DESC
LIMIT 20 OFFSET 0;
```

**Tradeoffs:**
| Pro | Con |
|-----|-----|
| Reduces data transferred | Still hits DB on every load |
| Simple to implement | Doesn't solve thundering herd problem |

---

### Solution 3: HTTP Caching (ETags / Cache-Control)

Return `ETag` headers with responses. Browser sends `If-None-Match` on next request. If data unchanged, server returns `304 Not Modified` with no body.

**Tradeoffs:**
| Pro | Con |
|-----|-----|
| Zero bandwidth for unchanged data | Still hits server (just lighter) |
| No extra infrastructure | Requires ETag implementation |

---

### Recommended Combined Strategy

```
Redis cache (primary) + Pagination + SSE for real-time updates
```

Use SSE (from Stage 1) to push new notifications to the client in real-time — so the page never needs to poll/reload to check for new notifications.

---

# Stage 5

## Problems with the Current Implementation

```javascript
function notify_all(student_ids: array, message: string):
    for student_id in student_ids:
        send_email(student_id, message)   // calls Email API
        save_to_db(student_id, message)   // DB insert
        push_to_app(student_id, message)  // real-time push
```

### Issues:

**1. Sequential processing** — students are notified one by one. For 50,000 students, this takes an extremely long time. If each operation takes 100ms, that's 5,000 seconds (~83 minutes).

**2. No fault tolerance** — if `send_email` fails for student 25,000, the loop crashes. The remaining 25,000 students never get notified. This is confirmed by the log: 200 students were missed midway.

**3. Tight coupling** — email, DB write, and real-time push happen together. If the email API is slow, it blocks DB writes and push notifications too.

**4. No retry mechanism** — failed operations are silently lost with no way to retry.

**5. DB write inside a loop** — 50,000 individual INSERT statements instead of a bulk insert. Extremely inefficient.

---

## Should Email and DB Save Happen Together?

**No — they should be decoupled.**

Email is an external service that can fail, be slow, or rate-limited. If we couple it with the DB write, a failed email blocks the notification from being saved. The student then gets no notification at all — worse than getting a delayed email.

**The DB save should always succeed first.** Email is a delivery mechanism — the notification exists regardless of whether the email was delivered.

---

## Redesigned Implementation: Message Queue Architecture

```
Admin clicks "Notify All"
        ↓
Single API call → bulk insert all notifications into DB
        ↓
Push one message per student into a Queue (e.g. BullMQ / RabbitMQ)
        ↓
Multiple workers consume from queue in parallel
        ↓
Each worker:
  - send_email(student_id, message)   → retry up to 3 times on failure
  - push_to_app(student_id, message)  → retry up to 3 times on failure
        ↓
Failed jobs go to Dead Letter Queue for manual review
```

### Revised Pseudocode

```javascript
function notify_all(student_ids: array, message: string):
    // Step 1: Bulk insert all notifications into DB at once
    bulk_save_to_db(student_ids, message)

    // Step 2: Push all jobs to queue (non-blocking, instant)
    for student_id in student_ids:
        queue.push({
            student_id: student_id,
            message: message,
            retries: 0,
            max_retries: 3
        })

// Worker processes queue in parallel (multiple workers)
function worker():
    job = queue.consume()
    try:
        send_email(job.student_id, job.message)
        push_to_app(job.student_id, job.message)
    catch error:
        if job.retries < job.max_retries:
            queue.push(job with retries + 1)  // retry
        else:
            dead_letter_queue.push(job)        // escalate
```

### Benefits of This Design

| Benefit | Explanation |
|---------|-------------|
| Fast for admin | Returns instantly after DB insert + queue push |
| Fault tolerant | Failed emails are retried automatically |
| Decoupled | Email failure doesn't affect DB or push |
| Scalable | Add more workers to process faster |
| Auditable | Dead letter queue captures all failures |
| Bulk DB insert | One query for 50,000 rows instead of 50,000 queries |

---

# Stage 6

## Priority Inbox: Top 10 Notifications

### Approach

To find the top 10 most important unread notifications, we rank each notification using a **priority score** combining:

1. **Type weight** — `Placement (3) > Result (2) > Event (1)` — as specified
2. **Recency** — newer notifications rank higher within the same type

### Priority Formula

```
priority = typeWeight * 1,000,000 + (timestamp in seconds)
```

Multiplying type weight by a large number ensures type always dominates. Recency breaks ties within the same type.

### Data Structure: Max-Heap

To efficiently maintain the top 10 as new notifications arrive, we use a **Min-Heap of size 10**:
- Keep a min-heap of size 10 (the minimum priority is always at the top)
- For each new notification: if its priority > heap minimum → replace it
- Result: heap always contains the top 10 highest-priority notifications
- Time complexity: O(n log 10) = O(n) — very efficient even for millions of notifications

### Implementation

See `notification_app_be/priorityInbox.js` for the full working implementation.

The solution:
1. Fetches all notifications from `GET /evaluation-service/notifications`
2. Assigns each a priority score based on type and timestamp
3. Uses a min-heap to efficiently extract top 10
4. Returns them sorted by priority (highest first)