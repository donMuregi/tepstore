"""
Management command to clear the application cache.
Usage: python manage.py clear_cache
"""

from django.core.management.base import BaseCommand
from django.core.cache import cache


class Command(BaseCommand):
    help = 'Clear the application cache'

    def add_arguments(self, parser):
        parser.add_argument(
            '--confirm',
            action='store_true',
            help='Confirm cache clear without prompting',
        )

    def handle(self, *args, **options):
        if not options['confirm']:
            confirm = input('Are you sure you want to clear all cache? [y/N] ')
            if confirm.lower() != 'y':
                self.stdout.write(self.style.WARNING('Cache clear cancelled.'))
                return

        try:
            cache.clear()
            self.stdout.write(self.style.SUCCESS('✓ Cache cleared successfully!'))
        except Exception as e:
            self.stdout.write(self.style.ERROR(f'✗ Failed to clear cache: {e}'))
