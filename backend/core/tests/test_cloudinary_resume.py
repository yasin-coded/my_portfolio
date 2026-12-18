from unittest.mock import MagicMock, patch

from django.test import SimpleTestCase, override_settings

from core.cloudinary_resume import public_resume_url, resume_upload_options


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