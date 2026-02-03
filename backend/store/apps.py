from django.apps import AppConfig


class StoreConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'store'
    verbose_name = 'Tep Store Management'

    def ready(self):
        # Import signals to register cache invalidation
        from . import signals  # noqa
