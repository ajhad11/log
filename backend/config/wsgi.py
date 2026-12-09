import os
from django.core.wsgi import get_wsgi_application

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
application = get_wsgi_application()

# Ensure database is migrated and seeded on first boot (e.g., Render free tier)
try:
    from django.core.management import call_command
    from accounts.models import User

    try:
        has_users = User.objects.exists()
    except Exception:
        call_command('migrate', interactive=False)
        has_users = User.objects.exists()

    if not has_users:
        call_command('seed_data')
except Exception:
    pass
