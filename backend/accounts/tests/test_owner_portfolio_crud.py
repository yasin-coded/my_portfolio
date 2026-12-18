from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APITestCase

User = get_user_model()


class OwnerPortfolioCRUDTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.owner = User.objects.create_superuser('crud_owner', 'crud@example.com', 'Crud-Owner-Pass-1!')

    def setUp(self):
        self.client.force_authenticate(user=self.owner)

    def test_profile_retrieve_and_patch(self):
        get_response = self.client.get('/api/profile/')
        self.assertEqual(get_response.status_code, status.HTTP_200_OK)

        patch_response = self.client.patch(
            '/api/profile/',
            {'full_name': 'CRUD Test Name', 'headline': 'Headline', 'bio': 'Bio text'},
            format='json',
        )
        self.assertEqual(patch_response.status_code, status.HTTP_200_OK)
        self.assertEqual(patch_response.data['full_name'], 'CRUD Test Name')

    def test_skill_group_crud(self):
        create = self.client.post(
            '/api/skill-groups/',
            {'title': 'Backend', 'display_order': 1},
            format='json',
        )
        self.assertEqual(create.status_code, status.HTTP_201_CREATED)
        group_id = create.data['id']

        update = self.client.patch(
            f'/api/skill-groups/{group_id}/',
            {'title': 'Backend Core'},
            format='json',
        )
        self.assertEqual(update.status_code, status.HTTP_200_OK)

        delete = self.client.delete(f'/api/skill-groups/{group_id}/')
        self.assertEqual(delete.status_code, status.HTTP_204_NO_CONTENT)

    def test_experience_crud(self):
        create = self.client.post(
            '/api/experiences/',
            {
                'company': 'Acme',
                'role': 'Engineer',
                'start_date': '2020-01-01',
                'is_current': True,
                'location': 'Remote',
                'description': 'Built APIs',
                'display_order': 1,
            },
            format='json',
        )
        self.assertEqual(create.status_code, status.HTTP_201_CREATED)
        exp_id = create.data['id']
        self.assertEqual(self.client.delete(f'/api/experiences/{exp_id}/').status_code, status.HTTP_204_NO_CONTENT)

    def test_education_crud(self):
        create = self.client.post(
            '/api/education/',
            {
                'institution': 'Uni',
                'degree': 'BSc',
                'field_of_study': 'CS',
                'start_year': 2018,
                'end_year': 2022,
            },
            format='json',
        )
        self.assertEqual(create.status_code, status.HTTP_201_CREATED)
        edu_id = create.data['id']
        self.assertEqual(self.client.delete(f'/api/education/{edu_id}/').status_code, status.HTTP_204_NO_CONTENT)

    def test_project_list_owner_can_read(self):
        response = self.client.get('/api/projects/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_blog_post_crud(self):
        category = self.client.post(
            '/api/categories/',
            {'name': 'Engineering', 'description': 'Posts'},
            format='json',
        )
        self.assertEqual(category.status_code, status.HTTP_201_CREATED)
        category_id = category.data['id']

        create = self.client.post(
            '/api/posts/',
            {
                'title': 'CRUD Post',
                'slug': 'crud-post',
                'content': 'x' * 100,
                'status': 'DRAFT',
                'excerpt': 'Short excerpt for CRUD',
                'category': category_id,
            },
            format='json',
        )
        self.assertEqual(create.status_code, status.HTTP_201_CREATED)
        slug = create.data['slug']
        self.assertEqual(self.client.delete(f'/api/posts/{slug}/').status_code, status.HTTP_204_NO_CONTENT)

    def test_non_owner_cannot_create_skill_group(self):
        regular = User.objects.create_user('not_owner', 'no@example.com', 'No-Owner-Pass-1!')
        self.client.force_authenticate(user=regular)
        response = self.client.post(
            '/api/skill-groups/',
            {'title': 'Blocked', 'display_order': 99},
            format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)