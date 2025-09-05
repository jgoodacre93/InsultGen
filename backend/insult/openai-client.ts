import { secret } from "encore.dev/config";
import { metricsCollector, estimateOpenAICost, type APICallMetrics } from "./metrics";

const openAIKey = secret("OpenAIKey");

export interface OpenAIResponse {
  choices: Array<{
    message: {
      content: string;
    };
  }>;
  usage?: {
    total_tokens: number;
    prompt_tokens: number;
    completion_tokens: number;
  };
}

export interface RetryConfig {
  maxRetries: number;
  baseDelayMs: number;
  maxDelayMs: number;
  backoffMultiplier: number;
}

const DEFAULT_RETRY_CONFIG: RetryConfig = {
  maxRetries: 3,
  baseDelayMs: 1000,
  maxDelayMs: 30000,
  backoffMultiplier: 2,
};

class OpenAIError extends Error {
  constructor(
    message: string,
    public statusCode?: number,
    public statusText?: string
  ) {
    super(message);
    this.name = 'OpenAIError';
  }
}

async function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function calculateBackoffDelay(retryCount: number, config: RetryConfig): number {
  const delay = config.baseDelayMs * Math.pow(config.backoffMultiplier, retryCount);
  const jitter = Math.random() * 0.1 * delay; // Add 10% jitter
  return Math.min(delay + jitter, config.maxDelayMs);
}

function shouldRetry(error: OpenAIError, retryCount: number, maxRetries: number): boolean {
  if (retryCount >= maxRetries) {
    return false;
  }

  // Retry on rate limits, server errors, and network issues
  const retryableStatusCodes = [429, 500, 502, 503, 504];
  
  if (error.statusCode) {
    return retryableStatusCodes.includes(error.statusCode);
  }

  // Retry on network errors (no status code)
  return true;
}

async function makeOpenAIRequest(
  messages: Array<{ role: string; content: string }>,
  operation: string,
  model: string = "gpt-3.5-turbo",
  maxTokens: number = 150,
  temperature: number = 0.9,
  retryConfig: RetryConfig = DEFAULT_RETRY_CONFIG
): Promise<string> {
  const startTime = new Date();
  let retryCount = 0;
  let lastError: OpenAIError | null = null;

  const metrics: APICallMetrics = {
    operation,
    startTime,
    success: false,
    retryCount: 0,
  };

  while (retryCount <= retryConfig.maxRetries) {
    try {
      const response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${openAIKey()}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          messages,
          max_tokens: maxTokens,
          temperature,
        }),
      });

      if (!response.ok) {
        throw new OpenAIError(
          `OpenAI API error: ${response.statusText}`,
          response.status,
          response.statusText
        );
      }

      const data: OpenAIResponse = await response.json();
      const content = data.choices[0]?.message?.content?.trim();

      if (!content) {
        throw new OpenAIError("No content in OpenAI response");
      }

      // Record successful metrics
      const endTime = new Date();
      metrics.endTime = endTime;
      metrics.success = true;
      metrics.retryCount = retryCount;
      
      if (data.usage?.total_tokens) {
        metrics.tokensUsed = data.usage.total_tokens;
        metrics.estimatedCost = estimateOpenAICost(model, data.usage.total_tokens);
      }

      metricsCollector.recordAPICall(metrics);
      return content;

    } catch (error) {
      lastError = error instanceof OpenAIError 
        ? error 
        : new OpenAIError(`Network error: ${error instanceof Error ? error.message : 'Unknown error'}`);

      if (!shouldRetry(lastError, retryCount, retryConfig.maxRetries)) {
        break;
      }

      if (retryCount < retryConfig.maxRetries) {
        const delayMs = calculateBackoffDelay(retryCount, retryConfig);
        console.warn(`OpenAI API call failed for ${operation}, retrying in ${delayMs}ms (attempt ${retryCount + 1}/${retryConfig.maxRetries + 1})`);
        await sleep(delayMs);
      }

      retryCount++;
    }
  }

  // Record failed metrics
  const endTime = new Date();
  metrics.endTime = endTime;
  metrics.success = false;
  metrics.retryCount = retryCount;
  metrics.error = lastError?.message || "Unknown error";

  metricsCollector.recordAPICall(metrics);
  throw lastError || new OpenAIError("Failed after all retries");
}

export async function generateBattleInsult(): Promise<string> {
  try {
    return await makeOpenAIRequest(
      [
        {
          role: "system",
          content: "You are participating in a friendly insult battle. Create a witty, clever insult that's humorous but not genuinely hurtful. You can use yo mama jokes, clever wordplay, or creative roasts. Keep it playful and entertaining. Return only the insult text, nothing else."
        },
        {
          role: "user",
          content: "Generate a witty insult for an insult battle"
        }
      ],
      "generate_battle_insult",
      "gpt-3.5-turbo",
      100,
      0.9
    );
  } catch (error) {
    console.error("Failed to generate battle insult:", error);
    throw error;
  }
}

export async function determineInsultWinner(userInsult: string, aiInsult: string): Promise<"user" | "ai" | "tie"> {
  try {
    const result = await makeOpenAIRequest(
      [
        {
          role: "system",
          content: "You are a judge in a friendly insult battle. Compare two insults and determine which one is funnier, more creative, and more clever. Consider wit, originality, wordplay, and humor. Respond with only 'user', 'ai', or 'tie'."
        },
        {
          role: "user",
          content: `Judge these two insults:\n\nUser: "${userInsult}"\nAI: "${aiInsult}"\n\nWhich is better?`
        }
      ],
      "determine_winner",
      "gpt-3.5-turbo",
      10,
      0.3
    );

    const normalizedResult = result.toLowerCase();
    if (normalizedResult === "user" || normalizedResult === "ai" || normalizedResult === "tie") {
      return normalizedResult as "user" | "ai" | "tie";
    }
    
    return "tie"; // Default to tie if response is unexpected
  } catch (error) {
    console.error("Failed to determine winner:", error);
    return "tie"; // Default to tie on error
  }
}

export async function generateCustomInsult(
  target?: string, 
  tone?: string, 
  topic?: string
): Promise<string> {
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

  try {
    return await makeOpenAIRequest(
      [
        {
          role: "system",
          content: "You are a witty insult generator. Create clever, creative insults that are humorous but not genuinely hurtful or offensive. Keep them clever and playful rather than mean-spirited. Return only the insult text, nothing else."
        },
        {
          role: "user",
          content: prompt
        }
      ],
      "generate_custom_insult",
      "gpt-3.5-turbo",
      150,
      0.9
    );
  } catch (error) {
    console.error("Failed to generate custom insult:", error);
    throw error;
  }
}
