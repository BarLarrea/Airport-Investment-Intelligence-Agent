// The routes of the chat. All the questions arrive at the same route.

import { Router } from "express";
import { answerChatMessage } from "../controllers/chatController.js";

export const chatRouter = Router();

chatRouter.post("/", answerChatMessage);
