from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework import status
from rest_framework.request import Request
from rest_framework.test import APIRequestFactory, APITestCase

from portfolio.models import Project, ProjectImage
from portfolio.serializers import ProjectSerializer

User = get_user_model()


def _png_file(name='shot.png'):
    from io import BytesIO

    from PIL import Image

    buffer = BytesIO()
    Image.new('RGB', (8, 8), color=(40, 80, 120)).save(buffer, format='PNG')
    return SimpleUploadedFile(name, buffer.getvalue(), content_type='image/png')


def _project_payload(**extra):
    base = {
        'title': extra.pop('title', 'Screenshot Test Project'),
        'summary': 'S' * 20,
        'description': 'Description body',
        'github_url': 'https://github.com/example/repo',
    }
    base.update(extra)
    return base


class ProjectScreenshotAPITests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.owner = User.objects.create_superuser('shot_owner', 'shots@example.com', 'Shot-Owner-Pass-1!')

    def setUp(self):
        self.client.force_authenticate(user=self.owner)

    def _create_via_api(self, additional_count=0, title='API Project'):
        payload = _project_payload(title=title)
        payload['cover_image'] = _png_file('cover.png')
        if additional_count > 0:
            shots = [_png_file(f'shot-{index}.png') for index in range(additional_count)]
            payload['screenshot_files'] = shots[0] if additional_count == 1 else shots
        return self.client.post('/api/projects/', payload, format='multipart')

    def test_create_cover_only_succeeds(self):
        response = self._create_via_api(0)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED, response.data)
        self.assertEqual(len(response.data['screenshots']), 0)
        self.assertTrue(response.data['cover_image'])

    def test_create_cover_plus_four_additional_succeeds(self):
        response = self._create_via_api(4, title='Four Additional')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED, response.data)
        self.assertEqual(len(response.data['screenshots']), 4)

    def test_create_without_cover_rejected(self):
        payload = _project_payload(title='No Cover')
        response = self.client.post('/api/projects/', payload, format='multipart')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_create_with_five_additional_rejected(self):
        response = self._create_via_api(5, title='Too Many Additional')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_update_can_remove_all_additional_images(self):
        create = self._create_via_api(2, title='Two Additional')
        slug = create.data['slug']
        shot_ids = [s['id'] for s in create.data['screenshots']]
        response = self.client.patch(
            f'/api/projects/{slug}/',
            {'remove_screenshot_ids': ','.join(str(i) for i in shot_ids)},
            format='multipart',
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data['screenshots']), 0)
        self.assertTrue(response.data['cover_image'])

    def test_cover_replace_preserves_additional_images(self):
        create = self._create_via_api(2, title='Keep Additional')
        slug = create.data['slug']
        shot_ids = [s['id'] for s in create.data['screenshots']]
        response = self.client.patch(
            f'/api/projects/{slug}/',
            {'cover_image': _png_file('new-cover.png')},
            format='multipart',
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        kept = [row['id'] for row in response.data['screenshots']]
        self.assertEqual(set(kept), set(shot_ids))

    def test_unrelated_patch_preserves_existing_screenshots(self):
        create = self._create_via_api(1, title='Preserve Shots')
        slug = create.data['slug']
        shot_id = create.data['screenshots'][0]['id']
        response = self.client.patch(
            f'/api/projects/{slug}/',
            {'summary': 'Updated summary text here'},
            format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data['screenshots']), 1)
        self.assertEqual(response.data['screenshots'][0]['id'], shot_id)

    def test_reorder_screenshots_via_screenshot_order(self):
        create = self._create_via_api(2, title='Reorder Shots')
        slug = create.data['slug']
        ids = [row['id'] for row in create.data['screenshots']]
        reversed_order = ','.join(str(pk) for pk in reversed(ids))
        response = self.client.patch(
            f'/api/projects/{slug}/',
            {'screenshot_order': reversed_order},
            format='multipart',
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        returned_ids = [row['id'] for row in response.data['screenshots']]
        self.assertEqual(returned_ids, list(reversed(ids)))

    def test_screenshot_order_in_response(self):
        create = self._create_via_api(3, title='Ordered Shots')
        orders = [row['display_order'] for row in create.data['screenshots']]
        self.assertEqual(orders, sorted(orders))

    def test_project_delete_removes_screenshot_rows(self):
        create = self._create_via_api(1, title='Delete Me')
        project_id = create.data['id']
        self.assertEqual(ProjectImage.objects.filter(project_id=project_id).count(), 1)
        self.client.delete(f"/api/projects/{create.data['slug']}/")
        self.assertFalse(ProjectImage.objects.filter(project_id=project_id).exists())

    def test_remove_screenshot_deletes_storage_file(self):
        from django.core.files.storage import default_storage

        create = self._create_via_api(2, title='Remove Shot')
        slug = create.data['slug']
        shot_ids = [row['id'] for row in create.data['screenshots']]
        stored_names = {
            row.pk: row.image.name
            for row in ProjectImage.objects.filter(id__in=shot_ids)
        }
        for name in stored_names.values():
            self.assertTrue(default_storage.exists(name))

        remove_id = shot_ids[0]
        keep_id = shot_ids[1]
        response = self.client.patch(
            f'/api/projects/{slug}/',
            {'remove_screenshot_ids': str(remove_id)},
            format='multipart',
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertFalse(default_storage.exists(stored_names[remove_id]))
        self.assertTrue(default_storage.exists(stored_names[keep_id]))
        self.assertTrue(ProjectImage.objects.filter(id=keep_id).exists())


class ProjectScreenshotLegacyPublicTests(APITestCase):
    def test_legacy_project_without_cover_in_public_list(self):
        Project.objects.create(
            title='Legacy Public No Cover',
            summary='S' * 20,
            description='Description body',
            github_url='https://github.com/example/legacy-public',
            cover_image='',
        )
        self.client.logout()
        response = self.client.get('/api/projects/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        row = next(
            (item for item in response.data['results'] if item['title'] == 'Legacy Public No Cover'),
            None,
        )
        self.assertIsNotNone(row)
        self.assertEqual(row['screenshots'], [])
        self.assertFalse(row.get('cover_image'))


class ProjectScreenshotSerializerTests(APITestCase):
    def test_legacy_project_without_cover_can_patch_unrelated_fields(self):
        project = Project(
            title='No Cover Legacy',
            summary='S' * 12,
            description='D',
            github_url='https://github.com/example/no-cover',
        )
        project.cover_image = ''
        project.save()
        factory = APIRequestFactory()
        django_request = factory.patch(
            '/api/projects/no-cover-legacy/',
            {'summary': 'Updated summary ok'},
            format='json',
        )
        request = Request(django_request)
        serializer = ProjectSerializer(
            project,
            data={'summary': 'Updated summary ok'},
            partial=True,
            context={'request': request},
        )
        self.assertTrue(serializer.is_valid(), serializer.errors)
        serializer.save()
        project.refresh_from_db()
        self.assertEqual(project.summary, 'Updated summary ok')

    def test_legacy_project_without_screenshots_can_patch_cover_with_request_context(self):
        project = Project.objects.create(
            title='Legacy',
            summary='S' * 12,
            description='D',
            cover_image=_png_file('legacy-cover.png'),
            github_url='https://github.com/example/legacy',
        )
        factory = APIRequestFactory()
        django_request = factory.patch('/api/projects/legacy/', {'summary': 'New summary text ok'}, format='json')
        request = Request(django_request)
        serializer = ProjectSerializer(
            project,
            data={'summary': 'New summary text ok'},
            partial=True,
            context={'request': request},
        )
        self.assertTrue(serializer.is_valid(), serializer.errors)
        serializer.save()
        project.refresh_from_db()
        self.assertEqual(project.summary, 'New summary text ok')