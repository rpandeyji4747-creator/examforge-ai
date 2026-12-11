require("dotenv").config();
const http = require("http");

const PORT = process.env.PORT || 3000;
const API_KEY = (process.env.GEMINI_API_KEY || process.env.API_KEY || "").trim();
const MODELS = [
  (process.env.GEMINI_MODEL || "gemini-3.8-flash").trim(),
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite"
];

async function callGemini(prompt) {
  const baseUrl = "https://" + "generativelanguage" + ".googleapis.com";
  let lastError = null;

  for (const model of MODELS) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const url = `${baseUrl}/v1beta/models/${model}:generateContent?key=${API_KEY}`;
        const response = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              responseMimeType: "application/json",
              temperature: 0.7,
              thinkingConfig: { thinkingBudget: 0 }
            }
          })
        });

        const data = await response.json();
        if (response.ok) return { ok: true, data };

        lastError = { status: response.status, message: data.error?.message || "API Error" };
        if (response.status === 503 || response.status === 429) {
          await new Promise(r => setTimeout(r, 1500));
          continue;
        }
        break;
      } catch (err) {
        lastError = { status: 500, message: err.message };
      }
    }
  }
  return { ok: false, error: lastError };
}

const server = http.createServer(async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    return res.end();
  }

  if (req.method === "POST" && req.url === "/generate-test") {
    let body = "";
    req.on("data", chunk => (body += chunk));
    req.on("end", async () => {
      try {
        const { prompt } = JSON.parse(body || "{}");
        console.log("Generating test...");
        const start = Date.now();
        const result = await callGemini(prompt);

        if (!result.ok) {
          console.log("Failed:", result.error);
          res.writeHead(result.error.status || 500, { "Content-Type": "application/json" });
          return res.end(JSON.stringify({ error: result.error.message }));
        }

        console.log(`Done in ${((Date.now() - start) / 1000).toFixed(1)}s!`);
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify(result.data));
      } catch (err) {
        res.writeHead(500, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }

  res.writeHead(200, { "Content-Type": "text/plain" });
  res.end("ExamForge AI Fast Server is running!");
});

server.listen(PORT, () => {
  console.log(`Fast AI Server running on http://localhost:${PORT}`);
});
