from rest_framework import status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser

from django.db import IntegrityError, transaction
from django.db.utils import ProgrammingError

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


class ProfileView(APIView):
    """
    SPEC B-2 & §4:
    GET /api/profile/ (Public) -> returns single profile object, not a list.
    PATCH /api/profile/ (Owner) -> multipart update for avatar, resume, and profile details.
    """
    permission_classes = [IsOwnerOrReadOnly]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get(self, request):
        profile = Profile.objects.order_by('pk').first()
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
            return Response(default_data, status=status.HTTP_200_OK)
        serializer = ProfileSerializer(profile, context={'request': request})
        return Response(serializer.data, status=status.HTTP_200_OK)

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
