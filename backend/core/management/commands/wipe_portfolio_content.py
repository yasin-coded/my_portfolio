"""
Delete all portfolio site content (blog, projects, skills, taxonomy, profile, messages).
Keeps Django users (login) and database schema. Orphan uploads under media/ are removed.
"""
import shutil
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand
from django.db import transaction

from blog.models import Category, Comment, Post, PostLike, Tag
from contact.models import ContactMessage
from portfolio.models import Education, Experience, Project, Skill, SkillGroup, SkillSection
from user_profile.models import Profile


class Command(BaseCommand):
    help = 'Erase blogs, projects, skills, taxonomy, profile, and contact messages for a fresh start.'

    def add_arguments(self, parser):
        parser.add_argument(
            '--no-input',
            action='store_true',
            help='Skip confirmation prompt.',
        )

    def handle(self, *args, **options):
        if not options['no_input']:
            confirm = input(
                'This permanently deletes ALL site content (not user accounts). Type YES: '
            )
            if confirm.strip() != 'YES':
                self.stdout.write(self.style.WARNING('Aborted.'))
                return

        counts = {}

        with transaction.atomic():
            counts['comments'] = Comment.objects.count()
            Comment.objects.all().delete()

            counts['post_likes'] = PostLike.objects.count()
            PostLike.objects.all().delete()

            counts['posts'] = Post.objects.count()
            Post.objects.all().delete()

            counts['categories'] = Category.objects.count()
            Category.objects.all().delete()

            counts['tags'] = Tag.objects.count()
            Tag.objects.all().delete()

            counts['projects'] = Project.objects.count()
            Project.objects.all().delete()

            counts['skills'] = Skill.objects.count()
            Skill.objects.all().delete()

            counts['skill_sections'] = SkillSection.objects.count()
            SkillSection.objects.all().delete()

            counts['skill_groups'] = SkillGroup.objects.count()
            SkillGroup.objects.all().delete()

            counts['experiences'] = Experience.objects.count()
            Experience.objects.all().delete()

            counts['education'] = Education.objects.count()
            Education.objects.all().delete()

            counts['contact_messages'] = ContactMessage.objects.count()
            ContactMessage.objects.all().delete()

            profile = Profile.objects.first()
            counts['profile'] = 1 if profile else 0
            if profile:
                if profile.avatar:
                    profile.avatar.delete(save=False)
                if profile.resume:
                    profile.resume.delete(save=False)
                profile.delete()

        media_root = Path(settings.MEDIA_ROOT)
        removed_dirs = []
        for sub in ('blog', 'projects', 'profiles'):
            target = media_root / sub
            if target.exists():
                shutil.rmtree(target, ignore_errors=True)
                removed_dirs.append(str(target))

        self.stdout.write(self.style.SUCCESS('Portfolio content wiped.'))
        for key, value in counts.items():
            self.stdout.write(f'  {key}: {value} deleted')
        if removed_dirs:
            self.stdout.write('  media cleared:')
            for path in removed_dirs:
                self.stdout.write(f'    {path}')
        self.stdout.write('  users: kept (dashboard login unchanged)')
        self.stdout.write('  next: fill profile, skills, projects, and posts from the dashboard.')