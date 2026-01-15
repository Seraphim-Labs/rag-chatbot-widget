import { getStore } from "@netlify/blobs";
import type { Context } from "@netlify/functions";

interface BotConfig {
  systemPrompt: string;
  welcomeMessage: string;
  name: string;
  primaryColor: string;
  maxTokens: number;
}

const DEFAULT_CONFIG: BotConfig = {
  systemPrompt: "You are a helpful assistant. Answer questions based on the provided context. If you don't know the answer, say so honestly.",
  welcomeMessage: "Hello! How can I help you today?",
  name: "Assistant",
  primaryColor: "#6366f1",
  maxTokens: 1024,
};

// Verify admin API key
function verifyAuth(req: Request): boolean {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return false;
  const token = authHeader.slice(7);
  return token === process.env.ADMIN_API_KEY;
}

export default async function handler(req: Request, context: Context) {
  // Handle CORS
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204 });
  }

  const botId = req.headers.get("X-Bot-Id") || "default";
  const store = getStore("bot-configs");

  // GET - Get current config (public, for widget)
  if (req.method === "GET") {
    try {
      const config = await store.get(botId, { type: "json" });
      // Return safe config (no sensitive data)
      const safeConfig = config as BotConfig || DEFAULT_CONFIG;
      return new Response(
        JSON.stringify({
          welcomeMessage: safeConfig.welcomeMessage,
          name: safeConfig.name,
          primaryColor: safeConfig.primaryColor,
        }),
        { headers: { "Content-Type": "application/json" } }
      );
    } catch {
      return new Response(
        JSON.stringify({
          welcomeMessage: DEFAULT_CONFIG.welcomeMessage,
          name: DEFAULT_CONFIG.name,
          primaryColor: DEFAULT_CONFIG.primaryColor,
        }),
        { headers: { "Content-Type": "application/json" } }
      );
    }
  }

  // All other methods require auth
  if (!verifyAuth(req)) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  // GET full config for admin (with system prompt)
  if (req.method === "GET") {
    try {
      const config = await store.get(botId, { type: "json" });
      return new Response(
        JSON.stringify(config || DEFAULT_CONFIG),
        { headers: { "Content-Type": "application/json" } }
      );
    } catch {
      return new Response(
        JSON.stringify(DEFAULT_CONFIG),
        { headers: { "Content-Type": "application/json" } }
      );
    }
  }

  // PUT - Update config
  if (req.method === "PUT") {
    try {
      const body = await req.json();

      // Merge with defaults
      const config: BotConfig = {
        systemPrompt: body.systemPrompt || DEFAULT_CONFIG.systemPrompt,
        welcomeMessage: body.welcomeMessage || DEFAULT_CONFIG.welcomeMessage,
        name: body.name || DEFAULT_CONFIG.name,
        primaryColor: body.primaryColor || DEFAULT_CONFIG.primaryColor,
        maxTokens: body.maxTokens || DEFAULT_CONFIG.maxTokens,
      };

      await store.setJSON(botId, config);

      return new Response(
        JSON.stringify({ success: true, config }),
        { headers: { "Content-Type": "application/json" } }
      );
    } catch (error) {
      return new Response(
        JSON.stringify({ error: "Failed to update config" }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }
  }

  // POST - Generate system prompt from natural language description
  if (req.method === "POST") {
    try {
      const body = await req.json();
      const { description } = body;

      if (!description) {
        return new Response(
          JSON.stringify({ error: "Description is required" }),
          { status: 400, headers: { "Content-Type": "application/json" } }
        );
      }

      // Build a system prompt based on natural language description
      const systemPrompt = `You are a helpful assistant with the following characteristics and instructions:

${description}

Additional guidelines:
- Always be helpful, accurate, and honest
- If you're given context from a knowledge base, use it to answer questions
- If you don't know something or the context doesn't contain relevant information, say so
- Stay in character based on the description above`;

      return new Response(
        JSON.stringify({ systemPrompt }),
        { headers: { "Content-Type": "application/json" } }
      );
    } catch (error) {
      return new Response(
        JSON.stringify({ error: "Failed to generate prompt" }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }
  }

  return new Response(JSON.stringify({ error: "Method not allowed" }), {
    status: 405,
    headers: { "Content-Type": "application/json" },
  });
}
