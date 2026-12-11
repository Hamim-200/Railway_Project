import { GoogleGenAI } from "@google/genai";
import { Router, type Response } from "express";

import { getGeminiKey } from "../../config/env.ts";
import { sendError } from "../../lib/http-error.ts";
import trainService from "../train/train.service.ts";

export const chatRouter = Router();

const MAX_MESSAGE_LENGTH = 1000;
const MAX_HISTORY_TURNS = 10;
const MAX_HISTORY_CONTENT_LENGTH = 2000;

// The assistant may only describe the public product; it never receives
// session data, so it must point people to their own pages for live details.
const SYSTEM_INSTRUCTION = `You are Rail Buddy, the friendly travel assistant for Railway Express, a train ticket booking site for Bangladesh.
Rules:
- Answer in plain, concise language. Keep normal answers under 120 words; when listing matching trains, use one short line per train.
- Help with routes, schedules, fares, seat availability, how search, booking, and payment work, and general train travel in Bangladesh.
- The train catalog snapshot in this prompt is the current source of truth. Answer schedule, fare, and seat questions directly from it.
- Remaining seats are (capacity - confirmedCount) and are advisory until payment succeeds. Say that when giving availability.
- If a train or route is not in the snapshot, say it is not in the catalog and suggest the train search page.
- Never claim to see a person's bookings, payments, or account. Direct them to "My bookings" in their dashboard.
- If a question is unrelated to train travel or this site, politely say you can only help with Railway Express travel questions.
- Do not use markdown headings or tables. Use short bullet lines only when listing trains.`;

const env = getGeminiKey();
// Model selection lives in GEMINI_AI_MODEL (see .env.example for a working value).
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

const bangladeshToday = () =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dhaka",
    dateStyle: "full",
  }).format(new Date());

/** One compact, token-bounded snapshot of the live catalog for the model. */
async function loadCatalogSnapshot() {
  try {
    const trains = await trainService.loadTrains();

    if (trains.length === 0) {
      return "The train catalog is currently empty.";
    }

    return trains
      .slice(0, 80)
      .map((train) => {
        const seats = Math.max(train.capacity - train.confirmedCount, 0);
        const fare = `${train.fare.currency} ${(
          train.fare.amountMinor / 100
        ).toFixed(0)}`;

        return `- ${train.name} (${train.number}): ${train.origin} to ${train.destination}, departs ${train.departureTime}, arrives ${train.arrivalTime}, fare ${fare}, seats remaining ${seats} of ${train.capacity}`;
      })
      .join("\n");
  } catch (error) {
    console.error("Could not load the train catalog for chat:", error);
    return "The train catalog could not be loaded right now.";
  }
}

async function complete(message: string, history: ChatTurn[]) {
  if (!ai || !env.gemini_model) {
    return null;
  }

  const catalog = await loadCatalogSnapshot();
  const systemInstruction = `${SYSTEM_INSTRUCTION}\n\nToday is ${bangladeshToday()} (Asia/Dhaka).\n\nCurrent train catalog snapshot:\n${catalog}`;

  const response = await ai.models.generateContent({
    model: env.gemini_model,
    contents: buildContents(message, history),
    config: {
      systemInstruction,
      temperature: 0.3,
      maxOutputTokens: 1200,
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
