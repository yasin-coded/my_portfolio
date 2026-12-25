import os

from django.db import migrations


def backfill_screenshots_from_cover(apps, schema_editor):
    Project = apps.get_model('portfolio', 'Project')
    ProjectImage = apps.get_model('portfolio', 'ProjectImage')

    for project in Project.objects.all().iterator():
        cover = project.cover_image
        if not cover:
            continue
        if ProjectImage.objects.filter(project_id=project.pk).exists():
            continue
        shot = ProjectImage(project=project, display_order=0)
        base = os.path.basename(cover.name)
        with cover.open('rb') as source:
            shot.image.save(base, source, save=True)


def noop_reverse(apps, schema_editor):
    pass


class Migration(migrations.Migration):

    dependencies = [
        ('portfolio', '0004_projectimage'),
    ]

    operations = [
        migrations.RunPython(backfill_screenshots_from_cover, noop_reverse),
    ]