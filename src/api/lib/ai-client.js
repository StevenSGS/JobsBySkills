// Provider adapters for the AI features.
//
// The visitor supplies their own key, so this file has to speak to whichever
// provider they use without the server ever storing or logging the secret. Three
// protocol families cover the field:
//
//   openai    OpenAI, OpenRouter, Groq, Together, DeepSeek, and every local
//             server that implements /v1/chat/completions (llama.cpp, vLLM,
//             Ollama, LM Studio)
//   anthropic Claude, via /v1/messages
//   google    Gemini, via the Generative Language API
//
// A custom base URL is accepted for anything else that speaks one of the three.

import { HttpError } from "./validate.js";

const DEFAULT_MODELS = {
  openai: "gpt-4o-mini",
  anthropic: "claude-3-5-haiku-latest",
  google: "gemini-1.5-flash",
};

const TIMEOUT_MS = Number(process.env.AI_TIMEOUT_MS || 20_000);

export const PROVIDERS = {
  openai: { label: "OpenAI-compatible", base: "https://api.openai.com/v1" },
  openrouter: { label: "OpenRouter", base: "https://openrouter.ai/api/v1" },
  anthropic: { label: "Anthropic", base: "https://api.anthropic.com/v1" },
  google: { label: "Google Gemini", base: "https://generativelanguage.googleapis.com/v1beta" },
  custom: { label: "Custom base URL", base: "" },
};

function family(provider) {
  if (provider === "anthropic") return "anthropic";
  if (provider === "google") return "google";
  return "openai";
}

// The key arrives in a request header, lives for the duration of the call and
// is discarded. It is never written to a log line, an error message or a
// response, which is the whole reason the caller sends it per request.
export function readKey(req) {
  const key = req.get("x-ai-key");
  if (!key || key.length < 8 || key.length > 400) return null;
  return key;
}

export function readProvider(req) {
  const provider = (req.get("x-ai-provider") || "openai").toLowerCase();
  if (!Object.hasOwn(PROVIDERS, provider)) return "openai";
  return provider;
}

function baseUrl(req) {
  const custom = req.get("x-ai-base");
  if (custom) {
    let url;
    try {
      url = new URL(custom);
    } catch {
      throw new HttpError(400, "invalid_base_url", "base URL must be https, or http on localhost");
    }
    // Check the parsed hostname, not the raw string: "http://localhost.evil.com"
    // starts with "http://localhost" but is not a local address.
    const isLocal = ["localhost", "127.0.0.1", "::1", "[::1]"].includes(url.hostname);
    if (url.protocol !== "https:" && !(url.protocol === "http:" && isLocal)) {
      throw new HttpError(400, "invalid_base_url", "base URL must be https, or http on localhost");
    }
    return custom.replace(/\/+$/, "");
  }
  const provider = readProvider(req);
  return PROVIDERS[provider].base.replace(/\/+$/, "");
}

function modelFor(req) {
  const requested = req.get("x-ai-model");
  if (requested && /^[\w.:\/-]{1,120}$/.test(requested)) return requested;
  return DEFAULT_MODELS[family(readProvider(req))];
}

async function postJson(url, headers, body) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const text = await response.text();
    if (!response.ok) {
      // The provider's error is useful to the visitor and harmless to us: it
      // describes their key or their quota, never our infrastructure.
      let detail = text.slice(0, 300);
      try { detail = JSON.parse(text)?.error?.message ?? detail; } catch { /* keep raw */ }
      // A bad visitor key is reported with its own code and as a 502, never as a
      // 401: a 401 would read as "your app session expired" and the client would
      // sign the visitor out over a provider problem.
      const code = response.status === 401 ? "provider_auth_error" : "provider_error";
      throw new HttpError(502, code, String(detail));
    }
    return JSON.parse(text);
  } catch (error) {
    if (error instanceof HttpError) throw error;
    if (error.name === "AbortError") {
      throw new HttpError(504, "provider_timeout", "the provider did not answer in time");
    }
    throw new HttpError(502, "provider_unreachable", "could not reach the provider");
  } finally {
    clearTimeout(timer);
  }
}

export async function complete(req, { system, prompt, maxTokens = 700 }) {
  const key = readKey(req);
  if (!key) {
    throw new HttpError(400, "missing_key", "add an API key to use AI features");
  }

  const provider = readProvider(req);
  const model = modelFor(req);
  const base = baseUrl(req);

  if (family(provider) === "anthropic") {
    const data = await postJson(`${base}/messages`, {
      "x-api-key": key,
      "anthropic-version": "2023-06-01",
    }, {
      model,
      max_tokens: maxTokens,
      system,
      messages: [{ role: "user", content: prompt }],
    });
    return (data.content ?? []).map((block) => block.text ?? "").join("").trim();
  }

  if (family(provider) === "google") {
    const data = await postJson(`${base}/models/${encodeURIComponent(model)}:generateContent`, {
      "x-goog-api-key": key,
    }, {
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { maxOutputTokens: maxTokens, temperature: 0.4 },
    });
    return (data.candidates?.[0]?.content?.parts ?? [])
      .map((part) => part.text ?? "").join("").trim();
  }

  const data = await postJson(`${base}/chat/completions`, {
    authorization: `Bearer ${key}`,
  }, {
    model,
    max_tokens: maxTokens,
    temperature: 0.4,
    messages: [
      { role: "system", content: system },
      { role: "user", content: prompt },
    ],
  });
  return (data.choices?.[0]?.message?.content ?? "").trim();
}
