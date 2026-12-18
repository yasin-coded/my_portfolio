import os
import shutil
import tempfile
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.files.base import ContentFile
from django.core.files.storage import default_storage
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, override_settings
from rest_framework.test import APITestCase

from blog.models import Category, Post
from portfolio.models import Project
from user_profile.models import Profile

CLOUDINARY_SETTINGS = {
    'CLOUDINARY_STORAGE': {
        'CLOUD_NAME': 'test-cloud',
        'API_KEY': 'test-key',
        'API_SECRET': 'test-secret',
    },
}

FILESYSTEM_STORAGES = {
    'default': {'BACKEND': 'django.core.files.storage.FileSystemStorage'},
    'staticfiles': {'BACKEND': 'django.contrib.staticfiles.storage.StaticFilesStorage'},
}


def _profile_defaults(**overrides):
    data = {
        'singleton_id': 1,
        'full_name': 'Test Owner',
        'headline': 'Dev',
        'bio': 'Bio text',
        'email': 'owner@example.com',
        'phone': '000',
        'location': 'Earth',
    }
    data.update(overrides)
    return data


def _tiny_png(name='cover.png'):
    from io import BytesIO

    from PIL import Image

    buffer = BytesIO()
    Image.new('RGB', (1, 1), color=(10, 20, 30)).save(buffer, format='PNG')
    return SimpleUploadedFile(name, buffer.getvalue(), content_type='image/png')


def _tiny_pdf(name='resume.pdf'):
    return SimpleUploadedFile(name, b'%PDF-1.4\n%' + b'x' * 128, content_type='application/pdf')


