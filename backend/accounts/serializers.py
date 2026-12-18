from django.contrib.auth import get_user_model
from django.contrib.auth.models import update_last_login
from django.contrib.auth.password_validation import validate_password
from django.db import transaction
from rest_framework import serializers
from rest_framework.exceptions import AuthenticationFailed
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from rest_framework_simplejwt.settings import api_settings

User = get_user_model()


class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    """
    SPEC §4: {username, password} → {access, refresh, user: {id, username, email}}.
    Generic 401 error message without username enumeration.
    Enforces that only superuser can log in as owner.
    """
    default_error_messages = {
        'no_active_account': 'Invalid username or password.'
    }

    def validate(self, attrs):
        # Authenticate only (no JWT) until superuser check passes.
        data = super(TokenObtainPairSerializer, self).validate(attrs)

        if not self.user.is_superuser:
            raise AuthenticationFailed('Invalid username or password.')

        refresh = self.get_token(self.user)
        data['refresh'] = str(refresh)
        data['access'] = str(refresh.access_token)

        if api_settings.UPDATE_LAST_LOGIN:
            update_last_login(None, self.user)

        data['user'] = {
            'id': self.user.id,
            'username': self.user.username,
            'email': self.user.email,
            'is_superuser': self.user.is_superuser,
        }
        return data


class UserSerializer(serializers.ModelSerializer):
    """
    Serializes owner information for session restoration via /api/auth/me/.
    """
    class Meta:
        model = User
        fields = ('id', 'username', 'email', 'is_superuser')
        read_only_fields = fields


class OwnerAccountUpdateSerializer(serializers.ModelSerializer):
    """Owner may update login email only; username and privileges are read-only."""

    email = serializers.EmailField()

    class Meta:
        model = User
        fields = ('email',)


class ChangePasswordSerializer(serializers.Serializer):
    """
    SPEC §4: Owner change password endpoint.
    Verifies old password and validates new password strength.
    """
    old_password = serializers.CharField(required=True, write_only=True)
    new_password = serializers.CharField(required=True, write_only=True)

    def validate_old_password(self, value):
        user = self.context['request'].user
        if not user.check_password(value):
            raise serializers.ValidationError("Incorrect current password.")
        return value

    def validate_new_password(self, value):
        user = self.context['request'].user
        validate_password(value, user=user)
        return value

    def save(self, **kwargs):
        from accounts.token_blacklist import TokenRevocationError, blacklist_all_tokens_for_user

        user = self.context['request'].user
        new_password = self.validated_data['new_password']

        try:
            with transaction.atomic():
                user.set_password(new_password)
                user.save(update_fields=['password'])
                blacklist_all_tokens_for_user(user)
        except TokenRevocationError:
            raise serializers.ValidationError(
                'Could not revoke existing sessions. Your password was not changed. Try again.'
            )

        return user
