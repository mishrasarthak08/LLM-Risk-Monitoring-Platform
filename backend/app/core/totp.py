"""
VERITAS AI — RFC 6238 TOTP Multi-Factor Authentication Helper (Pure Stdlib)
"""
import base64
import hashlib
import hmac
import secrets
import struct
import time
import urllib.parse


def generate_totp_secret(num_bytes: int = 20) -> str:
    """Generates a Base32-encoded CSPRNG TOTP secret."""
    return base64.b32encode(secrets.token_bytes(num_bytes)).decode("ascii").rstrip("=")


def get_totp_uri(secret: str, account_email: str, issuer: str = "VERITAS AI") -> str:
    """Builds an otpauth:// URI compatible with standard authenticator apps."""
    label = urllib.parse.quote(f"{issuer}:{account_email}")
    params = urllib.parse.urlencode({"secret": secret, "issuer": issuer, "algorithm": "SHA1", "digits": 6, "period": 30})
    return f"otpauth://totp/{label}?{params}"


def _hotp(secret: str, counter: int, digits: int = 6) -> str:
    padded = secret.upper() + "=" * ((8 - len(secret) % 8) % 8)
    key = base64.b32decode(padded, casefold=True)
    msg = struct.pack(">Q", counter)
    digest = hmac.new(key, msg, hashlib.sha1).digest()
    offset = digest[-1] & 0x0F
    code_int = struct.unpack(">I", digest[offset : offset + 4])[0] & 0x7FFFFFFF
    return str(code_int % (10**digits)).zfill(digits)


def verify_totp_code(secret: str, code: str, window: int = 1, for_time: float | None = None) -> bool:
    """Verifies a 6-digit TOTP code within +/- `window` 30-second steps."""
    cleaned = (code or "").strip().replace(" ", "")
    if not cleaned.isdigit() or len(cleaned) != 6:
        return False
    now = time.time() if for_time is None else for_time
    current_step = int(now // 30)
    for offset in range(-window, window + 1):
        expected = _hotp(secret, current_step + offset)
        if hmac.compare_digest(expected, cleaned):
            return True
    return False
