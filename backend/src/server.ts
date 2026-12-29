import express from "express";
import { appConfig } from "./config/appConfig.js";
import { connectToDatabase } from "./database/connection.js";
import { chatRouter } from "./routes/chatRouter.js";

const app = express();
const { port } = appConfig;

app.use(express.json());

app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
});

app.use("/api/chat", chatRouter);

// The questions need the database, so the server starts only after it is open.
await connectToDatabase();

app.listen(port, () => {
    console.log(`Backend listening on http://localhost:${port}`);
});
