import os
from datetime import timedelta
from celery import Celery
from celery.schedules import crontab

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')

app = Celery('smart_logistics')
app.config_from_object('django.conf:settings', namespace='CELERY')
app.autodiscover_tasks()

interval_minutes = int(os.getenv('ALLOCATION_INTERVAL_MINUTES', '30'))

app.conf.beat_schedule = {
    'automatic-ai-vehicle-allocation-every-30-minutes': {
        'task': 'allocations.tasks.run_scheduled_ai_allocation',
        'schedule': crontab(minute='0,30') if interval_minutes == 30 else timedelta(minutes=interval_minutes),
        'options': {'expires': max(interval_minutes * 60 - 30, 60)},
    },
}
app.conf.timezone = os.getenv('DJANGO_TIME_ZONE', 'Asia/Kolkata')
