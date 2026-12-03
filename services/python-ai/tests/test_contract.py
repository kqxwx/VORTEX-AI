import unittest
from fastapi import HTTPException
from main import ChatRequest, selected_model


class ProviderContractTests(unittest.TestCase):
    def test_default_model_is_gemini(self):
        self.assertEqual(selected_model(None), ("gemini", "gemini-3.5-flash-lite"))

    def test_provider_prefix_is_parsed(self):
        self.assertEqual(selected_model("deepseek:deepseek-flash"), ("deepseek", "deepseek-flash"))

    def test_unknown_provider_is_rejected(self):
        with self.assertRaises(HTTPException):
            selected_model("unknown:model")

    def test_unknown_model_is_rejected(self):
        with self.assertRaises(HTTPException):
            selected_model("openai:not-allowlisted")

    def test_legacy_mini_app_payload_shape(self):
        payload = ChatRequest.model_validate({
            "initData": "telegram-init-data",
            "messages": [{"role": "user", "text": "hello"}],
            "instructions": "be concise",
            "model": "gemini:gemini-3.5-flash-lite",
        })
        self.assertEqual(payload.messages[0].text, "hello")
        self.assertEqual(payload.initData, "telegram-init-data")

    def test_full_legacy_system_prompt_and_custom_instructions_fit(self):
        payload = ChatRequest.model_validate({
            "messages": [{"role": "user", "text": "hello"}],
            "instructions": "x" * 6500,
        })
        self.assertEqual(len(payload.instructions), 6500)


if __name__ == "__main__":
    unittest.main()
