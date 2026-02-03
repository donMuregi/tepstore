# Generated manually

from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('accounts', '0002_userprofile_employer_and_more'),
    ]

    operations = [
        migrations.AddField(
            model_name='userprofile',
            name='tep_id',
            field=models.CharField(blank=True, max_length=50, null=True, unique=True),
        ),
        migrations.AddField(
            model_name='userprofile',
            name='employment_status',
            field=models.CharField(blank=True, choices=[('employed', 'Employed'), ('self-employed', 'Self-Employed'), ('not-employed', 'Not Employed')], max_length=20),
        ),
        migrations.AlterField(
            model_name='userprofile',
            name='user_type',
            field=models.CharField(choices=[('individual', 'Individual'), ('business', 'Business'), ('group', 'Group'), ('other', 'Other'), ('alumni', 'Alumni'), ('corporate', 'Corporate'), ('school', 'School')], default='individual', max_length=20),
        ),
    ]
