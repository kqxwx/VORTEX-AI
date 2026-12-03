export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };
export type ChatRequest = { messages: ChatMessage[]; model?: string; temperature?: number };
export type ChatResponse = { reply: string; model?: string };

export class VortexClient {
  constructor(
    private readonly baseUrl: string,
    private readonly getToken?: () => string | undefined,
  ) {}

  async chat(request: ChatRequest): Promise<ChatResponse> {
    const token = this.getToken?.();
    const response = await fetch(new URL("/api/ai/chat", this.baseUrl), {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(request),
    });
    if (!response.ok) {
      const body = await response.text();
      throw new Error(`VORTEX API ${response.status}: ${body.slice(0, 500)}`);
    }
    return await response.json() as ChatResponse;
  }
}
