

const express = require("express");

const app = express();
const PORT = 5000;

// Middleware: Parse incoming JSON request bodies
app.use(express.json());

// Health-check endpoint
app.get("/health", (req, res) => {
  res.status(200).json({
    status: "OK",
    message: "Webhook server is running",
  });
});

// GitHub webhook endpoint
app.post("/webhooks/github", (req, res) => {
  console.log("Webhook received!");

  // Request headers
  console.log("Headers:", req.headers);

  // Event type
  const eventType = req.headers["x-github-event"];

  // Request body
  const payload = req.body;

  console.log("Event Type:", eventType);
  console.log("Payload:", payload);
console.log('====================================');
console.log('fffffffffff');
console.log('====================================');
  res.status(200).json({
    success: true,
    message: "Webhook received successfully",
    event: eventType,
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
