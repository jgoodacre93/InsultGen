import { api } from "encore.dev/api";
import { secret } from "encore.dev/config";
import type { InsultTone, Insult } from "./types";
import { insultDB } from "./db";

const openAIKey = secret("OpenAIKey");

interface GenerateInsultRequest {
  target?: string;
  tone: InsultTone;
  topic?: string;
}

interface GenerateInsultResponse {
  insult: Insult;
}

// Generates a custom insult using AI based on user input and saves it to the database.
export const generate = api<GenerateInsultRequest, GenerateInsultResponse>(
  { expose: true, method: "POST", path: "/insults/generate" },
  async (req) => {
    const prompt = buildPrompt(req.target, req.tone, req.topic);
    
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${openAIKey()}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-3.5-turbo",
        messages: [
          {
            role: "system",
            content: "You are a witty insult generator. Create clever, creative insults that are humorous but not genuinely hurtful or offensive. Keep them clever and playful rather than mean-spirited. Return only the insult text, nothing else."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        max_tokens: 150,
        temperature: 0.9,
      }),
    });

    if (!response.ok) {
      throw new Error(`OpenAI API error: ${response.statusText}`);
    }

    const data = await response.json();
    const generatedContent = data.choices[0]?.message?.content?.trim();

    if (!generatedContent) {
      throw new Error("Failed to generate insult");
    }

    // Save the generated insult to the database
    const row = await insultDB.queryRow<{
      id: number;
      content: string;
      tone: InsultTone;
      category: string | null;
      is_user_generated: boolean;
      created_at: Date;
    }>`
      INSERT INTO insults (content, tone, category, is_user_generated)
      VALUES (${generatedContent}, ${req.tone}, ${req.topic || "generated"}, true)
      RETURNING *
    `;

    if (!row) {
      throw new Error("Failed to save generated insult");
    }

    return {
      insult: {
        id: row.id,
        content: row.content,
        tone: row.tone,
        category: row.category || undefined,
        isUserGenerated: row.is_user_generated,
        createdAt: row.created_at,
      },
    };
  }
);

function buildPrompt(target?: string, tone?: InsultTone, topic?: string): string {
  let prompt = "Generate a ";
  
  if (tone) {
    switch (tone) {
      case "sarcastic":
        prompt += "sarcastic and dry ";
        break;
      case "witty":
        prompt += "clever and witty ";
        break;
      case "brutal":
        prompt += "harsh but creative ";
        break;
    }
  }
  
  prompt += "insult";
  
  if (target) {
    prompt += ` directed at someone who ${target}`;
  }
  
  if (topic) {
    prompt += ` related to ${topic}`;
  }
  
  prompt += ". Make it humorous and creative, but not genuinely hurtful.";
  
  return prompt;
}
