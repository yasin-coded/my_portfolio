"""Cache-Control and ETag helpers for anonymous public GET APIs."""

from django.utils.cache import patch_cache_control
from django.utils.http import quote_etag

PUBLIC_MAX_AGE = 60
PUBLIC_STALE_WHILE_REVALIDATE = 300
PROFILE_PUBLIC_MAX_AGE = 0


def profile_etag_token(profile):
    if not profile:
        return 'profile-empty'
    avatar_key = profile.avatar.name if profile.avatar else ''
    updated = profile.updated_at.isoformat() if profile.updated_at else ''
    return f'profile-{profile.pk}-{updated}-{avatar_key}'


def _request_has_auth_header(request):
    auth_header = request.META.get('HTTP_AUTHORIZATION') or ''
    return auth_header.startswith('Bearer ') or auth_header.startswith('Token ')


def apply_public_get_cache(response, request, *, max_age=PUBLIC_MAX_AGE, swr=PUBLIC_STALE_WHILE_REVALIDATE):
    if request.method != 'GET':
        return response
    if _request_has_auth_header(request):
        patch_cache_control(response, private=True, no_cache=True, must_revalidate=True)
        return response
    if getattr(request.user, 'is_authenticated', False) and request.user.is_authenticated:
        patch_cache_control(response, private=True, no_cache=True, must_revalidate=True)
        return response
    cache_kwargs = {
        'public': True,
        'max_age': max_age,
        'stale_while_revalidate': swr,
    }
    if max_age == 0:
        cache_kwargs['must_revalidate'] = True
    patch_cache_control(response, **cache_kwargs)
    return response


def apply_profile_public_get_cache(response, request):
    """Profile/bootstrap: always revalidate in browsers; CDN may still use SWR."""
    return apply_public_get_cache(
        response,
        request,
        max_age=PROFILE_PUBLIC_MAX_AGE,
        swr=PUBLIC_STALE_WHILE_REVALIDATE,
    )


def etag_response(request, token, response):
    """Return 304 when If-None-Match matches token."""
    etag = quote_etag(token)
    response['ETag'] = etag
    if request.META.get('HTTP_IF_NONE_MATCH') == etag:
        response.status_code = 304
        response.content = b''
    return response