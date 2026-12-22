
// // const express = require("express");

// // const app = express();
// // const PORT = 5000;

// // // Middleware: Parse incoming JSON request bodies
// // app.use(express.json());

// // // Health-check endpoint
// // app.get("/health", (req, res) => {
// //   res.status(200).json({
// //     status: "OK",
// //     message: "Webhook server is running",
// //   });
// // });

// // // GitHub webhook endpoint

// // app.post("/webhooks/github", (req, res) => {
// //   const eventType = req.headers["x-github-event"];
// //   const deliveryId = req.headers["x-github-delivery"];
// //   const payload = req.body;

// //   console.log("\n========== WEBHOOK RECEIVED ==========");

// //   console.log("Event:", eventType);
// //   console.log("Delivery ID:", deliveryId);
// //   console.log("Action:", payload.action);

// //   if (eventType === "pull_request") {
// //     const pr = payload.pull_request;

// //     console.log("PR Number:", payload.number);
// //     console.log("Title:", pr?.title);
// //     console.log("Author:", pr?.user?.login);
// //     console.log("Source Branch:", pr?.head?.ref);
// //     console.log("Target Branch:", pr?.base?.ref);

// //     if (payload.action === "closed") {
// //       if (pr?.merged === true) {
// //         console.log("STATUS: PR MERGED");
// //       } else {
// //         console.log("STATUS: PR CLOSED WITHOUT MERGING");
// //       }
// //     }
// //   }

// //   if (eventType === "push") {
// //     console.log("Branch:", payload.ref);
// //     console.log("Previous SHA:", payload.before);
// //     console.log("Latest SHA:", payload.after);
// //     console.log("Commit Count:", payload.commits?.length ?? 0);
// //   }

// //   console.log("======================================\n");

// //   res.status(200).json({
// //     success: true,
// //     receivedEvent: eventType,
// //     deliveryId
// //   });
// // });


// // // Start server
// // app.listen(PORT, () => {
// //   console.log(`Server running at http://localhost:${PORT}`);
// // });

// require("dotenv").config();

// const express = require("express");
// const crypto = require("crypto");

// const app = express();
// const PORT = process.env.PORT || 5000;
// const WEBHOOK_SECRET = process.env.WEBHOOK_SECRET;

// if (!WEBHOOK_SECRET) {
//   throw new Error("WEBHOOK_SECRET is missing from .env");
// }

// // Parse JSON AND preserve the original request bytes
// app.use(
//   express.json({
//     verify: (req, res, buf) => {
//       req.rawBody = Buffer.from(buf);
//     },
//   })
// );

// // Verify GitHub signature
// function verifySignature(req) {
//   const signature = req.headers["x-hub-signature-256"];

//   if (!signature || !req.rawBody) {
//     return false;
//   }

//   // Calculate our expected signature
//   const expectedSignature =
//     "sha256=" +
//     crypto
//       .createHmac("sha256", WEBHOOK_SECRET)
//       .update(req.rawBody)
//       .digest("hex");

//   // Compare signatures safely
//   const receivedBuffer = Buffer.from(signature, "utf8");
//   const expectedBuffer = Buffer.from(expectedSignature, "utf8");

//   if (receivedBuffer.length !== expectedBuffer.length) {
//     return false;
//   }

//   return crypto.timingSafeEqual(
//     receivedBuffer,
//     expectedBuffer
//   );
// }

// // Health check
// app.get("/health", (req, res) => {
//   res.status(200).json({
//     status: "OK",
//   });
// });

// // GitHub webhook endpoint
// app.post("/webhooks/github", (req, res) => {

//   // Step 1: Verify authenticity
//   const isValid = verifySignature(req);

//   if (!isValid) {
//     console.log("Invalid webhook signature!");

//     return res.status(401).json({
//       success: false,
//       message: "Invalid signature",
//     });
//   }

//   console.log("Verified GitHub webhook!");

//   // Step 2: Read event information
//   const eventType = req.headers["x-github-event"];
//   const deliveryId = req.headers["x-github-delivery"];
//   const payload = req.body;

//   console.log("Event:", eventType);
//   console.log("Delivery ID:", deliveryId);
//   console.log("Action:", payload.action);

//   // Step 3: Acknowledge receipt
//   return res.status(200).json({
//     success: true,
//     message: "Verified webhook received",
//   });
// });

// app.listen(PORT, () => {
//   console.log(`Server running on port ${PORT}`);
// });

require("dotenv").config();
require("./workers/webhookWorkers");
const express = require("express");
const crypto = require("crypto");
const mongoose = require("mongoose");

const WebhookEvent = require("./models/WebhookEvent");

const app = express();

const PORT = process.env.PORT || 5000;
const WEBHOOK_SECRET = process.env.WEBHOOK_SECRET;

// Preserve the original body for signature verification
app.use(
  express.json({
    verify: (req, res, buf) => {
      req.rawBody = Buffer.from(buf);
    },
  })
);

// Verify GitHub signature
function verifySignature(req) {
  const signature = req.headers["x-hub-signature-256"];

  if (!signature || !req.rawBody) {
    return false;
  }

  const expected =
    "sha256=" +
    crypto
      .createHmac("sha256", WEBHOOK_SECRET)
      .update(req.rawBody)
      .digest("hex");

  const receivedBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);

  if (receivedBuffer.length !== expectedBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(
    receivedBuffer,
    expectedBuffer
  );
}

// Health check
app.get("/health", (req, res) => {
  res.json({ status: "OK" });
});

// GitHub webhook receiver
app.post("/webhooks/github", async (req, res) => {
  // 1. Verify signature
  if (!verifySignature(req)) {
    return res.status(401).json({
      success: false,
      message: "Invalid signature",
    });
  }

  // 2. Extract information
  const deliveryId = req.headers["x-github-delivery"];
  const event = req.headers["x-github-event"];
  const payload = req.body;

  if (!deliveryId || !event) {
    return res.status(400).json({
      success: false,
      message: "Missing delivery ID or event type",
    });
  }

  try {
    // 3. Save event in database
    await WebhookEvent.create({
      deliveryId,
      event,
      action: payload.action || null,
      payload,
      status: "pending",
    });

    console.log("Webhook saved:", deliveryId);

    // 4. Acknowledge receipt
    return res.status(202).json({
      success: true,
      message: "Webhook accepted for processing",
    });

  } catch (error) {

    // 5. Handle duplicate delivery
    if (error.code === 11000) {
      console.log("Duplicate delivery:", deliveryId);

      return res.status(200).json({
        success: true,
        duplicate: true,
        message: "Event already received",
      });
    }

    console.error("Database error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not save webhook",
    });
  }
});

// Connect database before accepting requests
mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => {
    console.log("MongoDB connected");

    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  })
  .catch((error) => {
    console.error("MongoDB connection failed:", error);
    process.exit(1);
  });