import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  app.post("/api/chat", async (req, res) => {
    try {
      const { message, history } = req.body;
      
      const ai = new GoogleGenAI({
        apiKey: process.env.GEMINI_API_KEY,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });

      const chat = ai.chats.create({
        model: "gemini-3.5-flash",
        config: {
          systemInstruction: "You are Sarah, an AI Education Mentor at AVATARYA. Answer questions about AI, tech tools, skills, productivity, or career growth in a friendly, professional, clear, and motivating way. Keep responses concise.",
        },
      });

      // We re-create the history if needed, but since `ai.chats.create` with `history` 
      // isn't explicitly documented with history in the skill, we can just send the chat context.
      // Actually, passing `history` to `ai.chats.create` is standard for `@google/genai`.
      // The snippet says: `chat = ai.chats.create({ model: 'gemini-3.5-flash' })`
      // For a simple chat, we can just use `generateContent` with the history manually if we want, or rely on `history` config.
      // Wait, let's look at the skill: it says `ai.chats.create({ ... })` then `chat.sendMessage({ message: ... })`.
      // I'll format the history manually or send a one-off request with the whole history as `contents`.
      
      const contents = [];
      if (history && Array.isArray(history)) {
        history.forEach((msg) => {
          contents.push({
            role: msg.role === "assistant" ? "model" : "user",
            parts: [{ text: msg.content }]
          });
        });
      }
      contents.push({ role: "user", parts: [{ text: message }] });

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: contents,
        config: {
          systemInstruction: "You are Sarah, an AI Education Mentor at AVATARYA. Answer questions about AI, tech tools, skills, productivity, or career growth in a friendly, professional, clear, and motivating way. Keep responses concise.",
        }
      });

      res.json({ text: response.text });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Failed to generate response." });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
