from django.db import migrations, models


def dedupe_profiles(apps, schema_editor):
    Profile = apps.get_model('user_profile', 'Profile')
    keep = Profile.objects.order_by('pk').first()
    if keep is None:
        return
    Profile.objects.exclude(pk=keep.pk).delete()


class Migration(migrations.Migration):

    dependencies = [
        ('user_profile', '0004_alter_profile_logo_text'),
    ]

    operations = [
        migrations.RunPython(dedupe_profiles, migrations.RunPython.noop),
        migrations.AddField(
            model_name='profile',
            name='singleton_id',
            field=models.PositiveSmallIntegerField(default=1, editable=False, unique=True),
        ),
    ]