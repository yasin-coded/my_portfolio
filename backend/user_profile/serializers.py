import json

from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers
from user_profile.models import Profile
from core.utils import validate_image_file, validate_pdf_file


class ProfileSerializer(serializers.ModelSerializer):
    """
    SPEC B-2: Public single-object profile serializer.
    Includes avatar, resume (with absolute URLs B-23), social links, hero configs.
    Validates file sizes/formats per SPEC B-21.
    """
    clear_resume = serializers.BooleanField(write_only=True, required=False, default=False)

    class Meta:
        model = Profile
        fields = [
            'id',
            'full_name',
            'headline',
            'bio',
            'email',
            'phone',
            'location',
            'avatar',
            'resume',
            'github_url',
            'linkedin_url',
            'x_url',
            'facebook_url',
            'website_url',
            'leetcode_url',
            'codechef_url',
            'years_of_experience',
            'is_available_for_hire',
            'hero_pitch',
            'typed_roles',
            'logo_text',
            'created_at',
            'updated_at',
            'clear_resume',
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']

    def _coerce_bool(self, value):
        if isinstance(value, bool):
            return value
        if isinstance(value, str):
            return value.lower() in ('true', '1', 'yes', 'on')
        return bool(value)

    def validate_clear_resume(self, value):
        return self._coerce_bool(value)

    def validate_is_available_for_hire(self, value):
        return self._coerce_bool(value)

    def validate_typed_roles(self, value):
        if isinstance(value, str):
            try:
                value = json.loads(value)
            except json.JSONDecodeError as exc:
                raise serializers.ValidationError('typed_roles must be valid JSON.') from exc
        if not isinstance(value, list):
            raise serializers.ValidationError('typed_roles must be a list.')
        if not all(isinstance(item, str) for item in value):
            raise serializers.ValidationError('Each typed role must be a string.')
        return value

    def create(self, validated_data):
        validated_data.pop('clear_resume', None)
        return super().create(validated_data)

    def update(self, instance, validated_data):
        clear_resume = validated_data.pop('clear_resume', False)
        if clear_resume and instance.resume:
            instance.resume.delete(save=False)
            instance.resume = None
        return super().update(instance, validated_data)

    def validate_avatar(self, value):
        if not value:
            return value
        try:
            validate_image_file(value)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(exc.messages) from exc
        return value

    def validate_resume(self, value):
        if not value:
            return value
        try:
            validate_pdf_file(value)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(exc.messages) from exc
        return value

    def to_representation(self, instance):
        """
        Ensure avatar and resume URLs are absolute (SPEC B-23).
        """
        data = super().to_representation(instance)
        request = self.context.get('request')

        if data.get('avatar') and request:
            data['avatar'] = request.build_absolute_uri(instance.avatar.url)
        elif data.get('avatar') and not data['avatar'].startswith('http'):
            # Fallback if request is not in context
            data['avatar'] = f"http://127.0.0.1:8000{instance.avatar.url}"

        if data.get('resume') and request:
            data['resume'] = request.build_absolute_uri(instance.resume.url)
        elif data.get('resume') and not data['resume'].startswith('http'):
            data['resume'] = f"http://127.0.0.1:8000{instance.resume.url}"

        return data
