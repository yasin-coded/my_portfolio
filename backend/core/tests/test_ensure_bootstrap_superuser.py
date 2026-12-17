import os
from io import StringIO

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.test import TestCase, override_settings

_ENV = {
    'BOOTSTRAP_SUPERUSER_USERNAME': 'bootstrap_owner',
    'BOOTSTRAP_SUPERUSER_EMAIL': 'owner@example.com',
    'BOOTSTRAP_SUPERUSER_PASSWORD': 'Strong-Pass-123!',
}


class EnsureBootstrapSuperuserTests(TestCase):
    def setUp(self):
        self._saved = {key: os.environ.get(key) for key in _ENV}

    def tearDown(self):
        for key, value in self._saved.items():
            if value is None:
                os.environ.pop(key, None)
            else:
                os.environ[key] = value

    def _set_bootstrap_env(self):
        os.environ.update(_ENV)

    @override_settings(DEBUG=True)
    def test_no_op_when_debug_true(self):
        self._set_bootstrap_env()
        out = StringIO()
        call_command('ensure_bootstrap_superuser', stdout=out)
        self.assertFalse(get_user_model().objects.filter(username=_ENV['BOOTSTRAP_SUPERUSER_USERNAME']).exists())
        self.assertEqual(os.environ.get('BOOTSTRAP_SUPERUSER_PASSWORD'), _ENV['BOOTSTRAP_SUPERUSER_PASSWORD'])

    @override_settings(DEBUG=False)
    def test_no_op_when_env_incomplete(self):
        os.environ.pop('BOOTSTRAP_SUPERUSER_PASSWORD', None)
        out = StringIO()
        call_command('ensure_bootstrap_superuser', stdout=out)
        self.assertEqual(out.getvalue().strip(), '')

    @override_settings(DEBUG=False)
    def test_creates_superuser_and_clears_env(self):
        self._set_bootstrap_env()
        out = StringIO()
        call_command('ensure_bootstrap_superuser', stdout=out)

        user = get_user_model().objects.get(username='bootstrap_owner')
        self.assertTrue(user.is_superuser)
        self.assertTrue(user.check_password(_ENV['BOOTSTRAP_SUPERUSER_PASSWORD']))
        self.assertNotIn('password', out.getvalue().lower())

        for key in _ENV:
            self.assertNotIn(key, os.environ)

    @override_settings(DEBUG=False)
    def test_skips_existing_user_without_password_change(self):
        User = get_user_model()
        User.objects.create_superuser('bootstrap_owner', 'old@example.com', 'Original-Secret-1')

        self._set_bootstrap_env()
        out = StringIO()
        call_command('ensure_bootstrap_superuser', stdout=out)

        user = User.objects.get(username='bootstrap_owner')
        self.assertTrue(user.check_password('Original-Secret-1'))
        self.assertFalse(user.check_password(_ENV['BOOTSTRAP_SUPERUSER_PASSWORD']))
        self.assertIn('already exists', out.getvalue())

        for key in _ENV:
            self.assertNotIn(key, os.environ)