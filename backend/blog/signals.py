from django.db.models.signals import post_save, post_delete
from django.dispatch import receiver
from django.core.mail import send_mail
from django.conf import settings

from blog.models import Comment, Post
from core.media_lifecycle import log_media_storage_cleanup_failure


@receiver(post_save, sender=Comment)
def comment_awaiting_approval_notification(sender, instance, created, **kwargs):
    """
    SPEC B-20: Console email / notification alert when a new comment is submitted.
    """
    if created and not instance.is_approved:
        subject = f"[DevFolio] New comment awaiting approval on '{instance.post.title}'"
        message = (
            f"A new comment was submitted by {instance.name} ({instance.email}):\n\n"
            f"Post: {instance.post.title}\n"
            f"Content:\n{instance.content}\n\n"
            f"Approve or reject this comment via the owner dashboard at /dashboard/comments."
        )
        try:
            send_mail(
                subject=subject,
                message=message,
                from_email='notifications@devfolio.local',
                recipient_list=['admin@devfolio.local'],
                fail_silently=True,
            )
        except Exception:
            pass
        print(f"\n[ALERT] {subject}\nComment ID: {instance.id}\n")


@receiver(post_delete, sender=Post)
def cleanup_post_cover_image(sender, instance, **kwargs):
    """
    SPEC B-20: Remove cover image from default storage when a Post is deleted.
    """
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
