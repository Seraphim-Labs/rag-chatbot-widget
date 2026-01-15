import { getStore } from "@netlify/blobs";
import type { Context } from "@netlify/functions";

interface Document {
  id: string;
  name: string;
  content: string;
  chunks: string[];
  createdAt: string;
}

// Chunk text into smaller pieces for better retrieval
function chunkText(text: string, chunkSize = 500, overlap = 100): string[] {
  const chunks: string[] = [];
  const sentences = text.split(/(?<=[.!?])\s+/);

  let currentChunk = "";

  for (const sentence of sentences) {
    if (currentChunk.length + sentence.length > chunkSize && currentChunk.length > 0) {
      chunks.push(currentChunk.trim());
      // Keep overlap from end of previous chunk
      const words = currentChunk.split(/\s+/);
      const overlapWords = words.slice(-Math.floor(overlap / 5));
      currentChunk = overlapWords.join(" ") + " " + sentence;
    } else {
      currentChunk += (currentChunk ? " " : "") + sentence;
    }
  }

  if (currentChunk.trim()) {
    chunks.push(currentChunk.trim());
  }

  // If no sentence breaks, chunk by character count
  if (chunks.length === 0 && text.length > 0) {
    for (let i = 0; i < text.length; i += chunkSize - overlap) {
      chunks.push(text.slice(i, i + chunkSize).trim());
    }
  }

  return chunks.filter(c => c.length > 20); // Filter out tiny chunks
}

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

  const url = new URL(req.url);
  const botId = req.headers.get("X-Bot-Id") || "default";
  const store = getStore("documents");

  // GET - List all documents
  if (req.method === "GET") {
    try {
      const docsList = await store.list({ prefix: `${botId}/` });
      const documents: Document[] = [];

      for (const item of docsList.blobs) {
        const doc = await store.get(item.key, { type: "json" });
        if (doc) {
          const d = doc as Document;
          // Return metadata only (no content/chunks for list)
          documents.push({
            id: d.id,
            name: d.name,
            content: "", // Don't send full content in list
            chunks: [],
            createdAt: d.createdAt,
          });
        }
      }

      return new Response(JSON.stringify({ documents }), {
        headers: { "Content-Type": "application/json" },
      });
    } catch (error) {
      return new Response(JSON.stringify({ documents: [] }), {
        headers: { "Content-Type": "application/json" },
      });
    }
  }

  // All other methods require auth
  if (!verifyAuth(req)) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  // POST - Create new document
  if (req.method === "POST") {
    try {
      const body = await req.json();
      const { name, content } = body;

      if (!name || !content) {
        return new Response(
          JSON.stringify({ error: "Name and content are required" }),
          { status: 400, headers: { "Content-Type": "application/json" } }
        );
      }

      const id = crypto.randomUUID();
      const chunks = chunkText(content);

      const document: Document = {
        id,
        name,
        content,
        chunks,
        createdAt: new Date().toISOString(),
      };

      await store.setJSON(`${botId}/${id}`, document);

      return new Response(
        JSON.stringify({
          success: true,
          document: { id, name, chunksCount: chunks.length, createdAt: document.createdAt }
        }),
        { status: 201, headers: { "Content-Type": "application/json" } }
      );
    } catch (error) {
      return new Response(
        JSON.stringify({ error: "Failed to create document" }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }
  }

  // DELETE - Remove document
  if (req.method === "DELETE") {
    try {
      const body = await req.json();
      const { id } = body;

      if (!id) {
        return new Response(
          JSON.stringify({ error: "Document ID is required" }),
          { status: 400, headers: { "Content-Type": "application/json" } }
        );
      }

      await store.delete(`${botId}/${id}`);

      return new Response(
        JSON.stringify({ success: true }),
        { headers: { "Content-Type": "application/json" } }
      );
    } catch (error) {
      return new Response(
        JSON.stringify({ error: "Failed to delete document" }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }
  }

  return new Response(JSON.stringify({ error: "Method not allowed" }), {
    status: 405,
    headers: { "Content-Type": "application/json" },
  });
}
