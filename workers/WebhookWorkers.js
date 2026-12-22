
const WebhookEvent = require("../models/WebhookEvent");

const MAX_ATTEMPTS = 3;
const LOCK_DURATION = 30 * 1000;

// Actual event processing logic
async function processEvent(event) {
  console.log("Processing event:", event.deliveryId);

  if (event.event === "pull_request") {
    console.log("Processing PR:", event.payload.number);
    console.log("Action:", event.action);

    // Later, we'll add actual PR business logic here.
  }

  if (event.event === "push") {
    console.log("Processing push:", event.payload.ref);
  }

  // Simulate successful processing
  console.log("Event processed successfully!");
}

// Process one pending event
async function processNextEvent() {
  const now = new Date();

  // Recover expired jobs that already exhausted attempts
  await WebhookEvent.updateMany(
    {
      status: "processing",
      lockedUntil: { $lte: now },
      attempts: { $gte: MAX_ATTEMPTS },
    },
    {
      $set: {
        status: "failed",
        lockedUntil: null,
        lastError: "Worker lock expired after max attempts",
      },
    }
  );

  // Atomically claim one available event
  const event = await WebhookEvent.findOneAndUpdate(
    {
      attempts: { $lt: MAX_ATTEMPTS },
      $or: [
        {
          status: "pending",
          nextAttemptAt: { $lte: now },
        },
        {
          status: "processing",
          lockedUntil: { $lte: now },
        },
      ],
    },
    {
      $set: {
        status: "processing",
        lockedUntil: new Date(Date.now() + LOCK_DURATION),
      },
      $inc: {
        attempts: 1,
      },
    },
    { new: true }
  ).sort({ receivedAt: 1 });

  if (!event) return;

  try {
    await processEvent(event);

    await WebhookEvent.updateOne(
      { _id: event._id, status: "processing" },
      {
        $set: {
          status: "processed",
          processedAt: new Date(),
          lockedUntil: null,
          lastError: null,
        },
      }
    );

  } catch (error) {
    const exhausted = event.attempts >= MAX_ATTEMPTS;

    await WebhookEvent.updateOne(
      { _id: event._id, status: "processing" },
      {
        $set: {
          status: exhausted ? "failed" : "pending",
          lockedUntil: null,
          nextAttemptAt: new Date(
            Date.now() + Math.pow(2, event.attempts) * 1000
          ),
          lastError: error.message,
        },
      }
    );

    console.error("Processing failed:", error.message);
  }
}

// Prevent overlapping worker executions
let isRunning = false;

setInterval(async () => {
  if (isRunning) return;

  isRunning = true;

  try {
    await processNextEvent();
  } catch (error) {
    console.error("Worker error:", error);
  } finally {
    isRunning = false;
  }
}, 1000);

console.log("Webhook worker started");

module.exports = { processNextEvent };