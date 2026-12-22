from django.core.files.uploadedfile import SimpleUploadedFile
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from user_profile.models import Profile

_TINY_PNG = SimpleUploadedFile(
    'avatar.png',
    (
        b'\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01'
        b'\x00\x00\x00\x01\x08\x02\x00\x00\x00\x90wS\xde\x00\x00\x00\x0cIDATx'
        b'\x9cc\xf8\x0f\x00\x01\x01\x01\x00\x18\xdd\x8d\xb4\x00\x00\x00\x00IEND\xaeB`\x82'
    ),
    content_type='image/png',
)


class ProfileBootstrapTests(APITestCase):
    def test_bootstrap_empty_when_no_profile(self):
        Profile.objects.all().delete()
        response = self.client.get(reverse('profile_bootstrap'))
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIsNone(response.data['avatar_lcp_url'])

    def test_bootstrap_etag_304(self):
        profile = Profile.objects.create(
            singleton_id=1,
            full_name='A',
            headline='B',
            bio='C',
            email='a@b.com',
            phone='',
            location='',
        )
        first = self.client.get(reverse('profile_bootstrap'))
        etag = first['ETag']
        self.assertTrue(etag)
        second = self.client.get(
            reverse('profile_bootstrap'),
            HTTP_IF_NONE_MATCH=etag,
        )
        self.assertEqual(second.status_code, status.HTTP_304_NOT_MODIFIED)

        profile.avatar = _TINY_PNG
        profile.save()
        third = self.client.get(
            reverse('profile_bootstrap'),
            HTTP_IF_NONE_MATCH=etag,
        )
        self.assertEqual(third.status_code, status.HTTP_200_OK)
        self.assertNotEqual(third['ETag'], etag)