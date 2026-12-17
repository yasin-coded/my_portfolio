from django.test import Client, SimpleTestCase
from django.urls import reverse


class DjangoAdminUrlTests(SimpleTestCase):
    def test_admin_index_resolves_to_django_controls(self):
        self.assertEqual(reverse('admin:index'), '/django-controls/')

    def test_django_controls_login_is_reachable(self):
        response = Client().get('/django-controls/login/')
        self.assertIn(response.status_code, (200, 302))

    def test_legacy_admin_path_not_mounted(self):
        response = Client().get('/admin/login/')
        self.assertEqual(response.status_code, 404)