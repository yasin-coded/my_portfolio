from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('user_profile', '0006_drop_orphan_profile_columns'),
    ]

    operations = [
        migrations.AlterField(
            model_name='profile',
            name='is_available_for_hire',
            field=models.BooleanField(default=False),
        ),
    ]