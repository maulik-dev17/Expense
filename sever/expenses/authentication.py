from datetime import timedelta

from django.conf import settings
from django.utils import timezone
from rest_framework.authentication import TokenAuthentication
from rest_framework.exceptions import AuthenticationFailed


def is_token_expired(token):
    ttl_days = getattr(settings, "TOKEN_TTL_DAYS", 7)
    return timezone.now() - token.created > timedelta(days=ttl_days)


class ExpiringTokenAuthentication(TokenAuthentication):
    """DRF TokenAuthentication that automatically expires old tokens."""

    def authenticate_credentials(self, key):
        user, token = super().authenticate_credentials(key)
        if is_token_expired(token):
            token.delete()
            raise AuthenticationFailed("Session expired. Please log in again.")
        return user, token
