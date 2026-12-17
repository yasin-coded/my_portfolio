import os

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

_ENV_USERNAME = 'BOOTSTRAP_SUPERUSER_USERNAME'
_ENV_EMAIL = 'BOOTSTRAP_SUPERUSER_EMAIL'
_ENV_PASSWORD = 'BOOTSTRAP_SUPERUSER_PASSWORD'
_ENV_KEYS = (_ENV_USERNAME, _ENV_EMAIL, _ENV_PASSWORD)


def _clear_bootstrap_env():
    for key in _ENV_KEYS:
        os.environ.pop(key, None)


class Command(BaseCommand):
    help = (
        'Create the first production superuser from BOOTSTRAP_SUPERUSER_* env vars '
        'when DEBUG is False. Skips if the user already exists.'
    )

    def handle(self, *args, **options):
        if settings.DEBUG:
            return

        if not all(os.environ.get(key) for key in _ENV_KEYS):
            return

        username = os.environ[_ENV_USERNAME]
        email = os.environ[_ENV_EMAIL]
        password = os.environ[_ENV_PASSWORD]

        User = get_user_model()

        if User.objects.filter(username=username).exists():
            self.stdout.write(f"Bootstrap superuser '{username}' already exists; skipped.")
            _clear_bootstrap_env()
            return

        try:
            with transaction.atomic():
                User.objects.create_superuser(username, email, password)
        except Exception as exc:
            raise CommandError(
                'Could not create bootstrap superuser. Check username/email rules; password not logged.'
            ) from exc

        self.stdout.write(self.style.SUCCESS(f"Created bootstrap superuser '{username}'."))
        _clear_bootstrap_env()