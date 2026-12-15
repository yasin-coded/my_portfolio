from django.db import migrations


class Migration(migrations.Migration):
    """
    Remove leftover revamp-era columns on portfolio_project that are not on the
    current Project model. Inserts otherwise omit them and PostgreSQL raises
    NOT NULL violations (HTTP 500 on POST /api/projects/).
    """

    dependencies = [
        ('portfolio', '0002_education_entry_type'),
    ]

    operations = [
        migrations.RunSQL(
            sql="""
            ALTER TABLE portfolio_project DROP COLUMN IF EXISTS backend_repo_url;
            ALTER TABLE portfolio_project DROP COLUMN IF EXISTS challenge;
            ALTER TABLE portfolio_project DROP COLUMN IF EXISTS features;
            ALTER TABLE portfolio_project DROP COLUMN IF EXISTS problem;
            """,
            reverse_sql=migrations.RunSQL.noop,
        ),
    ]