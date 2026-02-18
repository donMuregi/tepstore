import logging
from typing import Any, Dict

import jwt
from fastapi import HTTPException

from config.settings import settings

logger = logging.getLogger("esb.auth")


class AuthMiddleware:
    def __init__(self, secret: str):
        self._secret = secret

    async def validate_token(self, token: str) -> Dict[str, Any]:
        try:
            payload = jwt.decode(
                token,
                self._secret,
                algorithms=[settings.jwt_algorithm],
            )
            return payload
        except jwt.ExpiredSignatureError:
            raise HTTPException(status_code=401, detail="Token has expired")
        except jwt.InvalidTokenError as e:
            raise HTTPException(status_code=401, detail=f"Invalid token: {e}")
