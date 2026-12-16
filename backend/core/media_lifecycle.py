"""Helpers for clearing and replacing FileField / ImageField assets."""

import logging

logger = logging.getLogger(__name__)


def log_media_storage_cleanup_failure(*, operation, model_label, field_name, storage_name, exc):
    """Log remote/media cleanup failures without credentials or file contents."""
    logger.warning(
        'Media storage %s failed for %s.%s (name=%s): %s: %s',
        operation,
        model_label,
        field_name,
        storage_name or '',
        type(exc).__name__,
        exc,
    )


def parse_clear_flag(value):
    if isinstance(value, bool):
        return value
    if isinstance(value, str):
        return value.lower() in ('true', '1', 'yes', 'on')
    return bool(value)


def file_field_storage_name(instance, field_name):
    field_file = getattr(instance, field_name)
    return field_file.name if field_file else ''


def clear_model_file_field(instance, field_name):
    field_file = getattr(instance, field_name)
    if field_file:
        field_file.delete(save=False)
        setattr(instance, field_name, None)


def delete_stored_name_if_replaced(instance, field_name, old_storage_name):
    """
    After a successful model save, remove the previous storage object when the
    stored name changed. Never deletes the name currently referenced on the instance.
    """
    if not old_storage_name:
        return
    field_file = getattr(instance, field_name)
    current_name = field_file.name if field_file else ''
    if not current_name or old_storage_name == current_name:
        return
    field = instance._meta.get_field(field_name)
    try:
        field.storage.delete(old_storage_name)
    except Exception as exc:
        log_media_storage_cleanup_failure(
            operation='purge_replaced',
            model_label=instance._meta.label,
            field_name=field_name,
            storage_name=old_storage_name,
            exc=exc,
        )


def capture_old_file_names(instance, field_names):
    return {name: file_field_storage_name(instance, name) for name in field_names}


def purge_replaced_files(instance, field_names, old_names):
    instance.refresh_from_db()
    for field_name in field_names:
        delete_stored_name_if_replaced(instance, field_name, old_names.get(field_name, ''))