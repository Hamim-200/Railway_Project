import { GoogleGenAI } from "@google/genai";
import { Router } from "express";
import { getGeminiKey } from "../../config/env.ts";


export const chatRouter = Router()
const env = getGeminiKey();
const ai = new GoogleGenAI({ apiKey: env.gemini_api_key })

chatRouter.get('/general', async (req, res) => {

    const interaction = await ai.interactions.create({
        model: env.gemini_model,
        input: 'explain in one line what time one should sleep',
    });
    console.log(interaction.output_text);

    res.send({
        message: interaction.output_text
    })
})