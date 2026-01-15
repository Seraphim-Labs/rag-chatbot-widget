import { getStore } from "@netlify/blobs";
import type { Context } from "@netlify/functions";

interface Message {
  role: "user" | "assistant" | "system";
  content: string;
}

interface ChatRequest {
  message: string;
  history?: Message[];
  botId?: string;
}

interface Document {
  id: string;
  name: string;
  content: string;
  chunks: string[];
  createdAt: string;
}

interface BotConfig {
  systemPrompt: string;
  welcomeMessage: string;
  name: string;
  primaryColor: string;
  maxTokens: number;
}

// Simple keyword-based retrieval (works without embeddings API)
function findRelevantChunks(query: string, documents: Document[], topK = 5): string[] {
  const queryWords = query.toLowerCase().split(/\s+/).filter(w => w.length > 2);
  const scoredChunks: { chunk: string; score: number }[] = [];

  for (const doc of documents) {
    for (const chunk of doc.chunks) {
      const chunkLower = chunk.toLowerCase();
      let score = 0;

      // Score based on keyword matches
      for (const word of queryWords) {
        if (chunkLower.includes(word)) {
          score += 1;
          // Bonus for exact word match
          if (new RegExp(`\\b${word}\\b`).test(chunkLower)) {
            score += 0.5;
          }
        }
      }

      // Bonus for query phrase match
      if (chunkLower.includes(query.toLowerCase())) {
        score += 3;
      }

      if (score > 0) {
        scoredChunks.push({ chunk, score });
      }
    }
  }

  // Sort by score and return top K
  return scoredChunks
    .sort((a, b) => b.score - a.score)
    .slice(0, topK)
    .map(s => s.chunk);
}

export default async function handler(req: Request, context: Context) {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204 });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json" },
    });
  }

  try {
    const body: ChatRequest = await req.json();
    const { message, history = [], botId = "default" } = body;

    if (!message?.trim()) {
      return new Response(JSON.stringify({ error: "Message is required" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    // Get bot config
    const configStore = getStore("bot-configs");
    let config: BotConfig;
    try {
      const configData = await configStore.get(botId, { type: "json" });
      config = configData as BotConfig;
    } catch {
      config = {
        systemPrompt: "You are a helpful assistant. Answer questions based on the provided context. If you don't know the answer, say so honestly.",
        welcomeMessage: "Hello! How can I help you today?",
        name: "Assistant",
        primaryColor: "#6366f1",
        maxTokens: 1024,
      };
    }

    // Get documents for RAG
    const docsStore = getStore("documents");
    let documents: Document[] = [];
    try {
      const docsList = await docsStore.list({ prefix: `${botId}/` });
      for (const item of docsList.blobs) {
        const doc = await docsStore.get(item.key, { type: "json" });
        if (doc) documents.push(doc as Document);
      }
    } catch (e) {
      console.log("No documents found:", e);
    }

    // Find relevant context via RAG
    const relevantChunks = findRelevantChunks(message, documents);

    // Build context section
    let contextSection = "";
    if (relevantChunks.length > 0) {
      contextSection = `\n\n<context>\nHere is relevant information from the knowledge base:\n\n${relevantChunks.join("\n\n---\n\n")}\n</context>\n\nUse this context to answer the user's question. If the context doesn't contain relevant information, you can say you don't have that specific information.`;
    }

    // Build system prompt
    const systemPrompt = config.systemPrompt + contextSection;

    // Build messages array for OpenRouter (OpenAI-compatible format)
    const messages: Message[] = [
      { role: "system", content: systemPrompt },
      ...history.map((m) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
      })),
      { role: "user", content: message },
    ];

    // Call OpenRouter API
    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${process.env.OPENROUTER_API_KEY}`,
        "HTTP-Referer": process.env.URL || "https://localhost",
        "X-Title": "RAG Chatbot Widget",
      },
      body: JSON.stringify({
        model: process.env.OPENROUTER_MODEL || "google/gemini-3-flash-preview",
        max_tokens: config.maxTokens,
        messages,
      }),
    });

    if (!response.ok) {
      const errorData = await response.text();
      console.error("OpenRouter error:", errorData);
      throw new Error(`OpenRouter API error: ${response.status}`);
    }

    const data = await response.json();
    const assistantMessage = data.choices?.[0]?.message?.content || "";

    return new Response(
      JSON.stringify({
        message: assistantMessage,
        hasContext: relevantChunks.length > 0,
        contextCount: relevantChunks.length,
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Chat error:", error);
    return new Response(
      JSON.stringify({
        error: "Failed to process chat",
        details: error instanceof Error ? error.message : "Unknown error"
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      }
    );
  }
}
