"""
Django settings for DevFolio project.
"""

from pathlib import Path
from datetime import timedelta
from decouple import config, Csv

# Build paths inside the project like this: BASE_DIR / 'subdir'.
BASE_DIR = Path(__file__).resolve().parent.parent

# Security settings loaded from .env
SECRET_KEY = config('SECRET_KEY', default='django-insecure-devfolio-local-dev-secret-key-change-in-production')
DEBUG = config('DEBUG', default=True, cast=bool)
ALLOWED_HOSTS = config('ALLOWED_HOSTS', default='127.0.0.1,localhost', cast=Csv())

_CLOUDINARY_CLOUD_NAME = config('CLOUDINARY_CLOUD_NAME', default='')
_CLOUDINARY_API_KEY = config('CLOUDINARY_API_KEY', default='')
_CLOUDINARY_API_SECRET = config('CLOUDINARY_API_SECRET', default='')
_CLOUDINARY_CONFIGURED = bool(
    _CLOUDINARY_CLOUD_NAME and _CLOUDINARY_API_KEY and _CLOUDINARY_API_SECRET
)

# Application definition
INSTALLED_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    # Before cloudinary_storage: core.management.commands.collectstatic shadows the
    # package command so WhiteNoise can collect to STATIC_ROOT (media-only Cloudinary).
    'core.apps.CoreConfig',
] + (
    ['cloudinary_storage', 'cloudinary'] if _CLOUDINARY_CONFIGURED else []
) + [
    'django.contrib.staticfiles',

    # Third-party apps
    'rest_framework',
    'rest_framework_simplejwt',
    'rest_framework_simplejwt.token_blacklist',
    'corsheaders',
    'django_filters',

    # Local apps
    'accounts.apps.AccountsConfig',
    'user_profile.apps.UserProfileConfig',
    'portfolio.apps.PortfolioConfig',
    'blog.apps.BlogConfig',
    'contact.apps.ContactConfig',
    'dashboard.apps.DashboardConfig',
]

MIDDLEWARE = [
    'django.middleware.security.SecurityMiddleware',
    'whitenoise.middleware.WhiteNoiseMiddleware',
    'corsheaders.middleware.CorsMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
    'core.middleware.ResponseLoggingMiddleware',
]

ROOT_URLCONF = 'core.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

WSGI_APPLICATION = 'core.wsgi.application'

# Database
# Supports PostgreSQL (default per spec) and SQLite fallback via .env
DB_ENGINE = config('DB_ENGINE', default='django.db.backends.postgresql')

if DB_ENGINE == 'django.db.backends.sqlite3':
    DATABASES = {
        'default': {
            'ENGINE': 'django.db.backends.sqlite3',
            'NAME': BASE_DIR / 'db.sqlite3',
        }
    }
else:
    # Neon and other hosted PostgreSQL require TLS; local DEBUG=True defaults to prefer.
    _pg_sslmode = config('DB_SSLMODE', default='require' if not DEBUG else 'prefer')
    DATABASES = {
        'default': {
            'ENGINE': DB_ENGINE,
            'NAME': config('DB_NAME', default='devfolio'),
            'USER': config('DB_USER', default='postgres'),
            'PASSWORD': config('DB_PASSWORD', default='postgres'),
            'HOST': config('DB_HOST', default='localhost'),
            'PORT': config('DB_PORT', default='5432'),
            'OPTIONS': {
                'sslmode': _pg_sslmode,
            },
        }
    }

# Password validation
AUTH_PASSWORD_VALIDATORS = [
    {
        'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator',
    },
]

# Internationalization
LANGUAGE_CODE = 'en-us'
TIME_ZONE = 'UTC'
USE_I18N = True
USE_TZ = True

# Static files (admin assets, etc.) — collected to STATIC_ROOT for WhiteNoise on Render
STATIC_URL = '/static/'
STATIC_ROOT = BASE_DIR / 'staticfiles'
STORAGES = {
    'default': {
        'BACKEND': (
            'core.storage.ExtensionAwareMediaCloudinaryStorage'
            if _CLOUDINARY_CONFIGURED
            else 'django.core.files.storage.FileSystemStorage'
        ),
    },
    'staticfiles': {
        'BACKEND': 'whitenoise.storage.CompressedStaticFilesStorage',
    },
}
# django-cloudinary-storage 0.3.0 collectstatic references STATICFILES_STORAGE (legacy).
# Mirror STORAGES so WhiteNoise stays the static backend; media-only Cloudinary unchanged.
STATICFILES_STORAGE = STORAGES['staticfiles']['BACKEND']

