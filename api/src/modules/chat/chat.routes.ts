import { GoogleGenAI } from "@google/genai";
import { Router, type Response } from "express";

import { getGeminiKey } from "../../config/env.ts";
import { sendError } from "../../lib/http-error.ts";

export const chatRouter = Router();

const MAX_MESSAGE_LENGTH = 1000;
const MAX_HISTORY_TURNS = 10;
const MAX_HISTORY_CONTENT_LENGTH = 2000;

// The assistant may only describe the public product; it never receives
// session data, so it must point people to their own pages for live details.
const SYSTEM_INSTRUCTION = `You are Rail Buddy, the friendly travel assistant for Railway Express, a train ticket booking site for Bangladesh.
Rules:
- Answer in plain, concise language (at most 120 words) and use short paragraphs or bullet points.
- Help with routes, station names, how search, booking, and payment work, and general train travel in Bangladesh.
- Never invent live fares, departure times, or seat counts. Tell the user to use the train search page for current numbers.
- Never claim to see a person's bookings, payments, or account. Direct them to "My bookings" in their dashboard.
- If a question is unrelated to train travel or this site, politely say you can only help with Railway Express travel questions.`;

const env = getGeminiKey();
const ai = env.gemini_api_key
  ? new GoogleGenAI({ apiKey: env.gemini_api_key })
  : null;

type ChatTurn = { role: "user" | "assistant"; content: string };

function parseHistory(value: unknown): ChatTurn[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .slice(-MAX_HISTORY_TURNS)
    .flatMap((entry): ChatTurn[] => {
      if (typeof entry !== "object" || entry === null) {
        return [];
      }

      const { role, content } = entry as Record<string, unknown>;
      if (
        (role !== "user" && role !== "assistant") ||
        typeof content !== "string" ||
        content.trim().length === 0
      ) {
        return [];
      }

      return [
        {
          role,
          content: content.trim().slice(0, MAX_HISTORY_CONTENT_LENGTH),
        },
      ];
    });
}

function buildContents(message: string, history: ChatTurn[]) {
  return [
    ...history.map((turn) => ({
      role: turn.role === "user" ? ("user" as const) : ("model" as const),
      parts: [{ text: turn.content }],
    })),
    { role: "user" as const, parts: [{ text: message }] },
  ];
}

async function complete(message: string, history: ChatTurn[]) {
  if (!ai || !env.gemini_model) {
    return null;
  }

  const response = await ai.models.generateContent({
    model: env.gemini_model,
    contents: buildContents(message, history),
    config: {
      systemInstruction: SYSTEM_INSTRUCTION,
      temperature: 0.4,
      maxOutputTokens: 512,
    },
  });

  const reply = response.text?.trim();
  return reply && reply.length > 0 ? reply : null;
}

/** Maps provider failures onto the API error envelope. */
function sendChatError(res: Response, error: unknown) {
  const message = error instanceof Error ? error.message : "";
  const providerStatus =
    typeof error === "object" && error !== null
      ? (error as { status?: unknown }).status
      : undefined;

  if (
    providerStatus === 429 ||
    /RESOURCE_EXHAUSTED|quota|rate limit/i.test(message)
  ) {
    sendError(
      res,
      429,
      "CHAT_LIMIT_REACHED",
      "Rail Buddy has reached its question limit for now. Please try again later."
    );
    return;
  }

  sendError(
    res,
    502,
    "CHAT_UNAVAILABLE",
    "The assistant is unavailable right now. Please try again."
  );
}

chatRouter.get("/general", async (_req, res) => {
  try {
    const reply = await complete(
      "Explain in one line what time one should sleep.",
      []
    );
    if (!reply) {
      sendError(
        res,
        503,
        "CHAT_UNAVAILABLE",
        "The assistant is not configured right now."
      );
      return;
    }

    res.send({ message: reply });
  } catch (error) {
    console.error("Chat completion failed:", error);
    sendChatError(res, error);
  }
});

chatRouter.post("/", async (req, res) => {
  const body = req.body;
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    sendError(res, 400, "VALIDATION_ERROR", "Request body must be a JSON object.");
    return;
  }

  const { message: rawMessage, history: rawHistory } = body as Record<
    string,
    unknown
  >;
  if (typeof rawMessage !== "string" || rawMessage.trim().length === 0) {
    sendError(res, 400, "VALIDATION_ERROR", "A question is required.");
    return;
  }

  const message = rawMessage.trim();
  if (message.length > MAX_MESSAGE_LENGTH) {
    sendError(
      res,
      400,
      "VALIDATION_ERROR",
      `Questions must be ${MAX_MESSAGE_LENGTH} characters or fewer.`
    );
    return;
  }

  try {
    const reply = await complete(message, parseHistory(rawHistory));
    if (!reply) {
      sendError(
        res,
        503,
        "CHAT_UNAVAILABLE",
        "The assistant is not configured right now."
      );
      return;
    }

    res.json({ data: { reply } });
  } catch (error) {
    console.error("Chat completion failed:", error);
    sendChatError(res, error);
  }
});
