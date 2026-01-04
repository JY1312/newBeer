import os
from http import HTTPStatus
from typing import Optional, Tuple

from dashscope import Application


def _get_ai_config() -> Tuple[str, str]:
    api_key = os.getenv("DASHSCOPE_API_KEY", "").strip()
    app_id = os.getenv("DASHSCOPE_APP_ID", "").strip()
    if not api_key or not app_id:
        raise ValueError("DASHSCOPE_API_KEY or DASHSCOPE_APP_ID is missing")
    return api_key, app_id


def call_ai(prompt: str, session_id: Optional[str] = None) -> Tuple[str, str]:
    api_key, app_id = _get_ai_config()
    response = Application.call(
        api_key=api_key,
        app_id=app_id,
        prompt=prompt,
        session_id=session_id,
    )

    if response.status_code != HTTPStatus.OK:
        raise RuntimeError(
            f"dashscope error: code={response.status_code} message={response.message}"
        )

    output = getattr(response, "output", None)
    text = getattr(output, "text", None)
    new_session_id = getattr(output, "session_id", None)
    if not text or not new_session_id:
        raise RuntimeError("dashscope response missing text or session_id")

    return text, new_session_id
