from django.db.models.signals import post_delete
from django.dispatch import receiver

from core.media_lifecycle import log_media_storage_cleanup_failure
from portfolio.models import Project


@receiver(post_delete, sender=Project)
def cleanup_project_cover_image(sender, instance, **kwargs):
    """Remove cover image from default storage when a Project is deleted."""
    if instance.cover_image:
        cover_name = instance.cover_image.name
        try:
            instance.cover_image.delete(save=False)
        except Exception as exc:
            log_media_storage_cleanup_failure(
                operation='post_delete_signal',
                model_label=instance._meta.label,
                field_name='cover_image',
                storage_name=cover_name,
                exc=exc,
            )