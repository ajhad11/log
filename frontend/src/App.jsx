import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AdminLayout } from './layouts/AdminLayout';
import { CustomerLayout } from './layouts/CustomerLayout';
import { PortalLanding } from './pages/PortalLanding';
import { AdminLogin } from './pages/admin/AdminLogin';
import { AdminDashboard } from './pages/admin/AdminDashboard';
import { AdminOrders } from './pages/admin/AdminOrders';
import { LocationAnalytics } from './pages/admin/LocationAnalytics';
import { VehicleManagement } from './pages/admin/VehicleManagement';
import { AIAllocationPlanner } from './pages/admin/AIAllocationPlanner';
import { AdminReports } from './pages/admin/AdminReports';
import { CustomerLogin } from './pages/customer/CustomerLogin';
import { CustomerRegister } from './pages/customer/CustomerRegister';
import { CustomerDashboard } from './pages/customer/CustomerDashboard';
import { SubmitGoods } from './pages/customer/SubmitGoods';
import { MyOrders } from './pages/customer/MyOrders';
import { AllocationProgress } from './pages/customer/AllocationProgress';
import { OrderHistory } from './pages/customer/OrderHistory';
import { CustomerProfile } from './pages/customer/CustomerProfile';

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<PortalLanding />} />

          {/* Admin Portal Routes */}
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route
            path="/admin"
            element={
              <ProtectedRoute role="ADMIN">
                <AdminLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="/admin/dashboard" replace />} />
            <Route path="dashboard" element={<AdminDashboard />} />
            <Route path="orders" element={<AdminOrders />} />
            <Route path="locations" element={<LocationAnalytics />} />
            <Route path="vehicles" element={<VehicleManagement />} />
            <Route path="ai-allocation" element={<AIAllocationPlanner />} />
            <Route path="reports" element={<AdminReports />} />
          </Route>

          {/* Customer Portal Routes */}
          <Route path="/customer/login" element={<CustomerLogin />} />
          <Route path="/customer/register" element={<CustomerRegister />} />
          <Route
            path="/customer"
            element={
              <ProtectedRoute role="CUSTOMER">
                <CustomerLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="/customer/dashboard" replace />} />
            <Route path="dashboard" element={<CustomerDashboard />} />
            <Route path="submit-goods" element={<SubmitGoods />} />
            <Route path="orders" element={<MyOrders />} />
            <Route path="allocation-progress" element={<AllocationProgress />} />
            <Route path="history" element={<OrderHistory />} />
            <Route path="profile" element={<CustomerProfile />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
