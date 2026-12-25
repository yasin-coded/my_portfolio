import os

from django.db import migrations


def _stored_size(storage, name):
    try:
        return storage.size(name)
    except Exception:
        return None


def remove_backfill_cover_duplicates(apps, schema_editor):
    """Remove 0005 duplicate only when evidence matches backfill (sole row, paths, size)."""
    Project = apps.get_model('portfolio', 'Project')
    ProjectImage = apps.get_model('portfolio', 'ProjectImage')

    for project in Project.objects.all().iterator():
        cover = project.cover_image
        if not cover:
            continue
        shots = list(ProjectImage.objects.filter(project_id=project.pk).order_by('id'))
        if len(shots) != 1:
            continue
        shot = shots[0]
        if shot.display_order != 0:
            continue
        if os.path.basename(cover.name) != os.path.basename(shot.image.name):
            continue
        if 'covers/' not in cover.name or 'screenshots/' not in shot.image.name:
            continue
        cover_size = _stored_size(cover.storage, cover.name)
        shot_size = _stored_size(shot.image.storage, shot.image.name)
        if cover_size is None or shot_size is None or cover_size != shot_size:
            continue
        shot.delete()


def noop_reverse(apps, schema_editor):
    pass


class Migration(migrations.Migration):

    dependencies = [
        ('portfolio', '0005_backfill_project_screenshots_from_cover'),
    ]

    operations = [
        migrations.RunPython(remove_backfill_cover_duplicates, noop_reverse),
    ]