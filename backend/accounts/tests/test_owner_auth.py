from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from accounts.token_blacklist import TokenRevocationError

UserModel = get_user_model()


class OwnerAuthIntegrationTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.owner_password = 'Owner-Secure-Pass-1'
        cls.owner = UserModel.objects.create_superuser(
            'django_owner',
            'owner@example.com',
            cls.owner_password,
        )
        cls.regular = UserModel.objects.create_user(
            'regular_user',
            'regular@example.com',
            'Regular-Pass-123',
        )

    def setUp(self):
        self.owner.refresh_from_db()
        self.owner.set_password(self.owner_password)
        self.owner.email = 'owner@example.com'
        self.owner.save()

    def _login(self, username, password):
        return self.client.post(
            reverse('auth_login'),
            {'username': username, 'password': password},
            format='json',
        )

    def test_superuser_login_returns_tokens(self):
        response = self._login('django_owner', self.owner_password)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('access', response.data)
        self.assertIn('refresh', response.data)
        self.assertTrue(response.data['user']['is_superuser'])
        self.assertNotIn('password', response.data)

    def test_non_superuser_login_rejected(self):
        response = self._login('regular_user', 'Regular-Pass-123')
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertNotIn('access', response.data)
        self.assertNotIn('refresh', response.data)

    def test_me_requires_authentication(self):
        response = self.client.get(reverse('auth_me'))
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_me_requires_superuser(self):
        self.client.force_authenticate(user=self.regular)
        response = self.client.get(reverse('auth_me'))
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_me_returns_owner_profile(self):
        self.client.force_authenticate(user=self.owner)
        response = self.client.get(reverse('auth_me'))
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['username'], 'django_owner')
        self.assertEqual(response.data['email'], 'owner@example.com')

    def test_patch_account_email(self):
        self.client.force_authenticate(user=self.owner)
        response = self.client.patch(
            reverse('auth_me'),
            {'email': 'updated@example.com'},
            format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.owner.refresh_from_db()
        self.assertEqual(self.owner.email, 'updated@example.com')

    def test_patch_account_email_rejects_invalid_format(self):
        self.client.force_authenticate(user=self.owner)
        response = self.client.patch(
            reverse('auth_me'),
            {'email': 'not-an-email'},
            format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('email', response.data)

    def test_patch_me_anonymous_rejected(self):
        response = self.client.patch(
            reverse('auth_me'),
            {'email': 'any@example.com'},
            format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_patch_me_non_superuser_rejected(self):
        self.client.force_authenticate(user=self.regular)
        response = self.client.patch(
            reverse('auth_me'),
            {'email': 'any@example.com'},
            format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_change_password_anonymous_rejected(self):
        response = self.client.post(
            reverse('auth_change_password'),
            {'old_password': 'x', 'new_password': 'New-Owner-Pass-456!'},
            format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_change_password_non_superuser_rejected(self):
        self.client.force_authenticate(user=self.regular)
        response = self.client.post(
            reverse('auth_change_password'),
            {
                'old_password': 'Regular-Pass-123',
                'new_password': 'New-Owner-Pass-456!',
            },
            format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_change_password_with_valid_current_password(self):
        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            reverse('auth_change_password'),
            {
                'old_password': self.owner_password,
                'new_password': 'New-Owner-Pass-456!',
            },
            format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.owner.refresh_from_db()
        self.assertTrue(self.owner.check_password('New-Owner-Pass-456!'))

    def test_change_password_with_invalid_current_password(self):
        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            reverse('auth_change_password'),
            {
                'old_password': 'wrong-password',
                'new_password': 'New-Owner-Pass-456!',
            },
            format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('old_password', response.data)

    def test_change_password_validates_new_password_strength(self):
        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            reverse('auth_change_password'),
            {
                'old_password': self.owner_password,
                'new_password': '123',
            },
            format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('new_password', response.data)

    def test_login_with_new_password_after_change(self):
        self.client.force_authenticate(user=self.owner)
        self.client.post(
            reverse('auth_change_password'),
            {
                'old_password': self.owner_password,
                'new_password': 'New-Owner-Pass-456!',
            },
            format='json',
        )
        self.client.logout()

        old_login = self._login('django_owner', self.owner_password)
        self.assertEqual(old_login.status_code, status.HTTP_401_UNAUTHORIZED)

        new_login = self._login('django_owner', 'New-Owner-Pass-456!')
        self.assertEqual(new_login.status_code, status.HTTP_200_OK)

    def test_change_password_blacklists_existing_refresh_token(self):
        login = self._login('django_owner', self.owner_password)
        refresh = login.data['refresh']

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {login.data['access']}")
        self.client.post(
            reverse('auth_change_password'),
            {
                'old_password': self.owner_password,
                'new_password': 'New-Owner-Pass-456!',
            },
            format='json',
        )

        refresh_response = self.client.post(
            reverse('auth_refresh'),
            {'refresh': refresh},
            format='json',
        )
        self.assertEqual(refresh_response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_dashboard_stats_rejects_anonymous(self):
        response = self.client.get('/api/dashboard/stats/')
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    @patch('accounts.token_blacklist.blacklist_all_tokens_for_user')
    def test_change_password_rolls_back_when_revocation_fails(self, mock_blacklist):
        mock_blacklist.side_effect = TokenRevocationError('Failed to revoke outstanding sessions.')

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            reverse('auth_change_password'),
            {
                'old_password': self.owner_password,
                'new_password': 'New-Owner-Pass-456!',
            },
            format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.owner.refresh_from_db()
        self.assertTrue(self.owner.check_password(self.owner_password))
        self.assertFalse(self.owner.check_password('New-Owner-Pass-456!'))