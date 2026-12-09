from datetime import timedelta
from decimal import Decimal
from django.test import TestCase
from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient
from accounts.models import User
from allocations.engine import approve_allocation_cycle, reject_allocation_cycle, run_ai_allocation
from allocations.models import AllocationCycle
from allocations.tasks import run_scheduled_ai_allocation
from config.celery import app as celery_app
from customers.models import Customer
from orders.models import Location, Order
from vehicles.models import Driver, Vehicle


class SmartLogisticsTestSuite(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.kozhikode = Location.objects.create(
            name='Kozhikode', district='Kozhikode', zone='North',
            latitude=11.2588, longitude=75.7804, distance_from_hub_km=15.0,
        )
        self.malappuram = Location.objects.create(
            name='Malappuram', district='Malappuram', zone='Central-North',
            latitude=11.0510, longitude=76.0711, distance_from_hub_km=48.0,
        )
        self.kannur = Location.objects.create(
            name='Kannur', district='Kannur', zone='North',
            latitude=11.8745, longitude=75.3704, distance_from_hub_km=92.0,
        )

        self.admin_user = User.objects.create_user(
            username='admin_test',
            email='admin_test@logimind.io',
            password='StrongPassword@123',
            role=User.Role.ADMIN,
            is_staff=True,
        )

        self.cust_user = User.objects.create_user(
            username='cust_alpha',
            email='alpha@company.com',
            password='StrongPassword@123',
            role=User.Role.CUSTOMER,
            phone='+91 90000 11111',
        )
        self.customer = Customer.objects.create(
            user=self.cust_user,
            company_name='Alpha Goods Pvt Ltd',
            contact_name='Alpha Contact',
            contact_number='+91 90000 11111',
            email='alpha@company.com',
            default_location=self.kozhikode,
            delivery_address='12 Harbour Rd, Kozhikode',
        )

        self.cust2_user = User.objects.create_user(
            username='cust_beta',
            email='beta@company.com',
            password='StrongPassword@123',
            role=User.Role.CUSTOMER,
            phone='+91 90000 22222',
        )
        self.customer2 = Customer.objects.create(
            user=self.cust2_user,
            company_name='Beta Logistics',
            contact_name='Beta Contact',
            contact_number='+91 90000 22222',
            email='beta@company.com',
            default_location=self.malappuram,
            delivery_address='44 Hill Rd, Malappuram',
        )

    def _auth_as(self, user):
        self.client.force_authenticate(user=user)

    def test_customer_registration_and_login_jwt(self):
        resp = self.client.post('/api/auth/register/', {
            'username': 'new_customer',
            'email': 'newcust@example.com',
            'password': 'StrongPassword@999',
            'company_name': 'NewCo',
            'contact_name': 'John Doe',
            'contact_number': '+91 98989 12345',
            'delivery_address': 'Kozhikode Hub',
            'default_location': self.kozhikode.id,
        }, format='json')
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        self.assertIn('access', resp.data)
        self.assertEqual(resp.data['user']['role'], 'CUSTOMER')

        login_resp = self.client.post('/api/auth/login/', {
            'identifier': 'newcust@example.com',
            'password': 'StrongPassword@999',
            'expected_role': 'CUSTOMER',
        }, format='json')
        self.assertEqual(login_resp.status_code, status.HTTP_200_OK)
        self.assertIn('access', login_resp.data)

        # Portal role guard blocks customer from admin portal login
        wrong_portal = self.client.post('/api/auth/login/', {
            'identifier': 'newcust@example.com',
            'password': 'StrongPassword@999',
            'expected_role': 'ADMIN',
        }, format='json')
        self.assertEqual(wrong_portal.status_code, status.HTTP_400_BAD_REQUEST)

    def test_admin_login_and_rbac_permissions(self):
        login_resp = self.client.post('/api/auth/login/', {
            'identifier': 'admin_test',
            'password': 'StrongPassword@123',
            'expected_role': 'ADMIN',
        }, format='json')
        self.assertEqual(login_resp.status_code, status.HTTP_200_OK)

        # Customer cannot access admin dashboard, vehicle creation, or AI allocation
        self._auth_as(self.cust_user)
        self.assertEqual(self.client.get('/api/analytics/dashboard/').status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.post('/api/vehicles/', {}).status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.post('/api/allocations/run/').status_code, status.HTTP_403_FORBIDDEN)

    def test_order_submission_editing_and_customer_isolation(self):
        self._auth_as(self.cust_user)
        due = (timezone.localdate() + timedelta(days=2)).isoformat()
        create_resp = self.client.post('/api/orders/', {
            'delivery_location': self.kozhikode.id,
            'full_delivery_address': 'Plot 9, Industrial Area, Kozhikode',
            'package_quantity': 40,
            'total_weight': '400.00',
            'urgency': 'High',
            'required_delivery_date': due,
            'special_instructions': 'Keep upright',
        }, format='json')
        self.assertEqual(create_resp.status_code, status.HTTP_201_CREATED)
        order_pk = create_resp.data['id']
        self.assertEqual(create_resp.data['status'], Order.Status.WAITING_FOR_ALLOCATION)
        self.assertEqual(create_resp.data['pending_packages'], 40)

        # Customer can edit pending order
        patch_resp = self.client.patch(f'/api/orders/{order_pk}/', {'package_quantity': 50}, format='json')
        self.assertEqual(patch_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(patch_resp.data['pending_packages'], 50)

        # Other customer cannot view this order
        self._auth_as(self.cust2_user)
        self.assertEqual(self.client.get(f'/api/orders/{order_pk}/').status_code, status.HTTP_404_NOT_FOUND)

    def test_vehicle_registration_and_capacity_validation(self):
        self._auth_as(self.admin_user)
        resp = self.client.post('/api/vehicles/', {
            'vehicle_id': 'VEH-TEST-01',
            'registration_number': 'KL-11-ZZ-0001',
            'vehicle_type': 'Box Truck',
            'max_weight_capacity': '2000.00',
            'max_package_capacity': 100,
            'current_location': self.kozhikode.id,
            'driver_name': 'Ravi Kumar',
            'driver_contact': '+91 94444 55555',
        }, format='json')
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Decimal(resp.data['available_weight_capacity']), Decimal('2000.00'))

        # Invalid zero capacity rejected
        bad_resp = self.client.post('/api/vehicles/', {
            'vehicle_id': 'VEH-BAD',
            'registration_number': 'KL-11-ZZ-0002',
            'vehicle_type': 'Van',
            'max_weight_capacity': '0.00',
            'max_package_capacity': 10,
        }, format='json')
        self.assertEqual(bad_resp.status_code, status.HTTP_400_BAD_REQUEST)

    def test_ai_allocation_urgency_partial_split_and_duplicate_prevention(self):
        # Two vehicles with limited total capacity (100 + 50 = 150 packages)
        v1 = Vehicle.objects.create(
            vehicle_id='VEH-A', registration_number='KL-11-AA-1001',
            vehicle_type='Medium Truck', max_weight_capacity=Decimal('2000.00'),
            max_package_capacity=100, current_location=self.kozhikode, status='Available',
        )
        v2 = Vehicle.objects.create(
            vehicle_id='VEH-B', registration_number='KL-11-BB-1002',
            vehicle_type='Light Van', max_weight_capacity=Decimal('1000.00'),
            max_package_capacity=50, current_location=self.malappuram, status='Available',
        )
        due = timezone.localdate() + timedelta(days=1)

        # Critical order of 120 pkgs (must be prioritized and split across vehicles if needed)
        o_critical = Order.objects.create(
            customer=self.customer, customer_name='Alpha', company_name='Alpha Goods',
            contact_number='9000011111', delivery_location=self.kozhikode,
            full_delivery_address='Addr 1', package_quantity=120, pending_packages=120,
            total_weight=Decimal('1200.00'), urgency=Order.Urgency.CRITICAL,
            required_delivery_date=due, status=Order.Status.WAITING_FOR_ALLOCATION,
        )
        # Normal order of 80 pkgs (only 30 pkgs capacity remains after critical 120!)
        o_normal = Order.objects.create(
            customer=self.customer2, customer_name='Beta', company_name='Beta Logistics',
            contact_number='9000022222', delivery_location=self.malappuram,
            full_delivery_address='Addr 2', package_quantity=80, pending_packages=80,
            total_weight=Decimal('800.00'), urgency=Order.Urgency.NORMAL,
            required_delivery_date=due + timedelta(days=3), status=Order.Status.WAITING_FOR_ALLOCATION,
        )

        # Preview first: orders remain unmutated until approved
        preview_cycle = run_ai_allocation(triggered_by=self.admin_user, preview=True)
        self.assertEqual(preview_cycle.status, AllocationCycle.Status.PENDING_APPROVAL)
        o_critical.refresh_from_db()
        self.assertEqual(o_critical.allocated_packages, 0)

        # Approve preview cycle
        approved = approve_allocation_cycle(preview_cycle.id, self.admin_user)
        self.assertEqual(approved.status, AllocationCycle.Status.APPROVED)

        o_critical.refresh_from_db()
        o_normal.refresh_from_db()
        v1.refresh_from_db()
        v2.refresh_from_db()

        # Critical order fully allocated (120/120 = 100%), Normal order partially allocated (30/80 = 37.5%)
        self.assertEqual(o_critical.allocated_packages, 120)
        self.assertEqual(o_critical.status, Order.Status.FULLY_ALLOCATED)
        self.assertEqual(o_critical.allocation_percentage, Decimal('100.00'))

        self.assertEqual(o_normal.allocated_packages, 30)
        self.assertEqual(o_normal.pending_packages, 50)
        self.assertEqual(o_normal.status, Order.Status.PARTIALLY_ALLOCATED)
        self.assertEqual(o_normal.allocation_percentage, Decimal('37.50'))

        # Vehicle capacities strictly respected
        self.assertLessEqual(v1.allocated_packages, v1.max_package_capacity)
        self.assertLessEqual(v1.allocated_weight, v1.max_weight_capacity)
        self.assertLessEqual(v2.allocated_packages, v2.max_package_capacity)
        self.assertLessEqual(v2.allocated_weight, v2.max_weight_capacity)

        # Re-running allocation does NOT duplicate any package already assigned
        second_cycle = run_ai_allocation(triggered_by=self.admin_user, preview=False)
        self.assertEqual(second_cycle.total_packages_allocated, 0)
        o_critical.refresh_from_db()
        o_normal.refresh_from_db()
        self.assertEqual(o_critical.allocated_packages, 120)
        self.assertEqual(o_normal.allocated_packages, 30)

    def test_location_grouping_optimization(self):
        v1 = Vehicle.objects.create(
            vehicle_id='VEH-LOC-1', registration_number='KL-11-L1-1001',
            vehicle_type='Truck', max_weight_capacity=Decimal('5000.00'),
            max_package_capacity=100, current_location=self.kozhikode, status='Available',
        )
        v2 = Vehicle.objects.create(
            vehicle_id='VEH-LOC-2', registration_number='KL-13-L2-1002',
            vehicle_type='Truck', max_weight_capacity=Decimal('5000.00'),
            max_package_capacity=100, current_location=self.kannur, status='Available',
        )
        due = timezone.localdate() + timedelta(days=1)

        o_koz_1 = Order.objects.create(
            customer=self.customer, customer_name='Alpha', company_name='Alpha',
            contact_number='9000011111', delivery_location=self.kozhikode,
            full_delivery_address='Koz 1', package_quantity=40, pending_packages=40,
            total_weight=Decimal('400.00'), urgency=Order.Urgency.NORMAL,
            required_delivery_date=due, status=Order.Status.WAITING_FOR_ALLOCATION,
        )
        o_koz_2 = Order.objects.create(
            customer=self.customer, customer_name='Alpha', company_name='Alpha',
            contact_number='9000011111', delivery_location=self.kozhikode,
            full_delivery_address='Koz 2', package_quantity=40, pending_packages=40,
            total_weight=Decimal('400.00'), urgency=Order.Urgency.NORMAL,
            required_delivery_date=due, status=Order.Status.WAITING_FOR_ALLOCATION,
        )
        o_kan_1 = Order.objects.create(
            customer=self.customer2, customer_name='Beta', company_name='Beta',
            contact_number='9000022222', delivery_location=self.kannur,
            full_delivery_address='Kan 1', package_quantity=50, pending_packages=50,
            total_weight=Decimal('500.00'), urgency=Order.Urgency.NORMAL,
            required_delivery_date=due, status=Order.Status.WAITING_FOR_ALLOCATION,
        )

        cycle = run_ai_allocation(triggered_by=self.admin_user, preview=False)
        self.assertEqual(cycle.total_packages_allocated, 130)

        # Both Kozhikode orders should be grouped together on VEH-LOC-1, Kannur on VEH-LOC-2
        koz_vehicles = set(
            o_koz_1.allocation_items.values_list('allocation__vehicle__vehicle_id', flat=True)
        ) | set(
            o_koz_2.allocation_items.values_list('allocation__vehicle__vehicle_id', flat=True)
        )
        kan_vehicles = set(
            o_kan_1.allocation_items.values_list('allocation__vehicle__vehicle_id', flat=True)
        )
        self.assertEqual(koz_vehicles, {'VEH-LOC-1'})
        self.assertEqual(kan_vehicles, {'VEH-LOC-2'})

    def test_scheduled_30_minute_celery_task_and_analytics_endpoints(self):
        # Verify Celery Beat schedule is registered for 30-minute execution
        self.assertIn('automatic-ai-vehicle-allocation-every-30-minutes', celery_app.conf.beat_schedule)

        Vehicle.objects.create(
            vehicle_id='VEH-AUTO', registration_number='KL-11-AUTO-1',
            vehicle_type='Truck', max_weight_capacity=Decimal('3000.00'),
            max_package_capacity=100, current_location=self.kozhikode, status='Available',
        )
        Order.objects.create(
            customer=self.customer, customer_name='Alpha', company_name='Alpha Goods',
            contact_number='9000011111', delivery_location=self.kozhikode,
            full_delivery_address='Addr', package_quantity=75, pending_packages=75,
            total_weight=Decimal('750.00'), urgency=Order.Urgency.HIGH,
            required_delivery_date=timezone.localdate() + timedelta(days=1),
            status=Order.Status.WAITING_FOR_ALLOCATION,
        )

        result = run_scheduled_ai_allocation()
        self.assertEqual(result['allocated_packages'], 75)

        # Verify Customer Dashboard allocation percentage
        self._auth_as(self.cust_user)
        cust_dash = self.client.get('/api/analytics/customer-dashboard/')
        self.assertEqual(cust_dash.status_code, status.HTTP_200_OK)
        self.assertEqual(cust_dash.data['summary']['allocation_percentage'], 100.0)

        # Verify Admin Analytics & Export endpoints
        self._auth_as(self.admin_user)
        admin_dash = self.client.get('/api/analytics/dashboard/')
        self.assertEqual(admin_dash.status_code, status.HTTP_200_OK)
        self.assertEqual(admin_dash.data['summary']['allocated_packages'], 75)

        loc_stats = self.client.get('/api/analytics/locations/')
        self.assertEqual(loc_stats.status_code, status.HTTP_200_OK)
        self.assertEqual(loc_stats.data['locations'][0]['percentage'], 100.0)

        csv_export = self.client.get('/api/orders/export-csv/')
        self.assertEqual(csv_export.status_code, status.HTTP_200_OK)
        self.assertIn('text/csv', csv_export['Content-Type'])

        pdf_export = self.client.get('/api/orders/export-pdf/')
        self.assertEqual(pdf_export.status_code, status.HTTP_200_OK)
        self.assertIn('application/pdf', pdf_export['Content-Type'])
