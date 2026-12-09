import { beforeEach, describe, expect, it } from 'vitest';
import { handleLocalRequest } from '../services/localStore';

describe('localStore persistence', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('authenticates seeded Admin and Customer accounts locally', async () => {
    const adminRes = await handleLocalRequest({
      method: 'post',
      url: '/auth/login/',
      data: { identifier: 'admin', password: 'Admin@12345', portal: 'ADMIN' },
    });
    expect(adminRes.status).toBe(200);
    expect(adminRes.data.user.role).toBe('ADMIN');

    const custRes = await handleLocalRequest({
      method: 'post',
      url: '/auth/login/',
      data: { identifier: 'malabar_traders', password: 'Customer@123', portal: 'CUSTOMER' },
    });
    expect(custRes.status).toBe(200);
    expect(custRes.data.user.role).toBe('CUSTOMER');
  });

  it('persists newly added orders immediately in localStorage', async () => {
    const loginRes = await handleLocalRequest({
      method: 'post',
      url: '/auth/login/',
      data: { identifier: 'malabar_traders', password: 'Customer@123', portal: 'CUSTOMER' },
    });
    localStorage.setItem('user', JSON.stringify(loginRes.data.user));

    const createRes = await handleLocalRequest({
      method: 'post',
      url: '/orders/',
      data: {
        customer_name: 'Arjun Menon',
        company_name: 'Malabar Fresh Traders',
        contact_number: '+91 98471 22001',
        delivery_location: 1,
        full_delivery_address: 'New Depot, Kozhikode',
        package_quantity: 25,
        total_weight: '120',
        urgency: 'High',
        required_delivery_date: '2026-12-10',
      },
    });

    expect(createRes.status).toBe(201);
    const createdId = createRes.data.order_id;

    // Verify stored in localStorage immediately
    const rawDb = JSON.parse(localStorage.getItem('logimind_local_db_v1'));
    expect(rawDb.orders.some((o) => o.order_id === createdId)).toBe(true);

    // Verify subsequent GET returns the persisted order
    const listRes = await handleLocalRequest({ method: 'get', url: '/orders/' });
    expect(listRes.data.results.some((o) => o.order_id === createdId)).toBe(true);
  });

  it('persists newly added vehicles immediately in localStorage', async () => {
    const addVehRes = await handleLocalRequest({
      method: 'post',
      url: '/vehicles/',
      data: {
        vehicle_id: 'VEH-999',
        registration_number: 'KL-11-ZZ-9999',
        vehicle_type: 'Heavy Container Truck',
        max_weight_capacity: 4000,
        max_package_capacity: 250,
        current_location: 1,
        driver_name: 'Test Driver',
        driver_contact: '+91 99999 00000',
        status: 'Available',
      },
    });
    expect(addVehRes.status).toBe(201);

    const listRes = await handleLocalRequest({ method: 'get', url: '/vehicles/' });
    expect(listRes.data.results.some((v) => v.vehicle_id === 'VEH-999')).toBe(true);
  });
});
