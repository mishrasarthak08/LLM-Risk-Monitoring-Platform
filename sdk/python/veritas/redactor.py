"""
VERITAS AI — Client-Side Sensitive Data Redactor
Redacts SSNs, payment cards, emails, Bearer/JWT tokens, and API credentials before transmission.
"""
import re
from typing import Any

SSN_REGEX = re.compile(r"\b\d{3}[-\s]?\d{2}[-\s]?\d{4}\b")
FORMATTED_CARD_REGEX = re.compile(r"\b(?:\d{4}[- ]){3}\d{4}\b")
DIGITS_CARD_REGEX = re.compile(r"\b\d{13,19}\b")
EMAIL_REGEX = re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,15}\b")
BEARER_REGEX = re.compile(r"\bBearer\s+[A-Za-z0-9._~+/=-]{12,}", re.IGNORECASE)
JWT_REGEX = re.compile(r"\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b")
API_KEY_REGEX = re.compile(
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

SENSITIVE_KEYS = frozenset({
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
})

_MAX_DEPTH = 32


def _passes_luhn(digits: str) -> bool:
    total = 0
    for idx, ch in enumerate(digits[::-1]):
        n = ord(ch) - 48
        if idx % 2 == 1:
            n *= 2
            if n > 9:
                n -= 9
        total += n
    return total % 10 == 0


def redact_string(val: str) -> str:
    if not val or not isinstance(val, str):
        return val
    val = BEARER_REGEX.sub("Bearer [REDACTED_TOKEN]", val)
    val = JWT_REGEX.sub("[REDACTED_JWT]", val)
    val = API_KEY_REGEX.sub("[REDACTED_SECRET]", val)
    val = EMAIL_REGEX.sub("[REDACTED_EMAIL]", val)
    val = SSN_REGEX.sub("[REDACTED_SSN]", val)
    val = FORMATTED_CARD_REGEX.sub("[REDACTED_CARD]", val)
    val = DIGITS_CARD_REGEX.sub(lambda m: "[REDACTED_CARD]" if _passes_luhn(m.group(0)) else m.group(0), val)
    return val


def redact_payload(obj: Any, _depth: int = 0) -> Any:
    if _depth >= _MAX_DEPTH:
        return "[REDACTED_DEPTH_LIMIT]"
    if isinstance(obj, str):
        return redact_string(obj)
    if isinstance(obj, dict):
        cleaned = {}
        for k, v in obj.items():
            if str(k).lower().strip() in SENSITIVE_KEYS:
                cleaned[k] = "[REDACTED_SECRET]"
            else:
                safe_k = redact_string(k) if isinstance(k, str) else k
                cleaned[safe_k] = redact_payload(v, _depth + 1)
        return cleaned
    if isinstance(obj, list):
        return [redact_payload(item, _depth + 1) for item in obj]
    if isinstance(obj, tuple):
        return [redact_payload(item, _depth + 1) for item in obj]
    if isinstance(obj, set):
        return [redact_payload(item, _depth + 1) for item in sorted(obj, key=str)]
    return obj
