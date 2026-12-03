import os
from typing import Any

import httpx
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field, ConfigDict

app = FastAPI(title="VORTEX AI Engine", version="0.2.0")

GEMINI_MODELS = {"gemini-3.5-flash-lite", "gemini-3.8-flash", "gemini-3.1-pro-preview"}
OPENAI_MODELS = {"gpt-6-sol", "gpt-6-luna", "gpt-6.2-astra"}
DEEPSEEK_MODELS = {"deepseek-flash", "deepseek-v4-pro"}
MEDIA_TYPES = {"image/jpeg", "image/png", "image/webp", "image/gif", "video/mp4", "video/webm"}


class ChatMessage(BaseModel):
    role: str
    text: str = Field(min_length=1, max_length=12000)


class ImagePayload(BaseModel):
    mimeType: str
    data: str = Field(min_length=1, max_length=8_500_000)


class ChatRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)
    initData: str | None = None
    messages: list[ChatMessage] = Field(min_length=1, max_length=20)
    image: ImagePayload | None = None
    instructions: str | None = Field(default=None, max_length=5000)
    model: str | None = None


def selected_model(selection: str | None) -> tuple[str, str]:
    value = selection or "gemini:gemini-3.5-flash-lite"
    provider, sep, model = value.partition(":")
    if not sep:
        provider, model = "gemini", value
    allowed = {"gemini": GEMINI_MODELS, "openai": OPENAI_MODELS, "deepseek": DEEPSEEK_MODELS}
    if provider not in allowed or model not in allowed[provider]:
        raise HTTPException(status_code=400, detail="Выбранная AI-модель не разрешена сервером.")
    return provider, model


async def call_gemini(model: str, payload: ChatRequest, instructions: str) -> str:
    key = os.getenv("GEMINI_API_KEY")
    if not key:
        raise HTTPException(status_code=503, detail="Gemini пока не настроен: добавь GEMINI_API_KEY в Railway → Variables.")
    contents: list[dict[str, Any]] = []
    for item in payload.messages:
        role = "model" if item.role in {"assistant", "model"} else "user"
        contents.append({"role": role, "parts": [{"text": item.text}]})
    if payload.image:
        if payload.image.mimeType.startswith("video/"):
            contents[-1]["parts"].append({"fileData": {"mimeType": payload.image.mimeType, "fileUri": payload.image.data}})
        else:
            contents[-1]["parts"].append({"inlineData": {"mimeType": payload.image.mimeType, "data": payload.image.data}})
    body: dict[str, Any] = {"contents": contents, "generationConfig": {"temperature": 0.7, "maxOutputTokens": 4096}}
    if instructions:
        body["systemInstruction"] = {"parts": [{"text": instructions}]}
    async with httpx.AsyncClient(timeout=90.0) as client:
        response = await client.post(
            f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
            headers={"x-goog-api-key": key}, json=body,
        )
    if response.is_error:
        detail = response.json().get("error", {}).get("message", "Ошибка Gemini API.")
        raise HTTPException(status_code=502, detail=str(detail)[:350])
    data = response.json()
    answer = "".join(part.get("text", "") for candidate in data.get("candidates", [])
                     for part in candidate.get("content", {}).get("parts", [])).strip()
    if not answer:
        raise HTTPException(status_code=502, detail="Gemini не вернул текстовый ответ.")
    return answer


async def call_openai(model: str, payload: ChatRequest, instructions: str) -> str:
    key = os.getenv("OPENAI_API_KEY")
    if not key:
        raise HTTPException(status_code=503, detail="ChatGPT пока не подключён: добавь OPENAI_API_KEY в Railway → Variables.")
    inputs = []
    for index, item in enumerate(payload.messages):
        role = "assistant" if item.role in {"assistant", "model"} else "user"
        content: list[dict[str, Any]] = [{"type": "output_text" if role == "assistant" else "input_text", "text": item.text}]
        if payload.image and index == len(payload.messages) - 1 and role == "user":
            content.append({"type": "input_image", "image_url": f"data:{payload.image.mimeType};base64,{payload.image.data}", "detail": "auto"})
        inputs.append({"role": role, "content": content})
    body: dict[str, Any] = {"model": model, "input": inputs, "max_output_tokens": 4096}
    if instructions:
        body["instructions"] = instructions
    async with httpx.AsyncClient(timeout=90.0) as client:
        response = await client.post("https://api.openai.com/v1/responses",
            headers={"Authorization": f"Bearer {key}"}, json=body)
    if response.is_error:
        detail = response.json().get("error", {}).get("message", "Ошибка OpenAI API.")
        raise HTTPException(status_code=502, detail=str(detail)[:350])
    answer = "".join(part.get("text", "") for item in response.json().get("output", [])
                     for part in item.get("content", []) if part.get("type") == "output_text").strip()
    if not answer:
        raise HTTPException(status_code=502, detail="OpenAI не вернул текстовый ответ.")
    return answer


async def call_deepseek(model: str, payload: ChatRequest, instructions: str) -> str:
    if payload.image and model != "deepseek-flash":
        raise HTTPException(status_code=400, detail="DeepSeek V4 Pro не принимает изображения. Выбери DeepSeek Flash.")
    key = os.getenv("DEEPSEEK_API_KEY")
    if not key:
        raise HTTPException(status_code=503, detail="DeepSeek не подключён: добавь DEEPSEEK_API_KEY в Railway → Variables.")
    messages: list[dict[str, Any]] = []
    if instructions:
        messages.append({"role": "system", "content": instructions})
    for index, item in enumerate(payload.messages):
        role = "assistant" if item.role in {"assistant", "model"} else "user"
        content: Any = item.text
        if payload.image and index == len(payload.messages) - 1 and role == "user":
            content = [{"type": "text", "text": item.text},
                        {"type": "image_url", "image_url": {"url": f"data:{payload.image.mimeType};base64,{payload.image.data}", "detail": "auto"}}]
        messages.append({"role": role, "content": content})
    async with httpx.AsyncClient(timeout=90.0) as client:
        response = await client.post("https://api.deepseek.com/chat/completions",
            headers={"Authorization": f"Bearer {key}"},
            json={"model": model, "messages": messages, "max_tokens": 4096, "stream": False})
    if response.is_error:
        detail = response.json().get("error", {}).get("message", "Ошибка DeepSeek API.")
        raise HTTPException(status_code=502, detail=str(detail)[:350])
    answer = response.json().get("choices", [{}])[0].get("message", {}).get("content")
    if not isinstance(answer, str) or not answer.strip():
        raise HTTPException(status_code=502, detail="DeepSeek не вернул текстовый ответ.")
    return answer.strip()


@app.get("/health")
async def health():
    return {"ok": True, "service": "vortex-python-ai"}


@app.post("/chat")
async def chat(payload: ChatRequest):
    total = sum(len(item.text) for item in payload.messages)
    if total > 40_000:
        raise HTTPException(status_code=413, detail="Слишком большой диалог. Начни новый чат.")
    if any(item.role not in {"user", "assistant", "model"} for item in payload.messages):
        raise HTTPException(status_code=400, detail="Некорректная роль сообщения.")
    if payload.image and payload.image.mimeType not in MEDIA_TYPES:
        raise HTTPException(status_code=400, detail="Фото или видео неподдерживаемого формата.")
    provider, model = selected_model(payload.model)
    instructions = payload.instructions or ""
    if provider == "gemini":
        answer = await call_gemini(model, payload, instructions)
    elif provider == "openai":
        answer = await call_openai(model, payload, instructions)
    else:
        answer = await call_deepseek(model, payload, instructions)
    return {"text": answer, "provider": provider, "model": model}
