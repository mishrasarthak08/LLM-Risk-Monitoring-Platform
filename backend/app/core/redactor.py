"""
VERITAS AI — Sensitive Data & PII Redactor
Prevents credential leaks, token exposure, and customer privacy violations in telemetry and logs.
"""
import re
from typing import Any

# Regex patterns for high-risk sensitive strings
SSN_PATTERN = re.compile(r"\b\d{3}[-\s]?\d{2}[-\s]?\d{4}\b")
FORMATTED_CARD_PATTERN = re.compile(r"\b(?:\d{4}[- ]){3}\d{4}\b")
DIGITS_CARD_PATTERN = re.compile(r"\b\d{13,19}\b")
EMAIL_PATTERN = re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,15}\b")
BEARER_PATTERN = re.compile(r"\bBearer\s+[A-Za-z0-9._~+/=-]{12,}", re.IGNORECASE)
JWT_PATTERN = re.compile(r"\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b")
API_KEY_PATTERN = re.compile(
    r"\b(?:"
    r"vai_(?:live|test)_[A-Za-z0-9_-]{16,}"
    r"|sk-proj-[A-Za-z0-9_-]{16,}"
    r"|sk-ant-[A-Za-z0-9_-]{16,}"
    r"|sk-[A-Za-z0-9_-]{20,}"
    r"|AIza[0-9A-Za-z_-]{35}"
    r"|AKIA[0-9A-Z]{16}"
    r"|gh[pousr]_[A-Za-z0-9]{20,}"
    r"|github_pat_[A-Za-z0-9_]{20,}"
    r"|xox[baprs]-[A-Za-z0-9-]{10,}"
    r")\b"
)

SENSITIVE_KEY_NAMES = frozenset({
    "password",
    "passwd",
    "secret",
    "secret_key",
    "api_key",
    "apikey",
    "x-api-key",
    "authorization",
    "access_token",
    "refresh_token",
    "id_token",
    "private_key",
    "cookie",
    "set-cookie",
})

_MAX_RECURSION_DEPTH = 32


def _passes_luhn(digits: str) -> bool:
    total = 0
    reverse_digits = digits[::-1]
    for idx, ch in enumerate(reverse_digits):
        n = ord(ch) - 48
        if idx % 2 == 1:
            n *= 2
            if n > 9:
                n -= 9
        total += n
    return total % 10 == 0


def _redact_contiguous_card(match: re.Match[str]) -> str:
    val = match.group(0)
    return "[REDACTED_CARD]" if _passes_luhn(val) else val


def redact_string(text: str) -> str:
    """Redacts sensitive PII and credential patterns from text."""
    if not text or not isinstance(text, str):
        return text
    redacted = BEARER_PATTERN.sub("Bearer [REDACTED_TOKEN]", text)
    redacted = JWT_PATTERN.sub("[REDACTED_JWT]", redacted)
    redacted = API_KEY_PATTERN.sub("[REDACTED_API_KEY]", redacted)
    redacted = EMAIL_PATTERN.sub("[REDACTED_EMAIL]", redacted)
    redacted = SSN_PATTERN.sub("[REDACTED_SSN]", redacted)
    redacted = FORMATTED_CARD_PATTERN.sub("[REDACTED_CARD]", redacted)
    redacted = DIGITS_CARD_PATTERN.sub(_redact_contiguous_card, redacted)
    return redacted


def sanitize_payload(payload: Any, _depth: int = 0) -> Any:
    """Recursively walks nested containers to scrub secrets and PII safely."""
    if _depth >= _MAX_RECURSION_DEPTH:
        return "[REDACTED_DEPTH_LIMIT]"
    if isinstance(payload, str):
        return redact_string(payload)
    if isinstance(payload, dict):
        cleaned: dict[Any, Any] = {}
        for k, v in payload.items():
            key_str = str(k).lower().strip()
            if key_str in SENSITIVE_KEY_NAMES:
                cleaned[k] = "[REDACTED_SECRET]"
            else:
                safe_key = redact_string(k) if isinstance(k, str) else k
                cleaned[safe_key] = sanitize_payload(v, _depth + 1)
        return cleaned
    if isinstance(payload, list):
        return [sanitize_payload(item, _depth + 1) for item in payload]
    if isinstance(payload, tuple):
        return [sanitize_payload(item, _depth + 1) for item in payload]
    if isinstance(payload, set):
        return [sanitize_payload(item, _depth + 1) for item in sorted(payload, key=str)]
    return payload
