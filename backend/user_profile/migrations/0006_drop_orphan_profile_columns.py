from django.db import migrations


class Migration(migrations.Migration):
    """
    Remove legacy columns left in PostgreSQL after the model was trimmed.
    Django INSERT omitted them while the DB still required NOT NULL values.
    """

    dependencies = [
        ('user_profile', '0005_profile_singleton_id'),
    ]

    operations = [
        migrations.RunSQL(
            sql=(
                'ALTER TABLE user_profile_profile '
                'DROP COLUMN IF EXISTS about_journey, '
                'DROP COLUMN IF EXISTS career_goals;'
            ),
            reverse_sql=migrations.RunSQL.noop,
        ),
    ]