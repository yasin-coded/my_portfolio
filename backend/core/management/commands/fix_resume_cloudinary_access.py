"""
One-off: set anonymous access_control on the profile resume already in Cloudinary.

Run when an existing PDF returns 401 ACL deny on unsigned URLs. Does not delete the asset.
Upload/replace still recommended after storage upload options are deployed.

  python manage.py fix_resume_cloudinary_access
"""

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from core.cloudinary_resume import update_resume_cloudinary_access
from user_profile.models import Profile


class Command(BaseCommand):
    help = 'Set Cloudinary anonymous delivery on the current profile resume PDF (if any).'

    def handle(self, *args, **options):
        if not getattr(settings, '_CLOUDINARY_CONFIGURED', False):
            raise CommandError('Cloudinary is not configured in this environment.')

        profile = Profile.objects.first()
        if not profile or not profile.resume:
            raise CommandError('No profile resume to update.')

        public_id = profile.resume.name
        result = update_resume_cloudinary_access(public_id)
        self.stdout.write(
            self.style.SUCCESS(
                f'Updated access_control for raw resume public_id={public_id!r}: {result}'
            )
        )
        self.stdout.write(
            'If delivery still returns 401 ACL deny, review Cloudinary Console '
            'Settings → Security / Delivery ACL (allow raw PDF / profiles/resumes paths).'
        )