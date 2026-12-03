import os
from typing import Optional

import httpx
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

app = FastAPI(title="VORTEX AI Engine", version="0.1.0")


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=40_000)
    conversation_id: Optional[str] = None
    provider: Optional[str] = None
    model: Optional[str] = None


@app.get("/health")
async def health():
    return {"ok": True, "service": "vortex-python-ai"}


@app.post("/chat")
async def chat(payload: ChatRequest):
    provider = (payload.provider or os.getenv("AI_PROVIDER", "openai")).lower()
    if provider != "openai":
        raise HTTPException(status_code=400, detail="This migration scaffold currently supports the OpenAI-compatible provider only.")

    api_key = os.getenv("OPENAI_API_KEY")
    if not api_key:
        raise HTTPException(status_code=503, detail="OPENAI_API_KEY is not configured")

    model = payload.model or os.getenv("OPENAI_MODEL", "gpt-4.1-mini")
    base_url = os.getenv("OPENAI_BASE_URL", "https://api.openai.com/v1").rstrip("/")
    async with httpx.AsyncClient(timeout=90.0) as client:
        response = await client.post(
            f"{base_url}/chat/completions",
            headers={"Authorization": f"Bearer {api_key}"},
            json={
                "model": model,
                "messages": [{"role": "user", "content": payload.message}],
            },
        )

    if response.is_error:
        raise HTTPException(status_code=502, detail="Upstream AI provider request failed")
    data = response.json()
    answer = data.get("choices", [{}])[0].get("message", {}).get("content")
    if not isinstance(answer, str) or not answer.strip():
        raise HTTPException(status_code=502, detail="AI provider returned an empty response")
    return {"text": answer.strip(), "provider": provider, "model": model}
