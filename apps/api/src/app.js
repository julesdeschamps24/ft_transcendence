import express from "express";

const app = express();

app.disable("x-powered-by");
app.use(express.json());

app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

app.use((req, res) => {
  res.status(404).json({ error: "NOT_FOUND" });
});

app.use((err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "INVALID_JSON" });
  }
  console.error(err);
  res.status(500).json({ error: "INTERNAL_ERROR" });
});

export default app;
