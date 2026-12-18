from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken, OutstandingToken


class TokenRevocationError(Exception):
    """Refresh-token blacklist operation failed."""


def blacklist_all_tokens_for_user(user):
    """Invalidate all outstanding refresh tokens for the user (e.g. after password change)."""
    try:
        for outstanding in OutstandingToken.objects.filter(user_id=user.pk):
            BlacklistedToken.objects.get_or_create(token=outstanding)
    except Exception as exc:
        raise TokenRevocationError('Failed to revoke outstanding sessions.') from exc