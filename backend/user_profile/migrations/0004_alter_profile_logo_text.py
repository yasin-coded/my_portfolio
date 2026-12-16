from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('user_profile', '0003_profile_facebook_url'),
    ]

    operations = [
        migrations.AlterField(
            model_name='profile',
            name='logo_text',
            field=models.CharField(blank=True, default='', max_length=50),
        ),
    ]