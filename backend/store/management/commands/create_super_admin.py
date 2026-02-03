"""
Management command to create the initial TEP Super Admin.
This should be run once during initial setup.
"""
from django.core.management.base import BaseCommand
from django.contrib.auth.models import User
from store.models import TepUser
import secrets


class Command(BaseCommand):
    help = 'Create the initial TEP Super Admin user'

    def add_arguments(self, parser):
        parser.add_argument('--email', type=str, required=True, help='Email for Super Admin')
        parser.add_argument('--name', type=str, required=True, help='Full name for Super Admin')
        parser.add_argument('--phone', type=str, required=True, help='Phone number for Super Admin')
        parser.add_argument('--username', type=str, help='Username (defaults to email)')
        parser.add_argument('--password', type=str, help='Password (auto-generated if not provided)')

    def handle(self, *args, **options):
        email = options['email']
        full_name = options['name']
        phone = options['phone']
        username = options.get('username') or email
        password = options.get('password') or secrets.token_urlsafe(16)
        
        # Check if Super Admin already exists
        existing = TepUser.objects.filter(role='super_admin').first()
        if existing:
            self.stdout.write(
                self.style.WARNING(f'Super Admin already exists: {existing.tep_id} ({existing.full_name})')
            )
            return
        
        # Check if user with this email exists
        if User.objects.filter(email=email).exists():
            self.stdout.write(
                self.style.ERROR(f'User with email {email} already exists')
            )
            return
        
        # Create Django user
        django_user = User.objects.create_user(
            username=username,
            email=email,
            password=password,
            is_staff=True,
            is_superuser=True
        )
        django_user.first_name = full_name.split()[0] if full_name else ''
        django_user.last_name = ' '.join(full_name.split()[1:]) if full_name else ''
        django_user.save()
        
        # Create TepUser
        tep_user = TepUser.objects.create(
            user=django_user,
            role='super_admin',
            full_name=full_name,
            email=email,
            phone=phone,
            status='active'
        )
        
        self.stdout.write(self.style.SUCCESS(f'''
╔════════════════════════════════════════════════════════════════╗
║              TEP SUPER ADMIN CREATED SUCCESSFULLY               ║
╠════════════════════════════════════════════════════════════════╣
║  TEP ID:    {tep_user.tep_id:<50} ║
║  Name:      {full_name:<50} ║
║  Email:     {email:<50} ║
║  Phone:     {phone:<50} ║
║  Username:  {username:<50} ║
║  Password:  {password:<50} ║
╠════════════════════════════════════════════════════════════════╣
║  ⚠️  SAVE THIS PASSWORD - It will not be shown again!           ║
╚════════════════════════════════════════════════════════════════╝
'''))
