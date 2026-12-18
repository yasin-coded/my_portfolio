from unittest.mock import MagicMock, patch

from django.test import SimpleTestCase, override_settings

from cloudinary.exceptions import NotFound as CloudinaryNotFound

from core.cloudinary_resume import (
    public_resume_url,
    resume_upload_options,
    update_resume_cloudinary_access,
)


class ResumeUploadOptionsTests(SimpleTestCase):
    def test_resume_pdf_gets_anonymous_access_control(self):
        opts = resume_upload_options(
            'media/profiles/resumes/cv.pdf',
            'raw',
        )
        self.assertEqual(opts['access_control'], [{'access_type': 'anonymous'}])

    def test_blog_cover_pdf_outside_resumes_unchanged(self):
        opts = resume_upload_options('blog/attachments/note.pdf', 'raw')
        self.assertNotIn('access_control', opts)


@override_settings(_CLOUDINARY_CONFIGURED=False)
class PublicResumeUrlFilesystemTests(SimpleTestCase):
    def test_filesystem_uses_absolute_media_url(self):
        field = MagicMock()
        field.name = 'profiles/resumes/local.pdf'
        field.url = '/media/profiles/resumes/local.pdf'

        request = MagicMock()
        request.build_absolute_uri.return_value = 'http://127.0.0.1:8000/media/profiles/resumes/local.pdf'

        url = public_resume_url(request, field)
        self.assertEqual(url, 'http://127.0.0.1:8000/media/profiles/resumes/local.pdf')


@override_settings(_CLOUDINARY_CONFIGURED=True)
class PublicResumeUrlCloudinaryTests(SimpleTestCase):
    @patch('cloudinary.utils.cloudinary_url', return_value=('https://signed.example/cv.pdf', {}))
    def test_cloudinary_resume_is_signed_raw_url(self, mock_url):
        field = MagicMock()
        field.name = 'media/profiles/resumes/cv'

        url = public_resume_url(None, field)
        self.assertEqual(url, 'https://signed.example/cv.pdf')
        mock_url.assert_called_once_with(
            'media/profiles/resumes/cv',
            resource_type='raw',
            type='upload',
            sign_url=True,
            secure=True,
        )


class UpdateResumeCloudinaryAccessTests(SimpleTestCase):
    @patch('cloudinary.api.update', return_value={'public_id': 'media/profiles/resumes/cv'})
    def test_uses_admin_api_update_for_resume_raw_asset(self, mock_update):
        result = update_resume_cloudinary_access('media/profiles/resumes/cv')
        mock_update.assert_called_once_with(
            'media/profiles/resumes/cv',
            resource_type='raw',
            type='upload',
            access_control=[{'access_type': 'anonymous'}],
        )
        self.assertEqual(result['public_id'], 'media/profiles/resumes/cv')

    def test_rejects_public_id_outside_resumes_path(self):
        with self.assertRaises(ValueError):
            update_resume_cloudinary_access('media/profiles/avatars/photo')

    @patch('cloudinary.api.update', side_effect=CloudinaryNotFound('Resource not found'))
    def test_cloudinary_not_found_propagates(self, mock_update):
        with self.assertRaises(CloudinaryNotFound):
            update_resume_cloudinary_access('media/profiles/resumes/missing')