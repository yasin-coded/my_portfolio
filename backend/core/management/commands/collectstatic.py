"""
Use Django's stock collectstatic for local WhiteNoise builds.

django-cloudinary-storage 0.3.0 registers its own collectstatic that skips
copy_file() unless static files are stored on Cloudinary. We use Cloudinary for
media only; WhiteNoise serves static files from STATIC_ROOT.
"""

from django.contrib.staticfiles.management.commands.collectstatic import Command

__all__ = ['Command']