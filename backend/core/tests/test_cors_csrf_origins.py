from django.conf import settings
from django.test import Client, SimpleTestCase

PRODUCTION_ORIGIN = 'https://yasinnn.vercel.app'


class CorsCsrfOriginSettingsTests(SimpleTestCase):
    def test_cors_includes_production_origin(self):
        self.assertIn(PRODUCTION_ORIGIN, settings.CORS_ALLOWED_ORIGINS)

    def test_cors_preserves_local_dev_origins(self):
        for origin in (
            'http://localhost:5173',
            'http://127.0.0.1:5173',
            'http://localhost:5174',
            'http://127.0.0.1:5174',
            'http://localhost:3000',
            'http://127.0.0.1:3000',
        ):
            with self.subTest(origin=origin):
                self.assertIn(origin, settings.CORS_ALLOWED_ORIGINS)

    def test_cors_allow_all_origins_disabled(self):
        self.assertFalse(settings.CORS_ALLOW_ALL_ORIGINS)

    def test_csrf_trusted_includes_production_origin(self):
        self.assertIn(PRODUCTION_ORIGIN, settings.CSRF_TRUSTED_ORIGINS)

    def test_csrf_trusted_preserves_local_dev_origins(self):
        self.assertIn('http://localhost:5173', settings.CSRF_TRUSTED_ORIGINS)
        self.assertIn('http://127.0.0.1:5173', settings.CSRF_TRUSTED_ORIGINS)

    def test_cors_middleware_before_common_middleware(self):
        middleware = settings.MIDDLEWARE
        cors_index = middleware.index('corsheaders.middleware.CorsMiddleware')
        common_index = middleware.index('django.middleware.common.CommonMiddleware')
        self.assertLess(cors_index, common_index)


class CorsPreflightProductionOriginTests(SimpleTestCase):
    def test_options_preflight_allows_production_origin(self):
        client = Client()
        response = client.options(
            '/api/token/',
            HTTP_ORIGIN=PRODUCTION_ORIGIN,
            HTTP_ACCESS_CONTROL_REQUEST_METHOD='POST',
        )
        self.assertEqual(response.get('Access-Control-Allow-Origin'), PRODUCTION_ORIGIN)