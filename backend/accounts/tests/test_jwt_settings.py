from datetime import timedelta

from django.conf import settings
from django.test import SimpleTestCase


class JwtSettingsTests(SimpleTestCase):
    def test_access_token_lifetime_is_five_minutes(self):
        self.assertEqual(
            settings.SIMPLE_JWT['ACCESS_TOKEN_LIFETIME'],
            timedelta(minutes=5),
        )

    def test_refresh_token_lifetime_unchanged(self):
        self.assertEqual(
            settings.SIMPLE_JWT['REFRESH_TOKEN_LIFETIME'],
            timedelta(days=7),
        )

    def test_refresh_rotation_and_blacklist_enabled(self):
        self.assertTrue(settings.SIMPLE_JWT['ROTATE_REFRESH_TOKENS'])
        self.assertTrue(settings.SIMPLE_JWT['BLACKLIST_AFTER_ROTATION'])