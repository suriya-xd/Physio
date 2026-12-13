import express from "express";
import type { LlmClient } from "./llm/client";
import { runTurn } from "./engine";
import { ChatRequestSchema } from "../shared/schemas";

export function createApp(llm: LlmClient): express.Express {
  const app = express();
  app.use(express.json({ limit: "100kb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.post("/api/chat", async (req, res) => {
    const parsed = ChatRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "invalid_request", details: parsed.error.issues });
      return;
    }
    try {
      res.json(await runTurn(llm, parsed.data));
    } catch (err) {
      console.error("chat failed:", (err as Error)?.name ?? "UnknownError", "status 502");
      res.status(502).json({ error: "ai_unavailable" });
    }
  });

  // Body-parser failures (malformed JSON, oversized body) are client errors.
  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const status = (err as { status?: number })?.status;
    if (typeof status === "number" && status >= 400 && status < 500) {
      res.status(400).json({ error: "invalid_request" });
      return;
    }
    console.error("unhandled error:", (err as Error)?.name ?? "UnknownError", "status 502");
    res.status(502).json({ error: "ai_unavailable" });
  });

  return app;
}
