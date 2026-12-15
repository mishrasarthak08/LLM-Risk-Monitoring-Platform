import logging
import json
from datetime import datetime, timezone
from backend.app.core.redactor import redact_string


def _sanitize_log_text(text: str) -> str:
    scrubbed = redact_string(text or "")
    return scrubbed.replace("\r", "\\r").replace("\n", "\\n")


class JSONFormatter(logging.Formatter):
    def format(self, record):
        log_record = {
            "timestamp": datetime.fromtimestamp(record.created, tz=timezone.utc).isoformat(),
            "level": record.levelname,
            "message": _sanitize_log_text(record.getMessage()),
            "logger": record.name,
        }
        if record.exc_info:
            log_record["exc_info"] = _sanitize_log_text(self.formatException(record.exc_info))
        return json.dumps(log_record)


def setup_json_logger(name):
    logger = logging.getLogger(name)
    logger.setLevel(logging.INFO)

    if not logger.handlers:
        handler = logging.StreamHandler()
        formatter = JSONFormatter()
        handler.setFormatter(formatter)
        logger.addHandler(handler)

    return logger
