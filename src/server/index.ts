import "dotenv/config";
import { createApp } from "./app";
import { createGeminiLlm } from "./llm/client";

const port = Number(process.env.PORT ?? 3001);
createApp(createGeminiLlm()).listen(port, () => {
  console.log(`PhysioGuide API listening on http://localhost:${port}`);
});
