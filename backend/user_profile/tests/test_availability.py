from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APITestCase

from user_profile.models import Profile

User = get_user_model()


class ProfileAvailabilityAPITests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.owner = User.objects.create_superuser('avail_owner', 'a@example.com', 'Avail-Owner-Pass-1!')
        cls.regular = User.objects.create_user('regular', 'r@example.com', 'Regular-Pass-1!')

    def test_public_profile_includes_availability(self):
        response = self.client.get('/api/profile/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('is_available_for_hire', response.data)

    def test_new_profile_defaults_unavailable(self):
        Profile.objects.all().delete()
        profile = Profile.objects.create(
            singleton_id=1,
            full_name='',
            headline='',
            bio='',
            email='pending@example.com',
            phone='',
            location='',
        )
        self.assertFalse(profile.is_available_for_hire)

    def test_owner_can_toggle_availability(self):
        self.client.force_authenticate(user=self.owner)
        on = self.client.patch('/api/profile/', {'is_available_for_hire': True}, format='json')
        self.assertEqual(on.status_code, status.HTTP_200_OK)
        self.assertTrue(on.data['is_available_for_hire'])

        off = self.client.patch('/api/profile/', {'is_available_for_hire': False}, format='json')
        self.assertEqual(off.status_code, status.HTTP_200_OK)
        self.assertFalse(off.data['is_available_for_hire'])

    def test_non_owner_cannot_change_availability(self):
        self.client.force_authenticate(user=self.regular)
        response = self.client.patch('/api/profile/', {'is_available_for_hire': True}, format='json')
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)