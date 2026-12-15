from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('portfolio', '0001_initial'),
    ]

    operations = [
        migrations.AddField(
            model_name='education',
            name='entry_type',
            field=models.CharField(
                choices=[('EDUCATION', 'Education'), ('CERTIFICATION', 'Certification')],
                default='EDUCATION',
                max_length=20,
            ),
        ),
    ]