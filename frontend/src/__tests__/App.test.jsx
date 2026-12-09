import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import { PortalLanding } from '../pages/PortalLanding';
import { AdminDashboard } from '../pages/admin/AdminDashboard';
import { CustomerDashboard } from '../pages/customer/CustomerDashboard';
import api from '../services/api';

vi.mock('../services/api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
  },
  downloadBlobFile: vi.fn(),
}));

describe('Smart Logistics Frontend Integration Tests', () => {
  it('renders PortalLanding with Admin and Customer portal links', () => {
    render(
      <MemoryRouter>
        <PortalLanding />
      </MemoryRouter>
    );
    expect(screen.getByText(/Intelligent Freight Planning/i)).toBeInTheDocument();
    expect(screen.getByText(/Customer Portal/i)).toBeInTheDocument();
    expect(screen.getByText(/Admin Operations Portal/i)).toBeInTheDocument();
  });

  it('renders AdminDashboard with live API summary cards', async () => {
    api.get.mockResolvedValueOnce({
      data: {
        summary: {
          total_customers: 4,
          total_orders: 10,
          total_packages: 500,
          total_available_vehicles: 5,
          allocated_packages: 400,
          pending_packages: 100,
          urgent_orders: 2,
          overall_allocation_percentage: 80.0,
        },
        daily_order_stats: [],
        weekly_order_stats: [],
        location_distribution: [{ location_name: 'Kozhikode', total_packages: 200, percentage: 40 }],
        vehicle_utilization: [],
        recent_orders: [],
        latest_allocation_activity: [],
        automation_status: {
          next_scheduled_at: new Date(Date.now() + 600000).toISOString(),
          last_run_status: 'COMPLETED',
        },
      },
    });

    render(
      <MemoryRouter>
        <AdminDashboard />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Operations Control Dashboard')).toBeInTheDocument();
      expect(screen.getByText('80%')).toBeInTheDocument();
      expect(screen.getByText('500')).toBeInTheDocument();
    });
  });

  it('renders CustomerDashboard with allocation progress percentage', async () => {
    api.get.mockResolvedValueOnce({
      data: {
        summary: {
          total_submitted_orders: 2,
          total_packages: 100,
          allocated_packages: 75,
          pending_packages: 25,
          allocation_percentage: 75,
          latest_allocation_time: new Date().toISOString(),
        },
        orders_progress: [
          {
            id: 1,
            order_id: 'ORD-2026-001',
            delivery_location: 'Kozhikode',
            total_packages: 100,
            allocated_packages: 75,
            pending_packages: 25,
            allocation_percentage: 75,
            urgency: 'High',
            status: 'Partially Allocated',
          },
        ],
      },
    });

    render(
      <MemoryRouter>
        <CustomerDashboard />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Customer Logistics Dashboard')).toBeInTheDocument();
      expect(screen.getByText('ORD-2026-001')).toBeInTheDocument();
    });
  });
});
