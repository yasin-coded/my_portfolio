"""Cloudinary helpers for the public owner resume (raw PDF)."""

from core.utils import absolute_media_url

_RESUME_PATH = '/resumes/'
_RAW_RESOURCE_TYPE = 'raw'


def is_resume_cloudinary_name(name):
    if not name:
        return False
    return _RESUME_PATH in name.replace('\\', '/')


def resume_upload_options(name, resource_type):
    """
    Owner CV is linked from the public portfolio; uploads must allow anonymous CDN delivery.
    """
    options = {}
    if resource_type == _RAW_RESOURCE_TYPE and is_resume_cloudinary_name(name):
        options['type'] = 'upload'
        options['access_control'] = [{'access_type': 'anonymous'}]
    return options


def public_resume_url(request, file_field):
    """
    HTTPS URL visitors can open without Django login.
    Cloudinary: signed raw delivery URL (works when unsigned URLs hit ACL / access rules).
    Local dev: absolute /media/ URL.
    """
    if not file_field:
        return None

    from django.conf import settings

    if not getattr(settings, '_CLOUDINARY_CONFIGURED', False):
        return absolute_media_url(request, file_field)

    import cloudinary.utils

    url, _options = cloudinary.utils.cloudinary_url(
        file_field.name,
        resource_type='raw',
        type='upload',
        sign_url=True,
        secure=True,
    )
    return url


def update_resume_cloudinary_access(public_id):
    """
    Set anonymous access_control on an existing raw resume (Admin API; no re-upload).
    Account-level Delivery ACL may still require Console changes.
    """
    if not public_id:
        raise ValueError('resume public_id is required.')
    if not is_resume_cloudinary_name(public_id):
        raise ValueError(
            f'refusing Cloudinary repair for non-resume public_id={public_id!r}; '
            'expected path segment /resumes/.',
        )

    import cloudinary.api

    return cloudinary.api.update(
        public_id,
        resource_type='raw',
        type='upload',
        access_control=[{'access_type': 'anonymous'}],
    )