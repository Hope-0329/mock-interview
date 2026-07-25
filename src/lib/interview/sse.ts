/** SSE 事件编码器 */

export type SseEventType =
  | "status"
  | "warmup_start"
  | "message_delta"
  | "message_complete"
  | "encouragement"
  | "phase_change"
  | "waiting_for_answer"
  | "interview_end"
  | "error";

export class SseEncoder {
  private encoder = new TextEncoder();

  encode(event: SseEventType, data: Record<string, unknown>): Uint8Array {
    return this.encoder.encode(
      `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`,
    );
  }
}

export function createSseResponse(
  handler: (send: (event: SseEventType, data: Record<string, unknown>) => void) => Promise<void>,
): Response {
  const sse = new SseEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: SseEventType, data: Record<string, unknown>) => {
        controller.enqueue(sse.encode(event, data));
      };
      try {
        await handler(send);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        controller.enqueue(
          sse.encode("error", { code: "INTERNAL", message }),
        );
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}

/** 逐 token 流式推送文本，完成后发 message_complete */
export async function streamInterviewerMessage(
  send: (event: SseEventType, data: Record<string, unknown>) => void,
  opts: {
    messageId: string;
    textStream: AsyncGenerator<string>;
    meta: Record<string, unknown>;
  },
): Promise<string> {
  let content = "";
  for await (const delta of opts.textStream) {
    content += delta;
    send("message_delta", { message_id: opts.messageId, delta });
  }
  send("message_complete", {
    message_id: opts.messageId,
    content,
    ...opts.meta,
  });
  return content;
}
