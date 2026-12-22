from django.core.files.uploadedfile import SimpleUploadedFile
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from portfolio.models import Project

_TINY_PNG = SimpleUploadedFile(
    'cover.png',
    (
        b'\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01'
        b'\x00\x00\x00\x01\x08\x02\x00\x00\x00\x90wS\xde\x00\x00\x00\x0cIDATx'
        b'\x9cc\xf8\x0f\x00\x01\x01\x01\x00\x18\xdd\x8d\xb4\x00\x00\x00\x00IEND\xaeB`\x82'
    ),
    content_type='image/png',
)


class ProjectTaxonomyTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        Project.objects.create(
            title='Web One',
            slug='web-one',
            summary='A' * 20,
            description='Desc',
            category='WEB',
            cover_image=_TINY_PNG,
        )
        Project.objects.create(
            title='Api One',
            slug='api-one',
            summary='B' * 20,
            description='Desc',
            category='API',
            cover_image=_TINY_PNG,
        )

    def test_meta_returns_total_and_category_counts(self):
        response = self.client.get(reverse('project-taxonomy'))
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['total'], 2)
        counts = response.data['count_by_category']
        self.assertEqual(counts['WEB'], 1)
        self.assertEqual(counts['API'], 1)
        self.assertEqual(counts['MOBILE'], 0)

    def test_meta_is_public_cache_for_anonymous(self):
        response = self.client.get(reverse('project-taxonomy'))
        self.assertIn('public', response['Cache-Control'])
        self.assertIn('max-age=60', response['Cache-Control'])