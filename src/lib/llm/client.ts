/**
 * LLM 客户端 — DeepSeek 主力，通义千问备选
 * 支持同步与 SSE 流式两种调用
 */

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

interface LlmConfig {
  apiKey: string;
  baseUrl: string;
  model: string;
}

function getPrimaryConfig(): LlmConfig | null {
  const apiKey = process.env.DEEPSEEK_API_KEY;
  if (!apiKey) return null;
  return {
    apiKey,
    baseUrl: process.env.DEEPSEEK_BASE_URL ?? "https://api.deepseek.com",
    model: process.env.DEEPSEEK_MODEL ?? "deepseek-chat",
  };
}

function getFallbackConfig(): LlmConfig | null {
  const apiKey = process.env.QWEN_API_KEY;
  if (!apiKey) return null;
  return {
    apiKey,
    baseUrl:
      process.env.QWEN_BASE_URL ??
      "https://dashscope.aliyuncs.com/compatible-mode/v1",
    model: process.env.QWEN_MODEL ?? "qwen-turbo",
  };
}

function getConfigs(): LlmConfig[] {
  return [getPrimaryConfig(), getFallbackConfig()].filter(
    Boolean,
  ) as LlmConfig[];
}

export function isLlmAvailable(): boolean {
  return getConfigs().length > 0;
}

export async function chatCompletion(
  messages: ChatMessage[],
  options?: { json?: boolean; temperature?: number },
): Promise<string> {
  const configs = getConfigs();
  if (configs.length === 0) {
    throw new Error("未配置 LLM API Key（DEEPSEEK_API_KEY 或 QWEN_API_KEY）");
  }

  let lastError: unknown;
  for (const config of configs) {
    try {
      const res = await fetch(`${config.baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${config.apiKey}`,
        },
        body: JSON.stringify({
          model: config.model,
          messages,
          temperature: options?.temperature ?? 0.3,
          ...(options?.json
            ? { response_format: { type: "json_object" } }
            : {}),
        }),
      });

      if (!res.ok) {
        throw new Error(`LLM ${res.status}: ${await res.text()}`);
      }

      const data = (await res.json()) as {
        choices: Array<{ message: { content: string } }>;
      };
      return data.choices[0]?.message?.content ?? "";
    } catch (e) {
      lastError = e;
    }
  }

  throw lastError;
}

export async function chatJson<T>(messages: ChatMessage[]): Promise<T> {
  const raw = await chatCompletion(messages, { json: true });
  return JSON.parse(raw) as T;
}

/** 解析 OpenAI 兼容 SSE 流中的 content delta */
async function* parseOpenAiSseStream(
  body: ReadableStream<Uint8Array>,
): AsyncGenerator<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data:")) continue;
      const payload = trimmed.slice(5).trim();
      if (payload === "[DONE]") return;

      try {
        const json = JSON.parse(payload) as {
          choices?: Array<{ delta?: { content?: string } }>;
        };
        const delta = json.choices?.[0]?.delta?.content;
        if (delta) yield delta;
      } catch {
        // 忽略非 JSON 行
      }
    }
  }
}

/**
 * 流式 chat completion — 逐 token yield
 * 无 API Key 时抛出错误，调用方应降级为模板文本
 */
export async function* chatCompletionStream(
  messages: ChatMessage[],
  options?: { temperature?: number },
): AsyncGenerator<string> {
  const configs = getConfigs();
  if (configs.length === 0) {
    throw new Error("未配置 LLM API Key");
  }

  let lastError: unknown;
  for (const config of configs) {
    try {
      const res = await fetch(`${config.baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${config.apiKey}`,
        },
        body: JSON.stringify({
          model: config.model,
          messages,
          temperature: options?.temperature ?? 0.5,
          stream: true,
        }),
      });

      if (!res.ok || !res.body) {
        throw new Error(`LLM stream ${res.status}: ${await res.text()}`);
      }

      yield* parseOpenAiSseStream(res.body);
      return;
    } catch (e) {
      lastError = e;
    }
  }

  throw lastError;
}

/** 模拟流式输出（无 LLM 时按词切分推送） */
export async function* simulateTextStream(text: string): AsyncGenerator<string> {
  const chunks = text.match(/[\u4e00-\u9fa5]|[a-zA-Z0-9]+|[^\u4e00-\u9fa5a-zA-Z0-9\s]|\s+/g) ?? [text];
  for (const chunk of chunks) {
    yield chunk;
    await new Promise((r) => setTimeout(r, 20));
  }
}

/**
 * 流式生成文本 — 有 LLM 走 API，否则模拟流式
 */
export async function* streamText(
  messages: ChatMessage[],
  fallbackText: string,
): AsyncGenerator<string> {
  if (isLlmAvailable()) {
    try {
      yield* chatCompletionStream(messages);
      return;
    } catch {
      // 降级
    }
  }
  yield* simulateTextStream(fallbackText);
}