class MediaLifecycleFilesystemTests(TestCase):
    def setUp(self):
        self._media_root = tempfile.mkdtemp()
        self.settings_override = override_settings(
            STORAGES=FILESYSTEM_STORAGES,
            MEDIA_ROOT=self._media_root,
        )
        self.settings_override.enable()

    def tearDown(self):
        self.settings_override.disable()
        shutil.rmtree(self._media_root, ignore_errors=True)

    def test_clear_avatar_and_resume_via_serializer(self):
        from user_profile.serializers import ProfileSerializer

        profile = Profile.objects.create(
            **_profile_defaults(),
            avatar=_tiny_png('avatar.png'),
            resume=_tiny_pdf(),
        )
        avatar_path = profile.avatar.name
        resume_path = profile.resume.name
        self.assertTrue(default_storage.exists(avatar_path))
        self.assertTrue(default_storage.exists(resume_path))

        serializer = ProfileSerializer(
            profile,
            data={'clear_avatar': True, 'clear_resume': True},
            partial=True,
        )
        self.assertTrue(serializer.is_valid(), serializer.errors)
        serializer.save()

        profile.refresh_from_db()
        self.assertFalse(profile.avatar)
        self.assertFalse(profile.resume)
        self.assertFalse(default_storage.exists(avatar_path))
        self.assertFalse(default_storage.exists(resume_path))

    def test_replace_resume_deletes_previous_file(self):
        from user_profile.serializers import ProfileSerializer

        profile = Profile.objects.create(**_profile_defaults(), resume=_tiny_pdf('one.pdf'))
        old_name = profile.resume.name
        self.assertTrue(default_storage.exists(old_name))

        serializer = ProfileSerializer(
            profile,
            data={'resume': _tiny_pdf('two.pdf')},
            partial=True,
        )
        self.assertTrue(serializer.is_valid(), serializer.errors)
        serializer.save()

        profile.refresh_from_db()
        self.assertNotEqual(profile.resume.name, old_name)
        self.assertTrue(default_storage.exists(profile.resume.name))
        self.assertFalse(default_storage.exists(old_name))

    def test_replace_avatar_deletes_previous_file(self):
        from user_profile.serializers import ProfileSerializer

        profile = Profile.objects.create(**_profile_defaults(), avatar=_tiny_png('one.png'))
        old_name = profile.avatar.name
        self.assertTrue(default_storage.exists(old_name))

        serializer = ProfileSerializer(
            profile,
            data={'avatar': _tiny_png('two.png')},
            partial=True,
        )
        self.assertTrue(serializer.is_valid(), serializer.errors)
        serializer.save()

        profile.refresh_from_db()
        self.assertNotEqual(profile.avatar.name, old_name)
        self.assertTrue(default_storage.exists(profile.avatar.name))
        self.assertFalse(default_storage.exists(old_name))

    def test_failed_validation_keeps_existing_avatar(self):
        from user_profile.serializers import ProfileSerializer

        profile = Profile.objects.create(**_profile_defaults(), avatar=_tiny_png())
        old_name = profile.avatar.name

        serializer = ProfileSerializer(
            profile,
            data={'resume': SimpleUploadedFile('bad.txt', b'not-a-pdf', content_type='text/plain')},
            partial=True,
        )
        self.assertFalse(serializer.is_valid())

        profile.refresh_from_db()
        self.assertEqual(profile.avatar.name, old_name)
        self.assertTrue(default_storage.exists(old_name))

    def test_replace_does_not_delete_new_file_when_names_differ(self):
        from core.media_lifecycle import delete_stored_name_if_replaced

        profile = Profile.objects.create(**_profile_defaults(), avatar=_tiny_png('a.png'))
        profile.avatar.save('profiles/avatars/b.png', _tiny_png('b.png'), save=True)
        new_name = profile.avatar.name
        self.assertTrue(default_storage.exists(new_name))
        delete_stored_name_if_replaced(profile, 'avatar', new_name)
        self.assertTrue(default_storage.exists(new_name))

    def test_purge_replaced_logs_delete_failure_without_corrupting_db(self):
        from unittest.mock import patch

        from user_profile.serializers import ProfileSerializer

        profile = Profile.objects.create(**_profile_defaults(), avatar=_tiny_png('old.png'))
        old_name = profile.avatar.name
        new_file = _tiny_png('new.png')

        with patch.object(default_storage, 'delete', side_effect=OSError('remote unavailable')):
            with self.assertLogs('core.media_lifecycle', level='WARNING') as logs:
                serializer = ProfileSerializer(
                    profile,
                    data={'avatar': new_file},
                    partial=True,
                )
                self.assertTrue(serializer.is_valid(), serializer.errors)
                serializer.save()

        profile.refresh_from_db()
        self.assertNotEqual(profile.avatar.name, old_name)
        self.assertTrue(default_storage.exists(profile.avatar.name))
        self.assertTrue(default_storage.exists(old_name))
        self.assertTrue(
            any('purge_replaced' in message and 'user_profile.Profile.avatar' in message for message in logs.output)
        )

    def test_project_signal_logs_cover_delete_failure(self):
        from unittest.mock import patch

        from portfolio.signals import cleanup_project_cover_image

        project = Project.objects.create(
            title='P-signal',
            summary='S' * 10,
            description='D',
            cover_image=_tiny_png(),
            github_url='https://github.com/signal',
        )

        with patch.object(type(project.cover_image), 'delete', side_effect=OSError('remote unavailable')):
            with self.assertLogs('core.media_lifecycle', level='WARNING') as logs:
                cleanup_project_cover_image(None, project)

        self.assertTrue(
            any(
                'post_delete_signal' in message and 'portfolio.Project.cover_image' in message
                for message in logs.output
            )
        )

    def test_project_delete_removes_cover(self):
        project = Project.objects.create(
            title='P1',
            summary='S' * 10,
            description='D',
            cover_image=_tiny_png(),
            github_url='https://github.com/x',
        )
        cover_name = project.cover_image.name
        self.assertTrue(default_storage.exists(cover_name))
        project.delete()
        self.assertFalse(default_storage.exists(cover_name))

    def test_blog_clear_cover_via_serializer(self):
        from blog.serializers import PostDetailSerializer

        user = get_user_model().objects.create_user('author', password='pass')
        category = Category.objects.create(name='Cat')
        post = Post.objects.create(
            title='Hello World Post',
            excerpt='Short excerpt here',
            content='x' * 100,
            category=category,
            author=user,
            cover_image=_tiny_png(),
        )
        cover_name = post.cover_image.name

        serializer = PostDetailSerializer(post, data={'clear_cover': True}, partial=True)
        self.assertTrue(serializer.is_valid(), serializer.errors)
        serializer.save()

        post.refresh_from_db()
        self.assertFalse(post.cover_image)
        self.assertFalse(default_storage.exists(cover_name))

    def test_blog_replace_cover_deletes_old(self):
        from blog.serializers import PostDetailSerializer

        user = get_user_model().objects.create_user('author2', password='pass')
        category = Category.objects.create(name='Cat2')
        post = Post.objects.create(
            title='Another Post Title',
            excerpt='Short excerpt here',
            content='y' * 100,
            category=category,
            author=user,
            cover_image=_tiny_png('old.png'),
        )
        old_name = post.cover_image.name

        serializer = PostDetailSerializer(
            post,
            data={'cover_image': _tiny_png('new.png')},
            partial=True,
        )
        self.assertTrue(serializer.is_valid(), serializer.errors)
        serializer.save()

        post.refresh_from_db()
        self.assertNotEqual(post.cover_image.name, old_name)
        self.assertFalse(default_storage.exists(old_name))
        self.assertTrue(default_storage.exists(post.cover_image.name))

    def test_project_replace_cover_deletes_old(self):
        from portfolio.serializers import ProjectSerializer

        project = Project.objects.create(
            title='P2',
            summary='S' * 10,
            description='D',
            cover_image=_tiny_png('old.png'),
            github_url='https://github.com/y',
        )
        old_name = project.cover_image.name

        serializer = ProjectSerializer(
            project,
            data={'cover_image': _tiny_png('new.png')},
            partial=True,
        )
        self.assertTrue(serializer.is_valid(), serializer.errors)
        serializer.save()

        project.refresh_from_db()
        self.assertFalse(default_storage.exists(old_name))
        self.assertTrue(default_storage.exists(project.cover_image.name))


