# Generated manually for ProjectImage model

import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('portfolio', '0003_drop_revamp_project_columns'),
    ]

    operations = [
        migrations.CreateModel(
            name='ProjectImage',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
                ('image', models.ImageField(upload_to='projects/screenshots/')),
                ('display_order', models.PositiveIntegerField(default=0)),
                (
                    'project',
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name='screenshots',
                        to='portfolio.project',
                    ),
                ),
            ],
            options={
                'verbose_name': 'Project screenshot',
                'verbose_name_plural': 'Project screenshots',
                'ordering': ['display_order', 'id'],
            },
        ),
    ]