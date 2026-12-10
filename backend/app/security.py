import logging
from functools import lru_cache

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.config import settings

logger = logging.getLogger(__name__)

bearer_scheme = HTTPBearer(auto_error=False)


@lru_cache
def _jwks_client() -> jwt.PyJWKClient:
    jwks_url = f"https://login.microsoftonline.com/{settings.entra_tenant_id}/discovery/v2.0/keys"
    return jwt.PyJWKClient(jwks_url)


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
) -> dict[str, str]:
    unauthorized = HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Could not validate credentials")
    if credentials is None:
        raise unauthorized

    token = credentials.credentials
    audience = settings.entra_audience or f"api://{settings.entra_client_id}"
    # Depending on the App Registration's accepted-token-version setting,
    # Entra ID may issue v1 tokens (issuer sts.windows.net) or v2 tokens
    # (issuer login.microsoftonline.com/.../v2.0) for the same tenant -
    # accept either rather than depending on that manifest setting.
    valid_issuers = {
        f"https://login.microsoftonline.com/{settings.entra_tenant_id}/v2.0",
        f"https://sts.windows.net/{settings.entra_tenant_id}/",
    }

    try:
        signing_key = _jwks_client().get_signing_key_from_jwt(token)
        claims = jwt.decode(
            token,
            signing_key.key,
            algorithms=["RS256"],
            audience=audience,
        )
        if claims.get("iss") not in valid_issuers:
            raise jwt.InvalidIssuerError(f"issuer {claims.get('iss')!r} not in {valid_issuers}")
    except jwt.PyJWTError as exc:
        logger.warning("Rejected Entra ID token (audience=%s, valid issuers=%s): %s", audience, valid_issuers, exc)
        raise unauthorized from exc

    identity = (claims.get("preferred_username") or claims.get("upn") or "").lower()
    allowed = {email.strip().lower() for email in settings.entra_allowed_emails.split(",") if email.strip()}
    if allowed and identity not in allowed:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="This Microsoft account is not authorized for this app")

    return {"email": identity, "name": str(claims.get("name", identity))}
