import os
import traceback
from django.core.wsgi import get_wsgi_application

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
application = get_wsgi_application()

# Ensure database is migrated and demo users are seeded on boot (e.g., Render free tier)
try:
    from django.core.management import call_command
    from accounts.models import User

    try:
        needs_seed = (
            not User.objects.filter(username='admin').exists()
            or not User.objects.filter(username='malabar_traders').exists()
        )
    except Exception:
        call_command('migrate', interactive=False)
        needs_seed = True

    if needs_seed:
        call_command('seed_data')
except Exception:
    traceback.print_exc()
