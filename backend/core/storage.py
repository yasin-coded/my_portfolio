import os

import cloudinary.uploader

from cloudinary_storage import app_settings
from cloudinary_storage.storage import RESOURCE_TYPES, MediaCloudinaryStorage

from core.cloudinary_resume import resume_upload_options

# Extensions uploaded as Cloudinary raw (profile resume PDFs).
_RAW_MEDIA_EXTENSIONS = frozenset({'pdf'})


class ExtensionAwareMediaCloudinaryStorage(MediaCloudinaryStorage):
    """Images use Cloudinary image type; PDFs use raw (same extension pattern as package static storage)."""

    @staticmethod
    def _get_file_extension(name):
        substrings = name.split('.')
        if len(substrings) == 1:
            return None
        return substrings[-1].lower()

    def _get_resource_type(self, name):
        normalised = name.replace('\\', '/')
        # Cloudinary public_id for uploads may omit the extension (e.g. resume PDFs).
        if '/resumes/' in normalised:
            return RESOURCE_TYPES['RAW']
        extension = self._get_file_extension(name)
        if extension is None:
            return self.RESOURCE_TYPE
        if extension in _RAW_MEDIA_EXTENSIONS:
            return RESOURCE_TYPES['RAW']
        if extension in app_settings.STATIC_IMAGES_EXTENSIONS:
            return RESOURCE_TYPES['IMAGE']
        return self.RESOURCE_TYPE

    def _upload(self, name, content):
        resource_type = self._get_resource_type(name)
        options = {
            'use_filename': True,
            'resource_type': resource_type,
            'tags': self.TAG,
            **resume_upload_options(name, resource_type),
        }
        folder = os.path.dirname(name)
        if folder:
            options['folder'] = folder
        return cloudinary.uploader.upload(content, **options)