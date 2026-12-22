from rest_framework import status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser

from django.db import IntegrityError, transaction
from django.db.utils import ProgrammingError

from core.cloudinary_image import hero_avatar_lcp_url
from core.public_cache import (
    apply_profile_public_get_cache,
    etag_response,
    profile_etag_token,
)
from core.utils import absolute_media_url
from user_profile.models import Profile
from user_profile.serializers import ProfileSerializer
from accounts.permissions import IsOwnerOrReadOnly

# Valid placeholder until the owner saves profile details (singleton row must exist for file uploads).
_PROFILE_SKELETON_DEFAULTS = {
    'full_name': '',
    'headline': '',
    'bio': '',
    'email': 'pending@example.com',
    'phone': '',
    'location': '',
    'logo_text': '',
    'github_url': '',
    'linkedin_url': '',
    'x_url': '',
    'facebook_url': '',
    'website_url': '',
    'leetcode_url': '',
    'codechef_url': '',
    'hero_pitch': '',
    'typed_roles': [],
}


def _get_or_create_profile():
    profile = Profile.objects.filter(singleton_id=1).first()
    if profile:
        return profile

    legacy = Profile.objects.order_by('pk').first()
    if legacy:
        if legacy.singleton_id != 1:
            legacy.singleton_id = 1
            try:
                legacy.save(update_fields=['singleton_id'])
            except IntegrityError:
                profile = Profile.objects.filter(singleton_id=1).first()
                if profile:
                    return profile
        return legacy

    try:
        return Profile.objects.create(singleton_id=1, **_PROFILE_SKELETON_DEFAULTS)
    except IntegrityError:
        profile = Profile.objects.filter(singleton_id=1).first()
        if profile:
            return profile
        legacy = Profile.objects.order_by('pk').first()
        if legacy:
            return legacy
        raise


def _load_public_profile():
    profile = Profile.objects.filter(singleton_id=1).first()
    if profile:
        return profile
    return Profile.objects.order_by('pk').first()


class ProfileBootstrapView(APIView):
    """
  Public minimal profile payload for early LCP image discovery.
  ETag follows profile.updated_at and avatar storage key.
    """
    permission_classes = [IsOwnerOrReadOnly]

    def get(self, request):
        profile = _load_public_profile()
        token = profile_etag_token(profile)
        if not profile:
            payload = {
                'updated_at': None,
                'avatar': None,
                'avatar_lcp_url': None,
            }
            response = Response(payload, status=status.HTTP_200_OK)
            apply_profile_public_get_cache(response, request)
            return etag_response(request, token, response)

        absolute_avatar = (
            absolute_media_url(request, profile.avatar) if profile.avatar else None
        )
        lcp_url = hero_avatar_lcp_url(absolute_avatar) if absolute_avatar else None
        payload = {
            'updated_at': profile.updated_at.isoformat() if profile.updated_at else None,
            'avatar': absolute_avatar,
            'avatar_lcp_url': lcp_url,
        }
        response = Response(payload, status=status.HTTP_200_OK)
        apply_profile_public_get_cache(response, request)
        return etag_response(request, token, response)


class ProfileView(APIView):
    """
    SPEC B-2 & §4:
    GET /api/profile/ (Public) -> returns single profile object, not a list.
    PATCH /api/profile/ (Owner) -> multipart update for avatar, resume, and profile details.
    """
    permission_classes = [IsOwnerOrReadOnly]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get(self, request):
        profile = _load_public_profile()
        if not profile:
            # Return 200 OK with default skeleton if profile has not been populated yet
            default_data = {
                "id": None,
                "full_name": "",
                "headline": "",
                "bio": "",
                "email": "",
                "phone": "",
                "location": "",
                "avatar": None,
                "resume": None,
                "github_url": "",
                "linkedin_url": "",
                "x_url": "",
                "facebook_url": "",
                "website_url": "",
                "leetcode_url": "",
                "codechef_url": "",
                "years_of_experience": 0,
                "is_available_for_hire": True,
                "hero_pitch": "",
                "typed_roles": [],
                "logo_text": "",
            }
            response = Response(default_data, status=status.HTTP_200_OK)
            apply_profile_public_get_cache(response, request)
            return response
        serializer = ProfileSerializer(profile, context={'request': request})
        token = profile_etag_token(profile)
        response = Response(serializer.data, status=status.HTTP_200_OK)
        apply_profile_public_get_cache(response, request)
        return etag_response(request, token, response)

    @transaction.atomic
    def patch(self, request):
        try:
            profile = _get_or_create_profile()
        except ProgrammingError as exc:
            if 'singleton_id' in str(exc).lower():
                return Response(
                    {
                        'detail': (
                            'Database schema is out of date. '
                            'Run: python manage.py migrate user_profile'
                        ),
                    },
                    status=status.HTTP_503_SERVICE_UNAVAILABLE,
                )
            raise
        serializer = ProfileSerializer(
            profile,
            data=request.data,
            partial=True,
            context={'request': request},
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data, status=status.HTTP_200_OK)

    def put(self, request):
        return self.patch(request)
