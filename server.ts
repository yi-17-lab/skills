import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

// Load environment variables
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

// Middleware
app.use(express.json());

// Lazy-initialize Gemini SDK
let aiClient: any = null;
function getGemini() {
  if (!aiClient) {
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      console.warn("GEMINI_API_KEY is not defined. Server AI features will be disabled.");
      return null;
    }
    aiClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return aiClient;
}

// REST API Endpoints defined BEFORE Vite middleware
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", time: new Date().toISOString() });
});

// AI Endpoint 1: Generate specialized Skills using Gemini
app.post("/api/skills/generate", async (req, res) => {
  try {
    const { topic } = req.body;
    if (!topic || typeof topic !== "string") {
      return res.status(400).json({ error: "Missing or invalid prompt topic for generating a skill." });
    }

    const ai = getGemini();
    if (!ai) {
      return res.status(503).json({
        error: "AI service is currently unavailable. Please verify that GEMINI_API_KEY is set in Settings > Secrets."
      });
    }

    const prompt = `You are a developer and prompts trading platform specialist.
Generate a high-quality skill artifact based on the given topic: "${topic}".
You must return a JSON response with:
1. title: A catchy, professional title for the skill (Chinese, e.g. "Python 自动化网页抓取脚本", "Midjourney 高清科幻风格提示词")
2. description: An elegant explanation of what this skill does, its features and advantages (Chinese, 50-150 words).
3. content: The actual highly functional code snippet, prompt pattern, or scripts. Ensure it is detailed, fully functional (not mock), and high value (e.g. valid Python/JS/VBA code or complex system prompts).
4. price: An integer cost of downloading this skill, must be between 1 and 10 (reasonable based on value).
5. tags: An array of 2 to 3 string badges (e.g. ["Python", "爬虫", "办公自动化"]).

Format the output strictly according to the request schema.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          required: ["title", "description", "content", "price", "tags"],
          properties: {
            title: { type: Type.STRING, description: "Chinese skill title" },
            description: { type: Type.STRING, description: "Chinese skill explanation" },
            content: { type: Type.STRING, description: "Highly functional code script, shell script, hook or prompt" },
            price: { type: Type.INTEGER, description: "Point cost, 1 to 10 points" },
            tags: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "List of 2-3 tags"
            }
          }
        }
      }
    });

    const outputText = response.text?.trim() || "{}";
    const skillData = JSON.parse(outputText);
    return res.json(skillData);

  } catch (error: any) {
    console.error("Error generating skill via Gemini:", error);
    return res.status(500).json({ error: error.message || "Failed to generate skill artifact." });
  }
});

// AI Endpoint 2: Generate automatic developer/creator replies to user comments
app.post("/api/reviews/ai-reply", async (req, res) => {
  try {
    const { comment, rating, skillTitle } = req.body;
    if (!comment || typeof comment !== "string" || rating === undefined) {
      return res.status(400).json({ error: "Missing review information to respond to." });
    }

    const ai = getGemini();
    if (!ai) {
      return res.status(503).json({
        error: "AI service is currently unavailable."
      });
    }

    const prompt = `You are the creator of the skill item "${skillTitle || '精品代码脚本'}".
A user has left a ${rating}-star review on your skill.
User comment: "${comment}"
Generate a professional, polite, and constructive responder reply (in Chinese).
- If the review rating is high (4 or 5 stars), thank them cordially and mention that you will continue updating more quality projects.
- If the review rating is low (1 to 3 stars), reply humbly, apologize for any inconvenience, and suggest some optimization or debugging steps they can take or invite further feedback.
Keep the reply concise, natural, friendly, and technical (around 40-100 characters).`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
    });

    const replyText = response.text?.trim() || "感谢大大的反馈！我们会持续优化这个高能工具。";
    return res.json({ reply: replyText });

  } catch (error: any) {
    console.error("Error replying to review via Gemini:", error);
    return res.status(500).json({ error: error.message || "Failed to generate AI response." });
  }
});

// Vite Dev Server / Production Serving Logic
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
    console.log("Vite development middleware registered.");
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
    console.log("Production static server route registered.");
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Skills Hub Server is active at http://0.0.0.0:${PORT}`);
  });
}

startServer();