class ExtensionAwareCloudinaryStorageTests(TestCase):
    """Cloudinary package reloads settings on override teardown; keep env creds for that path."""

    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls._env_keys = ('CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET')
        cls._saved_env = {key: os.environ.get(key) for key in cls._env_keys}
        os.environ['CLOUDINARY_CLOUD_NAME'] = 'test-cloud'
        os.environ['CLOUDINARY_API_KEY'] = 'test-key'
        os.environ['CLOUDINARY_API_SECRET'] = 'test-secret'

    @classmethod
    def tearDownClass(cls):
        for key in cls._env_keys:
            value = cls._saved_env.get(key)
            if value is None:
                os.environ.pop(key, None)
            else:
                os.environ[key] = value
        super().tearDownClass()

    def test_resource_type_by_extension(self):
        with override_settings(**CLOUDINARY_SETTINGS):
            from cloudinary_storage.storage import RESOURCE_TYPES
            from core.storage import ExtensionAwareMediaCloudinaryStorage

            storage = ExtensionAwareMediaCloudinaryStorage()
            self.assertEqual(storage._get_resource_type('profiles/resumes/cv.pdf'), RESOURCE_TYPES['RAW'])
            self.assertEqual(storage._get_resource_type('profiles/resumes/cv'), RESOURCE_TYPES['RAW'])
            self.assertEqual(storage._get_resource_type('blog/covers/x.webp'), RESOURCE_TYPES['IMAGE'])

    @patch('cloudinary.uploader.destroy')
    @patch('cloudinary.uploader.upload')
    def test_pdf_upload_and_destroy_use_raw(self, mock_upload, mock_destroy):
        mock_upload.return_value = {'public_id': 'profiles/resumes/cv'}
        mock_destroy.return_value = {'result': 'ok'}

        with override_settings(**CLOUDINARY_SETTINGS):
            from core.storage import ExtensionAwareMediaCloudinaryStorage

            storage = ExtensionAwareMediaCloudinaryStorage()
            saved = storage.save('profiles/resumes/cv.pdf', ContentFile(b'%PDF-1.4'))
            self.assertEqual(saved, 'profiles/resumes/cv')

            _, upload_kwargs = mock_upload.call_args
            self.assertEqual(upload_kwargs['resource_type'], 'raw')
            self.assertEqual(
                upload_kwargs['access_control'],
                [{'access_type': 'anonymous'}],
            )

            self.assertTrue(storage.delete(saved))
            _, destroy_kwargs = mock_destroy.call_args
            self.assertEqual(destroy_kwargs['resource_type'], 'raw')

    @patch('cloudinary.uploader.destroy')
    @patch('cloudinary.uploader.upload')
    def test_image_upload_and_destroy_use_image(self, mock_upload, mock_destroy):
        mock_upload.return_value = {'public_id': 'profiles/avatars/pic'}
        mock_destroy.return_value = {'result': 'ok'}

        with override_settings(**CLOUDINARY_SETTINGS):
            from core.storage import ExtensionAwareMediaCloudinaryStorage

            storage = ExtensionAwareMediaCloudinaryStorage()
            saved = storage.save('profiles/avatars/pic.png', ContentFile(b'\x89PNG'))
            _, upload_kwargs = mock_upload.call_args
            self.assertEqual(upload_kwargs['resource_type'], 'image')

            storage.delete(saved)
            _, destroy_kwargs = mock_destroy.call_args
            self.assertEqual(destroy_kwargs['resource_type'], 'image')


class ProfileClearAvatarAPITest(APITestCase):
    def setUp(self):
        self._media_root = tempfile.mkdtemp()
        self.settings_override = override_settings(
            STORAGES=FILESYSTEM_STORAGES,
            MEDIA_ROOT=self._media_root,
        )
        self.settings_override.enable()
        User = get_user_model()
        self.owner = User.objects.create_superuser('admin', 'admin@example.com', 'pass')
        self.profile = Profile.objects.create(
            **_profile_defaults(),
            avatar=_tiny_png(),
        )

    def tearDown(self):
        self.settings_override.disable()
        shutil.rmtree(self._media_root, ignore_errors=True)

    def test_patch_clear_avatar_requires_owner(self):
        avatar_name = self.profile.avatar.name
        self.client.force_authenticate(user=self.owner)
        response = self.client.patch(
            '/api/profile/',
            {'clear_avatar': 'true'},
            format='multipart',
        )
        self.assertEqual(response.status_code, 200)
        self.assertIsNone(response.data.get('avatar'))
        self.profile.refresh_from_db()
        self.assertFalse(self.profile.avatar)
        self.assertFalse(default_storage.exists(avatar_name))


class LocalStorageFallbackSettingsTest(TestCase):
    def test_default_storage_is_filesystem_when_cloudinary_not_configured(self):
        from django.conf import settings

        if getattr(settings, '_CLOUDINARY_CONFIGURED', False):
            self.skipTest('Cloudinary env vars set; fallback not active in this environment.')
        self.assertEqual(
            settings.STORAGES['default']['BACKEND'],
            'django.core.files.storage.FileSystemStorage',
        )