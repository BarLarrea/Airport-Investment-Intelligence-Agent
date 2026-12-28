import express from "express";
import { chatRouter } from "./routes/chatRouter.js";

const app = express();
const port = 3000;

app.use(express.json());

app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
});

app.use("/api/chat", chatRouter);

app.listen(port, () => {
    console.log(`Backend listening on http://localhost:${port}`);
});
