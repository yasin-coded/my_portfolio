import os
import shutil
import tempfile
from unittest.mock import patch

from django.conf import settings
from django.core.management import call_command, execute_from_command_line, get_commands, load_command_class
from django.test import TestCase, override_settings


CLOUDINARY_SETTINGS = {
    'CLOUDINARY_STORAGE': {
        'CLOUD_NAME': 'test-cloud',
        'API_KEY': 'test-key',
        'API_SECRET': 'test-secret',
    },
    'STATICFILES_STORAGE': 'whitenoise.storage.CompressedStaticFilesStorage',
    'STORAGES': {
        'default': {
            'BACKEND': 'core.storage.ExtensionAwareMediaCloudinaryStorage',
        },
        'staticfiles': {
            'BACKEND': 'whitenoise.storage.CompressedStaticFilesStorage',
        },
    },
}


def _installed_apps_with_cloudinary():
    """Same order as production settings (core before cloudinary_storage)."""
    if 'cloudinary_storage' in settings.INSTALLED_APPS:
        return list(settings.INSTALLED_APPS)
    cloudinary_apps = ['cloudinary_storage', 'cloudinary']
    without = [app for app in settings.INSTALLED_APPS if app not in cloudinary_apps]
    core_index = without.index('core.apps.CoreConfig')
    return (
        without[: core_index + 1]
        + cloudinary_apps
        + without[core_index + 1 :]
    )


class CollectstaticEntrypointTests(TestCase):
    """manage.py collectstatic must use core (Django stock), not cloudinary_storage."""

    def test_collectstatic_command_registered_from_core(self):
        self.assertEqual(get_commands().get('collectstatic'), 'core')
        command_class = load_command_class('core', 'collectstatic')
        self.assertEqual(
            command_class.__module__,
            'django.contrib.staticfiles.management.commands.collectstatic',
        )


class CollectstaticCloudinaryCompatTests(TestCase):
    """Regression: collectstatic with Cloudinary media apps and WhiteNoise static files."""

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

    def test_settings_expose_staticfiles_storage_for_cloudinary_command(self):
        self.assertEqual(
            settings.STATICFILES_STORAGE,
            settings.STORAGES['staticfiles']['BACKEND'],
        )
        self.assertNotIn('cloudinary', settings.STATICFILES_STORAGE)

    def test_cloudinary_collectstatic_command_reads_staticfiles_storage(self):
        """Exercise cloudinary_storage collectstatic copy_file guard (Render failure path)."""
        from cloudinary_storage.management.commands.collectstatic import Command
        from django.contrib.staticfiles.storage import staticfiles_storage

        with override_settings(
            **CLOUDINARY_SETTINGS,
            INSTALLED_APPS=_installed_apps_with_cloudinary(),
        ):
            command = Command()
            command.upload_unhashed_files = False
            # Returns None without uploading when WhiteNoise is static backend (not Cloudinary).
            command.copy_file('admin/css/base.css', 'admin/css/base.css', staticfiles_storage)

    def test_collectstatic_whitenoise_with_cloudinary_media_apps(self):
        static_root = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, static_root, ignore_errors=True)

        settings_patch = {
            **CLOUDINARY_SETTINGS,
            'INSTALLED_APPS': _installed_apps_with_cloudinary(),
            'STATIC_ROOT': static_root,
        }

        upload_calls = []

        def track_upload(*args, **kwargs):
            upload_calls.append(1)
            raise AssertionError('static collectstatic must not call cloudinary.uploader.upload')

        with override_settings(**settings_patch):
            with patch(
                'cloudinary_storage.storage.cloudinary.uploader.upload',
                side_effect=track_upload,
            ):
                execute_from_command_line(['manage.py', 'collectstatic', '--noinput'])

            collected = []
            for root, _, files in os.walk(static_root):
                for name in files:
                    collected.append(os.path.join(root, name))
            compressed = [path for path in collected if path.endswith('.gz') or path.endswith('.br')]

            self.assertGreater(len(collected), 50)
            self.assertGreater(len(compressed), 1)
            self.assertEqual(upload_calls, [])
            self.assertEqual(get_commands().get('collectstatic'), 'core')
            self.assertIn('cloudinary', settings.STORAGES['default']['BACKEND'].lower())

    def test_collectstatic_whitenoise_local_media_settings(self):
        if settings._CLOUDINARY_CONFIGURED:
            self.skipTest('Host has Cloudinary env; filesystem fallback covered in settings unit logic.')

        static_root = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, static_root, ignore_errors=True)

        with override_settings(STATIC_ROOT=static_root):
            call_command('collectstatic', '--noinput', verbosity=0)
            self.assertEqual(
                settings.STORAGES['default']['BACKEND'],
                'django.core.files.storage.FileSystemStorage',
            )

        self.assertTrue(os.path.isdir(static_root))