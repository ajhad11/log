import logging
from celery import shared_task
from django.core.cache import cache
from .engine import run_ai_allocation
from .models import AllocationCycle

logger = logging.getLogger(__name__)
LOCK_KEY = 'smart_logistics:ai_allocation_lock'


@shared_task(bind=True, max_retries=2, default_retry_delay=60)
def run_scheduled_ai_allocation(self):
    """Automatic 30-minute Celery Beat task to allocate pending orders to vehicles."""
    acquired = False
    try:
        acquired = cache.add(LOCK_KEY, 'locked', timeout=1500)
    except Exception:
        # Proceed with DB-level advisory lock if cache backend is unreachable
        acquired = True

    if not acquired:
        logger.info('Skipping scheduled allocation: another allocation job is already running.')
        return {'status': 'skipped', 'reason': 'lock_held'}

    try:
        cycle = run_ai_allocation(
            trigger_type=AllocationCycle.TriggerType.AUTOMATIC,
            triggered_by=None,
            preview=False,
        )
        return {
            'cycle_id': cycle.cycle_id,
            'status': cycle.status,
            'allocated_packages': cycle.total_packages_allocated,
            'vehicles_used': cycle.total_vehicles_used,
        }
    except Exception as exc:
        logger.exception('Scheduled AI allocation failed: %s', exc)
        raise self.retry(exc=exc)
    finally:
        try:
            cache.delete(LOCK_KEY)
        except Exception:
            pass