if _CLOUDINARY_CONFIGURED:
    CLOUDINARY_STORAGE = {
        'CLOUD_NAME': _CLOUDINARY_CLOUD_NAME,
        'API_KEY': _CLOUDINARY_API_KEY,
        'API_SECRET': _CLOUDINARY_API_SECRET,
    }

# Media files (B-23) — local path when FileSystemStorage; Cloudinary serves from CDN URLs
MEDIA_URL = '/media/'
MEDIA_ROOT = BASE_DIR / 'media'

# Default primary key field type
DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

from corsheaders.defaults import default_headers

# CORS / CSRF origins (B-22: CORS_ALLOW_ALL_ORIGINS = True is forbidden)
_DEV_FRONTEND_ORIGINS = (
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:5174',
    'http://127.0.0.1:5174',
    'http://localhost:3000',
    'http://127.0.0.1:3000',
)
_PRODUCTION_FRONTEND_ORIGIN = 'https://yasinnn.vercel.app'


def _unique_origins(*origin_groups):
    seen = []
    for group in origin_groups:
        for origin in group:
            if origin and origin not in seen:
                seen.append(origin)
    return seen


_cors_from_env = config(
    'CORS_ALLOWED_ORIGINS',
    default=','.join(_DEV_FRONTEND_ORIGINS),
    cast=Csv(),
)
CORS_ALLOWED_ORIGINS = _unique_origins(_cors_from_env, (_PRODUCTION_FRONTEND_ORIGIN,))

_csrf_from_env = config(
    'CSRF_TRUSTED_ORIGINS',
    default=','.join(_DEV_FRONTEND_ORIGINS),
    cast=Csv(),
)
CSRF_TRUSTED_ORIGINS = _unique_origins(
    _csrf_from_env,
    CORS_ALLOWED_ORIGINS,
    (_PRODUCTION_FRONTEND_ORIGIN,),
)

CORS_ALLOW_ALL_ORIGINS = False

# Allow custom client headers including X-Visitor-Id (SPEC B-10, F-5)
CORS_ALLOW_HEADERS = (
    *default_headers,
    'x-visitor-id',
)

# Expose custom response headers (SPEC B-19)
CORS_EXPOSE_HEADERS = (
    'x-response-time',
)

# Django REST Framework configuration
REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': (
        'rest_framework_simplejwt.authentication.JWTAuthentication',
    ),
    'DEFAULT_PERMISSION_CLASSES': (
        'rest_framework.permissions.IsAuthenticatedOrReadOnly',
    ),
    'DEFAULT_FILTER_BACKENDS': (
        'django_filters.rest_framework.DjangoFilterBackend',
        'rest_framework.filters.SearchFilter',
        'rest_framework.filters.OrderingFilter',
    ),
    'DEFAULT_THROTTLE_CLASSES': (
        'rest_framework.throttling.AnonRateThrottle',
    ),
    'DEFAULT_THROTTLE_RATES': {
        'anon': config('THROTTLE_ANON_RATE', default='120/min'),
        'comment': config('THROTTLE_COMMENT_RATE', default='100/min'),
        'contact': '3/hour',
        'like': '30/min',
    },
}

# SimpleJWT configuration
# Note: lowering ACCESS_TOKEN_LIFETIME does not invalidate access tokens already issued;
# they remain valid until their original exp claim.
SIMPLE_JWT = {
    'ACCESS_TOKEN_LIFETIME': timedelta(minutes=10),
    'REFRESH_TOKEN_LIFETIME': timedelta(days=7),
    'ROTATE_REFRESH_TOKENS': True,
    'BLACKLIST_AFTER_ROTATION': True,
    'AUTH_HEADER_TYPES': ('Bearer',),
}

# Email backend (console email for dev alerts B-20)
EMAIL_BACKEND = 'django.core.mail.backends.console.EmailBackend'
