"""
VERITAS AI — Google Gemini Provider Adapter
Uses official google-genai SDK with strict HTTP/async timeouts, circuit breaker, and scrubbed errors.
"""
import os
import time
import threading
import asyncio
from typing import Optional, Any
from google import genai
from google.genai import types
from google.genai.errors import APIError

from backend.app.core.config import settings
from backend.app.core.redactor import redact_string
from backend.app.providers.base import BaseLLMProvider, GenerationResult
from backend.app.core.pricing import compute_cost_usd


class _ProviderCircuitBreaker:
    """Trips temporarily after repeated upstream failures to prevent retry storms."""

    def __init__(self, failure_threshold: int = 5, reset_seconds: float = 30.0):
        self._threshold = failure_threshold
        self._reset_seconds = reset_seconds
        self._failures = 0
        self._open_until = 0.0
        self._lock = threading.Lock()

    def allow_request(self) -> bool:
        with self._lock:
            now = time.monotonic()
            if self._open_until > now:
                return False
            if self._open_until and now >= self._open_until:
                self._open_until = 0.0
                self._failures = 0
            return True

    def record_success(self) -> None:
        with self._lock:
            self._failures = 0
            self._open_until = 0.0

    def record_failure(self) -> None:
        with self._lock:
            self._failures += 1
            if self._failures >= self._threshold:
                self._open_until = time.monotonic() + self._reset_seconds


_gemini_circuit = _ProviderCircuitBreaker()


class GeminiProvider(BaseLLMProvider):
    """Google Gemini LLM Provider."""

    def __init__(self, api_key: Optional[str] = None):
        self.api_key = api_key or os.getenv("GEMINI_API_KEY")
        if not self.api_key:
            raise ValueError("GEMINI_API_KEY environment variable or argument is required.")
        self.client = genai.Client(api_key=self.api_key)

    async def generate(
        self,
        prompt: str,
        system_instruction: Optional[str] = None,
        model_name: Optional[str] = None,
        temperature: float = 0.0,
        max_tokens: int = 1024,
        **kwargs: Any,
    ) -> GenerationResult:
        if not _gemini_circuit.allow_request():
            return GenerationResult(
                text="",
                error="Gemini circuit breaker open due to repeated upstream failures.",
                latency_ms=0,
            )

        model = model_name or "gemini-2.5-flash"
        start_time = time.perf_counter()
        max_retries = 3
        base_delay = 1.5
        per_call_timeout = float(kwargs.get("timeout_seconds", settings.LLM_REQUEST_TIMEOUT_SECONDS))
        deadline = start_time + (per_call_timeout * 2.0)

        config = types.GenerateContentConfig(
            temperature=temperature,
            max_output_tokens=min(4096, max(1, int(max_tokens))),
            system_instruction=system_instruction,
        )

        loop = asyncio.get_running_loop()
        for attempt in range(max_retries):
            remaining = deadline - time.perf_counter()
            if remaining <= 0:
                break
            try:
                response = await asyncio.wait_for(
                    loop.run_in_executor(
                        None,
                        lambda: self.client.models.generate_content(
                            model=model,
                            contents=prompt,
                            config=config,
                        ),
                    ),
                    timeout=min(per_call_timeout, remaining),
                )
                _gemini_circuit.record_success()

                latency_ms = int((time.perf_counter() - start_time) * 1000)
                output_text = response.text or ""

                usage_meta = getattr(response, "usage_metadata", None)
                in_tokens = getattr(usage_meta, "prompt_token_count", 0) if usage_meta else len(prompt.split()) * 2
                out_tokens = getattr(usage_meta, "candidates_token_count", 0) if usage_meta else len(output_text.split()) * 2
                tot_tokens = in_tokens + out_tokens

                cost = compute_cost_usd(model, in_tokens, out_tokens)

                return GenerationResult(
                    text=output_text,
                    input_tokens=in_tokens,
                    output_tokens=out_tokens,
                    total_tokens=tot_tokens,
                    cost_usd=cost,
                    latency_ms=latency_ms,
                    error=None,
                    raw_response={"model": model, "usage": str(usage_meta)},
                )

            except asyncio.TimeoutError:
                _gemini_circuit.record_failure()
                if attempt == max_retries - 1:
                    latency_ms = int((time.perf_counter() - start_time) * 1000)
                    return GenerationResult(
                        text="",
                        error=f"Gemini API request timed out after {per_call_timeout:.1f}s.",
                        latency_ms=latency_ms,
                    )
                await asyncio.sleep(min(2.0, base_delay * (2 ** attempt)))

            except APIError as e:
                _gemini_circuit.record_failure()
                safe_err = redact_string(str(e))
                if attempt == max_retries - 1:
                    latency_ms = int((time.perf_counter() - start_time) * 1000)
                    return GenerationResult(
                        text="",
                        error=f"Gemini API Error after {max_retries} attempts: {safe_err[:300]}",
                        latency_ms=latency_ms,
                    )
                delay = min(10.0, base_delay * (2 ** attempt) + (2.0 if "429" in safe_err else 0.0))
                await asyncio.sleep(delay)

            except Exception as e:
                _gemini_circuit.record_failure()
                latency_ms = int((time.perf_counter() - start_time) * 1000)
                return GenerationResult(
                    text="",
                    error=f"Provider execution error: {redact_string(str(e))[:200]}",
                    latency_ms=latency_ms,
                )

        return GenerationResult(text="", error="Exceeded maximum retries or deadline.")

