
const mongoose = require("mongoose");

const webhookEventSchema = new mongoose.Schema({
  deliveryId: {
    type: String,
    required: true,
    unique: true,
  },

  event: {
    type: String,
    required: true,
  },

  action: {
    type: String,
    default: null,
  },

  payload: {
    type: mongoose.Schema.Types.Mixed,
    required: true,
  },

  status: {
    type: String,
    enum: ["pending", "processing", "processed", "failed"],
    default: "pending",
  },

  attempts: {
    type: Number,
    default: 0,
  },

  receivedAt: {
    type: Date,
    default: Date.now,
  },

  processedAt: {
    type: Date,
    default: null,
  },

  nextAttemptAt: {
    type: Date,
    default: Date.now,
  },

  lockedUntil: {
    type: Date,
    default: null,
  },

  lastError: {
    type: String,
    default: null,
  },
});

module.exports = mongoose.model(
  "WebhookEvent",
  webhookEventSchema
);