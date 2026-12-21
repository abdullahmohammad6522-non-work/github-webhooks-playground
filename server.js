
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
  const eventType = req.headers["x-github-event"];
  const deliveryId = req.headers["x-github-delivery"];
  const payload = req.body;

  console.log("\n========== WEBHOOK RECEIVED ==========");

  console.log("Event:", eventType);
  console.log("Delivery ID:", deliveryId);
  console.log("Action:", payload.action);

  if (eventType === "pull_request") {
    const pr = payload.pull_request;

    console.log("PR Number:", payload.number);
    console.log("Title:", pr?.title);
    console.log("Author:", pr?.user?.login);
    console.log("Source Branch:", pr?.head?.ref);
    console.log("Target Branch:", pr?.base?.ref);

    if (payload.action === "closed") {
      if (pr?.merged === true) {
        console.log("STATUS: PR MERGED");
      } else {
        console.log("STATUS: PR CLOSED WITHOUT MERGING");
      }
    }
  }

  if (eventType === "push") {
    console.log("Branch:", payload.ref);
    console.log("Previous SHA:", payload.before);
    console.log("Latest SHA:", payload.after);
    console.log("Commit Count:", payload.commits?.length ?? 0);
  }

  console.log("======================================\n");

  res.status(200).json({
    success: true,
    receivedEvent: eventType,
    deliveryId
  });
});


// Start server
app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
