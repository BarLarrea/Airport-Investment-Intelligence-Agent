import express from "express";
import { appConfig } from "./config/appConfig.js";
import { chatRouter } from "./routes/chatRouter.js";

const app = express();
const { port } = appConfig;

app.use(express.json());

app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
});

app.use("/api/chat", chatRouter);

app.listen(port, () => {
    console.log(`Backend listening on http://localhost:${port}`);
});
