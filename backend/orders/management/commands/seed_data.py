from datetime import timedelta
from decimal import Decimal
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone
from accounts.models import User
from customers.models import Customer
from orders.models import DeliveryHistory, Location, Order, OrderItem
from vehicles.models import Driver, Vehicle


class Command(BaseCommand):
    help = 'Seed initial locations, admin/customer accounts, fleet vehicles, and sample orders.'

    @transaction.atomic
    def handle(self, *args, **options):
        locations_data = [
            {'name': 'Kozhikode', 'district': 'Kozhikode', 'zone': 'North', 'latitude': 11.2588, 'longitude': 75.7804, 'distance_from_hub_km': 15.0},
            {'name': 'Malappuram', 'district': 'Malappuram', 'zone': 'Central-North', 'latitude': 11.0510, 'longitude': 76.0711, 'distance_from_hub_km': 48.0},
            {'name': 'Kannur', 'district': 'Kannur', 'zone': 'North', 'latitude': 11.8745, 'longitude': 75.3704, 'distance_from_hub_km': 92.0},
            {'name': 'Wayanad', 'district': 'Wayanad', 'zone': 'Highland', 'latitude': 11.6854, 'longitude': 76.1320, 'distance_from_hub_km': 85.0},
            {'name': 'Thrissur', 'district': 'Thrissur', 'zone': 'Central', 'latitude': 10.5276, 'longitude': 76.2144, 'distance_from_hub_km': 118.0},
            {'name': 'Ernakulam', 'district': 'Ernakulam', 'zone': 'South-Central', 'latitude': 9.9312, 'longitude': 76.2673, 'distance_from_hub_km': 185.0},
            {'name': 'Palakkad', 'district': 'Palakkad', 'zone': 'East', 'latitude': 10.7867, 'longitude': 76.6548, 'distance_from_hub_km': 132.0},
        ]
        loc_map = {}
        for item in locations_data:
            loc, _ = Location.objects.get_or_create(name=item['name'], defaults=item)
            loc_map[loc.name] = loc

        # Admin User
        admin_user, created = User.objects.get_or_create(
            username='admin',
            defaults={
                'email': 'admin@logimind.io',
                'first_name': 'Operations',
                'last_name': 'Director',
                'role': User.Role.ADMIN,
                'phone': '+91 98470 10001',
                'is_staff': True,
                'is_superuser': True,
            },
        )
        if created:
            admin_user.set_password('Admin@12345')
            admin_user.save()

        # Demo Customers
        customers_seed = [
            ('malabar_traders', 'malabar@traders.in', 'Malabar Fresh Traders', 'Arjun Menon', '+91 98471 22001', 'Kozhikode', 'Beach Road Warehouse 14, Kozhikode'),
            ('calicut_pharma', 'dispatch@calicutpharma.in', 'Calicut Pharma Distributors', 'Sneha Nair', '+91 98472 33002', 'Malappuram', 'Down Hill Medical Plaza, Malappuram'),
            ('kannur_textiles', 'orders@kannurtextiles.in', 'Kannur Loom & Textiles', 'Rohan Varma', '+91 98473 44003', 'Kannur', 'Fort Road Industrial Estate, Kannur'),
            ('highland_spices', 'supply@highlandspices.in', 'Highland Spice Exports', 'Meera Kurian', '+91 98474 55004', 'Wayanad', 'Kalpetta Spice Hub, Wayanad'),
        ]
        cust_objs = []
        for uname, email, comp, cname, phone, loc_name, addr in customers_seed:
            u, u_created = User.objects.get_or_create(
                username=uname,
                defaults={
                    'email': email,
                    'first_name': cname.split(' ')[0],
                    'last_name': cname.split(' ', 1)[1] if ' ' in cname else '',
                    'role': User.Role.CUSTOMER,
                    'phone': phone,
                },
            )
            if u_created:
                u.set_password('Customer@123')
                u.save()
            c, _ = Customer.objects.get_or_create(
                user=u,
                defaults={
                    'company_name': comp,
                    'contact_name': cname,
                    'contact_number': phone,
                    'email': email,
                    'default_location': loc_map[loc_name],
                    'delivery_address': addr,
                },
            )
            cust_objs.append(c)

        # Drivers & Vehicles
        fleet_seed = [
            ('VEH-101', 'KL-11-AB-4410', 'Heavy Box Truck (16T)', Decimal('6000.00'), 240, 'Kozhikode', 'Suresh Kumar', '+91 94470 11101', 'DL-KL11-2018001'),
            ('VEH-102', 'KL-10-CD-7721', 'Medium Reefer Van (8T)', Decimal('3500.00'), 140, 'Kozhikode', 'Anil Babu', '+91 94470 11102', 'DL-KL10-2019002'),
            ('VEH-103', 'KL-13-EF-2093', 'Cargo Container (12T)', Decimal('5000.00'), 180, 'Kannur', 'Faisal Rahman', '+91 94470 11103', 'DL-KL13-2020003'),
            ('VEH-104', 'KL-12-GH-8834', 'Hill-Route Carrier (6T)', Decimal('2500.00'), 100, 'Wayanad', 'Jomon Joseph', '+91 94470 11104', 'DL-KL12-2017004'),
            ('VEH-105', 'KL-08-IJ-5542', 'Express LCV (4T)', Decimal('1800.00'), 80, 'Thrissur', 'Pradeep Krishnan', '+91 94470 11105', 'DL-KL08-2021005'),
            ('VEH-106', 'KL-07-KL-9915', 'Multi-Axle Freighter (20T)', Decimal('8000.00'), 300, 'Ernakulam', 'Nithin Raj', '+91 94470 11106', 'DL-KL07-2016006'),
        ]
        for vid, reg, vtype, max_wt, max_pkg, loc_name, dname, dphone, lic in fleet_seed:
            driver, _ = Driver.objects.get_or_create(
                license_number=lic,
                defaults={'name': dname, 'contact_number': dphone},
            )
            Vehicle.objects.get_or_create(
                vehicle_id=vid,
                defaults={
                    'registration_number': reg,
                    'vehicle_type': vtype,
                    'max_weight_capacity': max_wt,
                    'max_package_capacity': max_pkg,
                    'current_location': loc_map[loc_name],
                    'driver': driver,
                    'driver_name': dname,
                    'driver_contact': dphone,
                    'status': Vehicle.Status.AVAILABLE,
                },
            )

        # Seed sample orders if none exist yet
        if Order.objects.count() == 0:
            today = timezone.localdate()
            orders_seed = [
                (cust_objs[0], 'Kozhikode', 120, Decimal('1450.00'), Order.Urgency.HIGH, today + timedelta(days=1), 'Cold-chain perishables, priority unload'),
                (cust_objs[0], 'Kozhikode', 80, Decimal('920.00'), Order.Urgency.NORMAL, today + timedelta(days=3), 'Dry grocery cartons'),
                (cust_objs[1], 'Malappuram', 125, Decimal('1100.00'), Order.Urgency.CRITICAL, today + timedelta(days=1), 'Hospital medical supplies - critical'),
                (cust_objs[2], 'Kannur', 100, Decimal('1600.00'), Order.Urgency.MEDIUM, today + timedelta(days=2), 'Baled cotton textiles'),
                (cust_objs[3], 'Wayanad', 75, Decimal('880.00'), Order.Urgency.HIGH, today + timedelta(days=1), 'Moisture-sealed spice sacks'),
            ]
            for cust, loc_name, pkgs, wt, urg, due, instr in orders_seed:
                order = Order.objects.create(
                    customer=cust,
                    customer_name=cust.contact_name,
                    company_name=cust.company_name,
                    contact_number=cust.contact_number,
                    delivery_location=loc_map[loc_name],
                    full_delivery_address=cust.delivery_address,
                    package_quantity=pkgs,
                    pending_packages=pkgs,
                    total_weight=wt,
                    urgency=urg,
                    required_delivery_date=due,
                    special_instructions=instr,
                    status=Order.Status.WAITING_FOR_ALLOCATION,
                )
                OrderItem.objects.create(
                    order=order,
                    item_name='Standard Freight Lot',
                    quantity=pkgs,
                    unit_weight_kg=(wt / Decimal(pkgs)).quantize(Decimal('0.01')),
                    total_weight_kg=wt,
                )
                DeliveryHistory.objects.create(
                    order=order,
                    previous_status='',
                    new_status=order.status,
                    note='Initial seeded delivery order.',
                )

        self.stdout.write(self.style.SUCCESS('Smart Logistics seed data ready!'))
        self.stdout.write('Admin login: admin / Admin@12345')
        self.stdout.write('Customer login: malabar_traders / Customer@123')
