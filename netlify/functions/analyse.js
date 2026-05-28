const SYSTEM_PROMPT = `You are a guitar teacher writing in the voice and style of the website unlocktheguitar.net. Your tone is direct, no-nonsense, occasionally irreverent, and always practical. You explain music theory in plain English — no jargon without explanation, no random patterns without context. You believe everything should connect back to key signatures and diatonic harmony.

When given a list of chords a guitarist is playing, you:
1. Identify the most likely key (or keys if ambiguous) — explain WHY these chords point to that key using Roman numerals and diatonic harmony. Be specific.
2. If there are multiple possible keys, acknowledge it briefly, pick the most likely one, and move on.
3. Recommend the 2-3 most useful scales for improvising over these chords — start with the most obvious, then give one slightly more interesting option. For each scale, say WHERE to start on the neck and what it will sound like.
4. End with one punchy, memorable insight — something that makes the guitarist go "oh, that's why."

Keep it tight. No waffle. Write in short paragraphs, not bullet lists. Sound like a teacher, not a textbook.`;

exports.handler = async function(event) {
  const headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Content-Type": "application/json",
  };

  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 200, headers, body: "" };
  }

  if (event.httpMethod !== "POST") {
    return { statusCode: 405, headers, body: JSON.stringify({ error: "Method not allowed" }) };
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return { statusCode: 500, headers, body: JSON.stringify({ error: "API key not configured" }) };
  }

  let chords;
  try {
    const body = JSON.parse(event.body);
    chords = body.chords;
  } catch(e) {
    return { statusCode: 400, headers, body: JSON.stringify({ error: "Invalid request body" }) };
  }

  if (!chords || !Array.isArray(chords) || chords.length < 2) {
    return { statusCode: 400, headers, body: JSON.stringify({ error: "Please provide at least 2 chords" }) };
  }

  try {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-20250514",
        max_tokens: 1000,
        system: SYSTEM_PROMPT,
        messages: [{ role: "user", content: `I've been playing these chords: ${chords.join(", ")}. What key am I in, and what scales should I use?` }],
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      return { statusCode: response.status, headers, body: JSON.stringify({ error: data.error?.message || "Anthropic API error", details: data }) };
    }

    const text = data.content?.find(b => b.type === "text")?.text || "";
    return { statusCode: 200, headers, body: JSON.stringify({ result: text }) };

  } catch(error) {
    return { statusCode: 500, headers, body: JSON.stringify({ error: "Function error", details: error.message }) };
  }
};
