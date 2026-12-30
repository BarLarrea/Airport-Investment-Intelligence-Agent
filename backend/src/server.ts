import express from "express";
import { appConfig } from "./config/appConfig.js";
import { materializeMetrics } from "./analytics/materialization/materializeMetrics.js";
import { connectToDatabase, writeToDatabase } from "./database/connection.js";
import { chatRouter } from "./api/chatRouter.js";

const app = express();
const { port } = appConfig;

app.use(express.json());

app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
});

app.use("/api/chat", chatRouter);

// Calculates and saves the metrics on every start, so the scores always match the current
// settings, formulas and data. The database is open for writing only during this step.
await writeToDatabase(materializeMetrics);

// The questions need the database, so the server starts only after it is open.
await connectToDatabase();

app.listen(port, () => {
    console.log(`Backend listening on http://localhost:${port}`);
});
