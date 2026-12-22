from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import AccessToken

from user_profile.models import Profile

User = get_user_model()


class PublicCachePolicyTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.owner = User.objects.create_superuser('cache_owner', 'cache@example.com', 'Cache-Owner-Pass-1!')
        Profile.objects.create(
            singleton_id=1,
            full_name='Public Name',
            headline='Headline',
            bio='Bio',
            email='public@example.com',
            phone='',
            location='Dhaka',
            is_available_for_hire=False,
        )

    def test_anonymous_profile_has_public_cache_headers(self):
        response = self.client.get(reverse('profile_detail'))
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        cache = response['Cache-Control']
        self.assertIn('public', cache)
        self.assertIn('max-age=0', cache)
        self.assertIn('must-revalidate', cache)
        self.assertNotIn('private', cache)

    def test_authenticated_profile_has_private_no_cache_headers(self):
        self.client.force_authenticate(user=self.owner)
        response = self.client.get(reverse('profile_detail'))
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        cache = response['Cache-Control']
        self.assertIn('private', cache)
        self.assertIn('no-cache', cache)
        self.assertNotIn('max-age=0', cache)

    def test_authorization_bearer_never_gets_public_cache_on_profile(self):
        token = str(AccessToken.for_user(self.owner))
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')
        response = self.client.get(reverse('profile_detail'))
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        cache = response['Cache-Control']
        self.assertIn('private', cache)
        self.assertIn('no-cache', cache)
        self.assertNotIn('max-age=0', cache)

    def test_anonymous_profile_excludes_dashboard_only_fields(self):
        response = self.client.get(reverse('profile_detail'))
        payload = response.data
        self.assertNotIn('clear_avatar', payload)
        self.assertNotIn('clear_resume', payload)
        self.assertIn('full_name', payload)


class ProfileEtagFreshnessTests(APITestCase):
    def test_etag_changes_when_avatar_cleared(self):
        from django.core.files.uploadedfile import SimpleUploadedFile

        tiny = SimpleUploadedFile(
            'a.png',
            (
                b'\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01'
                b'\x00\x00\x00\x01\x08\x02\x00\x00\x00\x90wS\xde\x00\x00\x00\x0cIDATx'
                b'\x9cc\xf8\x0f\x00\x01\x01\x01\x00\x18\xdd\x8d\xb4\x00\x00\x00\x00IEND\xaeB`\x82'
            ),
            content_type='image/png',
        )
        profile = Profile.objects.create(
            singleton_id=1,
            full_name='A',
            headline='B',
            bio='C',
            email='a@b.com',
            phone='',
            location='',
            avatar=tiny,
        )
        first = self.client.get(reverse('profile_bootstrap'))
        etag_with_avatar = first['ETag']

        profile.avatar.delete(save=False)
        profile.avatar = None
        profile.save()

        second = self.client.get(reverse('profile_bootstrap'))
        self.assertNotEqual(second['ETag'], etag_with_avatar)
        self.assertIsNone(second.data['avatar_lcp_url'])

        stale = self.client.get(
            reverse('profile_bootstrap'),
            HTTP_IF_NONE_MATCH=etag_with_avatar,
        )
        self.assertEqual(stale.status_code, status.HTTP_200_OK)