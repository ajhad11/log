const STORAGE_KEY = 'logimind_local_db_v1';

const INITIAL_LOCATIONS = [
  { id: 1, name: 'Kozhikode', district: 'Kozhikode', zone: 'North', latitude: 11.2588, longitude: 75.7804, distance_from_hub_km: 15.0 },
  { id: 2, name: 'Malappuram', district: 'Malappuram', zone: 'Central-North', latitude: 11.0510, longitude: 76.0711, distance_from_hub_km: 48.0 },
  { id: 3, name: 'Kannur', district: 'Kannur', zone: 'North', latitude: 11.8745, longitude: 75.3704, distance_from_hub_km: 92.0 },
  { id: 4, name: 'Wayanad', district: 'Wayanad', zone: 'Highland', latitude: 11.6854, longitude: 76.1320, distance_from_hub_km: 85.0 },
  { id: 5, name: 'Thrissur', district: 'Thrissur', zone: 'Central', latitude: 10.5276, longitude: 76.2144, distance_from_hub_km: 118.0 },
  { id: 6, name: 'Ernakulam', district: 'Ernakulam', zone: 'South-Central', latitude: 9.9312, longitude: 76.2673, distance_from_hub_km: 185.0 },
  { id: 7, name: 'Palakkad', district: 'Palakkad', zone: 'East', latitude: 10.7867, longitude: 76.6548, distance_from_hub_km: 132.0 },
];

function createSeedDatabase() {
  const now = Date.now();
  const iso = (offsetMs) => new Date(now + offsetMs).toISOString();
  const dateStr = (offsetDays) => new Date(now + offsetDays * 86400000).toISOString().split('T')[0];

  return {
    nextIds: {
      user: 4,
      order: 4,
      vehicle: 5,
      cycle: 2,
      allocation: 3,
      notification: 3,
    },
    users: [
      {
        id: 1,
        username: 'admin',
        email: 'admin@logimind.io',
        password: 'Admin@12345',
        role: 'ADMIN',
        first_name: 'Operations',
        last_name: 'Director',
        contact_name: 'Operations Director',
        company_name: 'LogiMind AI HQ',
        phone: '+91 98470 10001',
        delivery_address: 'Central Logistics Hub, Kozhikode',
        default_location: 1,
        gst_number: '32AABCL0001A1Z5',
      },
      {
        id: 2,
        username: 'malabar_traders',
        email: 'malabar@traders.in',
        password: 'Customer@123',
        role: 'CUSTOMER',
        first_name: 'Arjun',
        last_name: 'Menon',
        contact_name: 'Arjun Menon',
        company_name: 'Malabar Fresh Traders',
        phone: '+91 98471 22001',
        delivery_address: 'Beach Road Warehouse 14, Kozhikode',
        default_location: 1,
        gst_number: '32AABCM1234F1Z5',
      },
      {
        id: 3,
        username: 'calicut_pharma',
        email: 'dispatch@calicutpharma.in',
        password: 'Customer@123',
        role: 'CUSTOMER',
        first_name: 'Sneha',
        last_name: 'Nair',
        contact_name: 'Sneha Nair',
        company_name: 'Calicut Pharma Distributors',
        phone: '+91 98472 33002',
        delivery_address: 'Down Hill Medical Plaza, Malappuram',
        default_location: 2,
        gst_number: '32AABCC5678G1Z2',
      },
    ],
    locations: INITIAL_LOCATIONS,
    vehicles: [
      {
        id: 1,
        vehicle_id: 'VEH-101',
        registration_number: 'KL-11-AB-4521',
        vehicle_type: 'Medium Box Truck',
        max_weight_capacity: 2500,
        max_package_capacity: 150,
        allocated_weight: 450,
        allocated_packages: 60,
        current_location: 1,
        current_location_name: 'Kozhikode',
        driver_name: 'Rashid K',
        driver_contact: '+91 98470 55101',
        status: 'Allocated',
      },
      {
        id: 2,
        vehicle_id: 'VEH-102',
        registration_number: 'KL-10-CD-8832',
        vehicle_type: 'Heavy Container Truck',
        max_weight_capacity: 5000,
        max_package_capacity: 300,
        allocated_weight: 0,
        allocated_packages: 0,
        current_location: 2,
        current_location_name: 'Malappuram',
        driver_name: 'Suresh Babu',
        driver_contact: '+91 98470 55102',
        status: 'Available',
      },
      {
        id: 3,
        vehicle_id: 'VEH-103',
        registration_number: 'KL-13-EF-2190',
        vehicle_type: 'Light Delivery Van',
        max_weight_capacity: 1200,
        max_package_capacity: 80,
        allocated_weight: 0,
        allocated_packages: 0,
        current_location: 3,
        current_location_name: 'Kannur',
        driver_name: 'Vineeth P',
        driver_contact: '+91 98470 55103',
        status: 'Available',
      },
      {
        id: 4,
        vehicle_id: 'VEH-104',
        registration_number: 'KL-07-GH-7744',
        vehicle_type: 'Refrigerated Van',
        max_weight_capacity: 1800,
        max_package_capacity: 120,
        allocated_weight: 0,
        allocated_packages: 0,
        current_location: 6,
        current_location_name: 'Ernakulam',
        driver_name: 'Manoj Kumar',
        driver_contact: '+91 98470 55104',
        status: 'Available',
      },
    ],
    orders: [
      {
        id: 1,
        order_id: 'ORD-2026-001',
        user_id: 2,
        customer_name: 'Arjun Menon',
        company_name: 'Malabar Fresh Traders',
        contact_number: '+91 98471 22001',
        delivery_location: 1,
        delivery_location_name: 'Kozhikode',
        full_delivery_address: 'Beach Road Warehouse 14, Kozhikode',
        package_quantity: 60,
        allocated_packages: 60,
        pending_packages: 0,
        allocation_percentage: 100,
        total_weight: '450.00',
        urgency: 'High',
        required_delivery_date: dateStr(1),
        special_instructions: 'Keep produce cool during transit.',
        status: 'Fully Allocated',
        created_at: iso(-86400000),
        assigned_vehicles: [{ vehicle_code: 'VEH-101', registration_number: 'KL-11-AB-4521', allocated_packages: 60 }],
        delivery_history: [
          { id: 1, status: 'Pending', note: 'Order submitted via Customer Portal.', created_at: iso(-86400000) },
          { id: 2, status: 'Fully Allocated', note: 'Assigned to VEH-101 in cycle CYC-2026-001.', created_at: iso(-43200000) },
        ],
      },
      {
        id: 2,
        order_id: 'ORD-2026-002',
        user_id: 2,
        customer_name: 'Arjun Menon',
        company_name: 'Malabar Fresh Traders',
        contact_number: '+91 98471 22001',
        delivery_location: 3,
        delivery_location_name: 'Kannur',
        full_delivery_address: 'Fort Road Cold Storage, Kannur',
        package_quantity: 45,
        allocated_packages: 0,
        pending_packages: 45,
        allocation_percentage: 0,
        total_weight: '320.00',
        urgency: 'Critical',
        required_delivery_date: dateStr(1),
        special_instructions: 'Priority morning unloading.',
        status: 'Waiting for Allocation',
        created_at: iso(-18000000),
        assigned_vehicles: [],
        delivery_history: [
          { id: 1, status: 'Waiting for Allocation', note: 'Order queued for next AI allocation cycle.', created_at: iso(-18000000) },
        ],
      },
      {
        id: 3,
        order_id: 'ORD-2026-003',
        user_id: 3,
        customer_name: 'Sneha Nair',
        company_name: 'Calicut Pharma Distributors',
        contact_number: '+91 98472 33002',
        delivery_location: 2,
        delivery_location_name: 'Malappuram',
        full_delivery_address: 'Down Hill Medical Plaza, Malappuram',
        package_quantity: 80,
        allocated_packages: 0,
        pending_packages: 80,
        allocation_percentage: 0,
        total_weight: '510.00',
        urgency: 'Medium',
        required_delivery_date: dateStr(2),
        special_instructions: 'Medical cartons — handle with care.',
        status: 'Pending',
        created_at: iso(-7200000),
        assigned_vehicles: [],
        delivery_history: [
          { id: 1, status: 'Pending', note: 'Order submitted via Customer Portal.', created_at: iso(-7200000) },
        ],
      },
    ],
    cycles: [
      {
        id: 1,
        cycle_id: 'CYC-2026-001',
        status: 'COMPLETED',
        trigger_type: 'SCHEDULED',
        total_orders_evaluated: 1,
        total_packages_allocated: 60,
        unallocated_packages: 0,
        total_vehicles_used: 1,
        warnings: [],
        created_at: iso(-43200000),
        allocations: [
          {
            id: 1,
            vehicle_code: 'VEH-101',
            registration_number: 'KL-11-AB-4521',
            route_locations: ['Kozhikode'],
            distance_km: 15,
            status: 'Allocated',
            total_assigned_weight: 450,
            utilization_weight_pct: 18,
            items: [
              {
                id: 1,
                order_code: 'ORD-2026-001',
                delivery_location: 'Kozhikode',
                company_name: 'Malabar Fresh Traders',
                allocated_packages: 60,
                allocated_weight: 450,
                urgency: 'High',
              },
            ],
          },
        ],
      },
    ],
    activePreviewCycle: null,
    notifications: [
      {
        id: 1,
        user_id: null,
        title: 'AI Allocation Completed',
        message: 'Cycle CYC-2026-001 allocated 60 packages to VEH-101.',
        is_read: false,
        created_at: iso(-43200000),
      },
      {
        id: 2,
        user_id: 2,
        title: 'Order ORD-2026-001 Allocated',
        message: '60 packages assigned to VEH-101 (KL-11-AB-4521).',
        is_read: false,
        created_at: iso(-43200000),
      },
    ],
  };
}

export function loadDb() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch {
    // Fall back to fresh seed if localStorage is unavailable or corrupted
  }
  const seed = createSeedDatabase();
  saveDb(seed);
  return seed;
}

export function saveDb(db) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // Ignore storage quota errors
  }
}

function getLocationName(db, locationId) {
  const loc = db.locations.find((l) => Number(l.id) === Number(locationId));
  return loc ? loc.name : 'Unknown';
}

function getCurrentUser(db) {
  try {
    const saved = JSON.parse(localStorage.getItem('user') || 'null');
    if (saved?.id) {
      return db.users.find((u) => Number(u.id) === Number(saved.id)) || saved;
    }
  } catch {
    // Ignore
  }
  return null;
}

function sanitizeUser(u) {
  if (!u) return null;
  const { password: _pw, ...rest } = u;
  return rest;
}

function enrichVehicle(db, v) {
  const remainingWeight = Math.max(0, Number(v.max_weight_capacity) - Number(v.allocated_weight || 0));
  const remainingPackages = Math.max(0, Number(v.max_package_capacity) - Number(v.allocated_packages || 0));
  const weightPct = Number(v.max_weight_capacity) > 0
    ? Math.round((Number(v.allocated_weight || 0) / Number(v.max_weight_capacity)) * 100)
    : 0;
  const pkgPct = Number(v.max_package_capacity) > 0
    ? Math.round((Number(v.allocated_packages || 0) / Number(v.max_package_capacity)) * 100)
    : 0;

  return {
    ...v,
    current_location_name: getLocationName(db, v.current_location),
    remaining_weight: remainingWeight,
    remaining_packages: remainingPackages,
    weight_utilization_pct: weightPct,
    package_utilization_pct: pkgPct,
  };
}

function enrichOrder(db, o) {
  const total = Number(o.package_quantity || 0);
  const allocated = Number(o.allocated_packages || 0);
  const pending = Math.max(0, total - allocated);
  const pct = total > 0 ? Math.round((allocated / total) * 100) : 0;
  return {
    ...o,
    delivery_location_name: getLocationName(db, o.delivery_location),
    allocated_packages: allocated,
    pending_packages: pending,
    allocation_percentage: pct,
  };
}

function addNotification(db, { user_id = null, title, message }) {
  const id = db.nextIds.notification++;
  db.notifications.unshift({
    id,
    user_id,
    title,
    message,
    is_read: false,
    created_at: new Date().toISOString(),
  });
}

function makeError(status, data) {
  const err = new Error(typeof data === 'string' ? data : data?.detail || 'Request failed');
  err.response = { status, data };
  return err;
}

function parseUrlAndParams(config) {
  const rawUrl = config.url || '';
  const [pathPart, queryPart] = rawUrl.split('?');
  const path = pathPart.startsWith('/api') ? pathPart.slice(4) : pathPart;
  const params = new URLSearchParams(queryPart || '');
  if (config.params) {
    Object.entries(config.params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') {
        params.set(k, String(v));
      }
    });
  }
  return { path: path.endsWith('/') ? path : `${path}/`, params };
}

function parseBody(data) {
  if (!data) return {};
  if (typeof data === 'string') {
    try {
      return JSON.parse(data);
    } catch {
      return {};
    }
  }
  return data;
}

function buildAllocationPreview(db, commit = false) {
  const urgencyRank = { Critical: 0, High: 1, Medium: 2, Normal: 3 };
  const eligibleOrders = db.orders
    .map((o) => enrichOrder(db, o))
    .filter((o) => !['Cancelled', 'Delivered', 'Fully Allocated', 'Dispatched', 'In Transit'].includes(o.status) && o.pending_packages > 0)
    .sort((a, b) => (urgencyRank[a.urgency] ?? 9) - (urgencyRank[b.urgency] ?? 9));

  const vehicles = db.vehicles
    .map((v) => enrichVehicle(db, v))
    .filter((v) => v.status !== 'Maintenance' && v.remaining_packages > 0 && v.remaining_weight > 0);

  const cycleIdNum = db.nextIds.cycle++;
  const cycleCode = `CYC-2026-${String(cycleIdNum).padStart(3, '0')}`;

  // Track projected capacity per vehicle
  const vState = vehicles.map((v) => ({
    vehicle: v,
    remPkg: v.remaining_packages,
    remWt: v.remaining_weight,
    assignedItems: [],
    routeSet: new Set(),
    addedWeight: 0,
  }));

  let totalAllocated = 0;
  let unallocated = 0;

  for (const order of eligibleOrders) {
    let neededPkg = order.pending_packages;
    const totalOrderWeight = Number(order.total_weight || 0);
    const wtPerPkg = order.package_quantity > 0 ? totalOrderWeight / order.package_quantity : 5;

    for (const vs of vState) {
      if (neededPkg <= 0) break;
      if (vs.remPkg <= 0 || vs.remWt <= 0) continue;

      const maxByWt = Math.floor(vs.remWt / Math.max(0.1, wtPerPkg));
      const takePkg = Math.min(neededPkg, vs.remPkg, maxByWt);
      if (takePkg <= 0) continue;

      const takeWt = Math.round(takePkg * wtPerPkg * 100) / 100;
      vs.remPkg -= takePkg;
      vs.remWt -= takeWt;
      vs.addedWeight += takeWt;
      vs.routeSet.add(order.delivery_location_name);
      vs.assignedItems.push({
        id: db.nextIds.allocation++,
        order_id: order.id,
        order_code: order.order_id,
        delivery_location: order.delivery_location_name,
        company_name: order.company_name,
        allocated_packages: takePkg,
        allocated_weight: takeWt,
        urgency: order.urgency,
      });

      neededPkg -= takePkg;
      totalAllocated += takePkg;
    }

    if (neededPkg > 0) {
      unallocated += neededPkg;
    }
  }

  const usedVehicles = vState.filter((vs) => vs.assignedItems.length > 0);
  const allocations = usedVehicles.map((vs, idx) => {
    const route = Array.from(vs.routeSet);
    const dist = route.reduce((acc, name) => {
      const loc = db.locations.find((l) => l.name === name);
      return acc + (loc ? loc.distance_from_hub_km : 30);
    }, 0);
    const maxWt = Number(vs.vehicle.max_weight_capacity) || 1;
    return {
      id: idx + 1,
      vehicle_db_id: vs.vehicle.id,
      vehicle_code: vs.vehicle.vehicle_id,
      registration_number: vs.vehicle.registration_number,
      route_locations: route,
      distance_km: Math.round(dist),
      status: commit ? 'Allocated' : 'Preview',
      total_assigned_weight: Math.round(vs.addedWeight * 100) / 100,
      utilization_weight_pct: Math.min(100, Math.round((vs.addedWeight / maxWt) * 100)),
      items: vs.assignedItems,
    };
  });

  const warnings = [];
  if (eligibleOrders.length === 0) {
    warnings.push('No pending orders available for allocation.');
  } else if (unallocated > 0) {
    warnings.push(`${unallocated} package(s) could not be allocated due to fleet capacity limits.`);
  }

  const cycle = {
    id: cycleIdNum,
    cycle_id: cycleCode,
    status: commit ? 'COMPLETED' : 'PREVIEW',
    trigger_type: 'MANUAL',
    total_orders_evaluated: eligibleOrders.length,
    total_packages_allocated: totalAllocated,
    unallocated_packages: unallocated,
    total_vehicles_used: allocations.length,
    warnings,
    created_at: new Date().toISOString(),
    allocations,
  };

  if (commit) {
    applyCycleToDb(db, cycle);
  }
  return cycle;
}

function applyCycleToDb(db, cycle) {
  cycle.status = 'COMPLETED';
  for (const alloc of cycle.allocations || []) {
    alloc.status = 'Allocated';
    const veh = db.vehicles.find((v) => Number(v.id) === Number(alloc.vehicle_db_id) || v.vehicle_id === alloc.vehicle_code);
    if (veh) {
      const addedPkgs = (alloc.items || []).reduce((s, it) => s + Number(it.allocated_packages), 0);
      const addedWt = (alloc.items || []).reduce((s, it) => s + Number(it.allocated_weight), 0);
      veh.allocated_packages = Number(veh.allocated_packages || 0) + addedPkgs;
      veh.allocated_weight = Math.round((Number(veh.allocated_weight || 0) + addedWt) * 100) / 100;
      veh.status = 'Allocated';
    }

    for (const item of alloc.items || []) {
      const ord = db.orders.find((o) => Number(o.id) === Number(item.order_id) || o.order_id === item.order_code);
      if (ord) {
        ord.allocated_packages = Math.min(
          Number(ord.package_quantity),
          Number(ord.allocated_packages || 0) + Number(item.allocated_packages)
        );
        ord.status = ord.allocated_packages >= ord.package_quantity ? 'Fully Allocated' : 'Partially Allocated';
        ord.assigned_vehicles = ord.assigned_vehicles || [];
        ord.assigned_vehicles.push({
          vehicle_code: alloc.vehicle_code,
          registration_number: alloc.registration_number,
          allocated_packages: item.allocated_packages,
        });
        ord.delivery_history = ord.delivery_history || [];
        ord.delivery_history.push({
          id: ord.delivery_history.length + 1,
          status: ord.status,
          note: `Assigned ${item.allocated_packages} pkgs to ${alloc.vehicle_code} (${cycle.cycle_id}).`,
          created_at: new Date().toISOString(),
        });
      }
    }
  }

  db.cycles.unshift(cycle);
  db.activePreviewCycle = null;
  addNotification(db, {
    user_id: null,
    title: `Allocation ${cycle.cycle_id} Confirmed`,
    message: `Allocated ${cycle.total_packages_allocated} packages across ${cycle.total_vehicles_used} vehicle(s).`,
  });
}

function computeAnalytics(db, currentUser) {
  const activeOrders = db.orders
    .map((o) => enrichOrder(db, o))
    .filter((o) => o.status !== 'Cancelled');

  const totalPackages = activeOrders.reduce((s, o) => s + Number(o.package_quantity), 0);
  const allocatedPackages = activeOrders.reduce((s, o) => s + Number(o.allocated_packages), 0);
  const pendingPackages = Math.max(0, totalPackages - allocatedPackages);
  const overallPct = totalPackages > 0 ? Math.round((allocatedPackages / totalPackages) * 100) : 0;

  const vehicles = db.vehicles.map((v) => enrichVehicle(db, v));
  const availableVehicles = vehicles.filter((v) => v.status === 'Available' || v.remaining_packages > 0);
  const customerCount = db.users.filter((u) => u.role === 'CUSTOMER').length;
  const urgentOrders = activeOrders.filter((o) => ['High', 'Critical'].includes(o.urgency));

  const locStats = db.locations.map((loc) => {
    const locOrders = activeOrders.filter((o) => Number(o.delivery_location) === Number(loc.id));
    const pkgs = locOrders.reduce((s, o) => s + Number(o.package_quantity), 0);
    const allocPkgs = locOrders.reduce((s, o) => s + Number(o.allocated_packages), 0);
    const weight = locOrders.reduce((s, o) => s + Number(o.total_weight || 0), 0);
    const uniqueCustomers = new Set(locOrders.map((o) => o.company_name)).size;
    return {
      location_id: loc.id,
      location_name: loc.name,
      zone: loc.zone,
      latitude: loc.latitude,
      longitude: loc.longitude,
      customer_count: uniqueCustomers,
      order_count: locOrders.length,
      total_packages: pkgs,
      allocated_packages: allocPkgs,
      pending_packages: Math.max(0, pkgs - allocPkgs),
      total_weight: Math.round(weight * 100) / 100,
      percentage: totalPackages > 0 ? Math.round((pkgs / totalPackages) * 1000) / 10 : 0,
    };
  });

  const todayStr = new Date().toISOString().split('T')[0];
  const dailyOrderStats = [{ date: todayStr, orders: activeOrders.length, packages: totalPackages }];
  const weeklyOrderStats = [{ week: 'This Week', orders: activeOrders.length, packages: totalPackages }];

  const dailyLocRow = { date: todayStr };
  const weeklyLocRow = { week: 'This Week' };
  locStats.forEach((l) => {
    dailyLocRow[l.location_name] = l.total_packages;
    weeklyLocRow[l.location_name] = l.total_packages;
  });

  const customerMap = new Map();
  activeOrders.forEach((o) => {
    const key = o.company_name || o.customer_name;
    if (!customerMap.has(key)) {
      customerMap.set(key, {
        customer_id: o.user_id || key,
        company_name: o.company_name,
        customer_name: o.customer_name,
        order_count: 0,
        total_packages: 0,
        allocated_packages: 0,
        pending_packages: 0,
        total_weight: 0,
      });
    }
    const entry = customerMap.get(key);
    entry.order_count += 1;
    entry.total_packages += Number(o.package_quantity);
    entry.allocated_packages += Number(o.allocated_packages);
    entry.pending_packages += Number(o.pending_packages);
    entry.total_weight = Math.round((entry.total_weight + Number(o.total_weight || 0)) * 100) / 100;
  });
  const customerWiseGoods = Array.from(customerMap.values()).map((c) => ({
    ...c,
    allocation_pct: c.total_packages > 0 ? Math.round((c.allocated_packages / c.total_packages) * 100) : 0,
  }));

  // Customer-specific dashboard
  const myOrders = currentUser
    ? activeOrders.filter((o) => Number(o.user_id) === Number(currentUser.id) || o.company_name === currentUser.company_name)
    : activeOrders;
  const myTotalPkg = myOrders.reduce((s, o) => s + Number(o.package_quantity), 0);
  const myAllocPkg = myOrders.reduce((s, o) => s + Number(o.allocated_packages), 0);
  const myPendingPkg = Math.max(0, myTotalPkg - myAllocPkg);
  const myPct = myTotalPkg > 0 ? Math.round((myAllocPkg / myTotalPkg) * 100) : 0;

  return {
    adminDashboard: {
      summary: {
        total_customers: customerCount,
        total_orders: activeOrders.length,
        total_packages: totalPackages,
        total_available_vehicles: availableVehicles.length,
        allocated_packages: allocatedPackages,
        pending_packages: pendingPackages,
        urgent_orders: urgentOrders.length,
        overall_allocation_percentage: overallPct,
      },
      daily_order_stats: dailyOrderStats,
      weekly_order_stats: weeklyOrderStats,
      location_distribution: locStats.filter((l) => l.total_packages > 0),
      vehicle_utilization: vehicles.map((v) => ({
        vehicle_id: v.vehicle_id,
        registration_number: v.registration_number,
        weight_pct: v.weight_utilization_pct,
        package_pct: v.package_utilization_pct,
        status: v.status,
      })),
      recent_orders: [...activeOrders].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, 8),
      latest_allocation_activity: db.cycles.slice(0, 5),
      automation_status: {
        next_scheduled_at: new Date(Date.now() + 1800000).toISOString(),
        last_run_status: db.cycles[0]?.status || 'COMPLETED',
      },
    },
    customerDashboard: {
      summary: {
        total_submitted_orders: myOrders.length,
        total_packages: myTotalPkg,
        allocated_packages: myAllocPkg,
        pending_packages: myPendingPkg,
        allocation_percentage: myPct,
        latest_allocation_time: db.cycles[0]?.created_at || null,
      },
      orders_progress: myOrders.map((o) => ({
        id: o.id,
        order_id: o.order_id,
        delivery_location: o.delivery_location_name,
        required_delivery_date: o.required_delivery_date,
        total_packages: o.package_quantity,
        allocated_packages: o.allocated_packages,
        pending_packages: o.pending_packages,
        allocation_percentage: o.allocation_percentage,
        urgency: o.urgency,
        status: o.status,
        assigned_vehicles: o.assigned_vehicles || [],
      })),
    },
    locationAnalytics: {
      total_packages: totalPackages,
      locations: locStats,
      daily_location_stats: [dailyLocRow],
      weekly_location_stats: [weeklyLocRow],
    },
    reports: {
      customer_wise_goods: customerWiseGoods,
      urgent_deliveries: urgentOrders.map((o) => ({
        id: o.id,
        order_id: o.order_id,
        delivery_location: o.delivery_location_name,
        required_delivery_date: o.required_delivery_date,
        urgency: o.urgency,
        status: o.status,
      })),
      monthly_stats: [
        {
          month: new Date().toLocaleString('en-US', { month: 'short', year: 'numeric' }),
          orders: activeOrders.length,
          packages: totalPackages,
          allocated: allocatedPackages,
        },
      ],
    },
  };
}

export async function handleLocalRequest(config) {
  const method = (config.method || 'get').toLowerCase();
  const { path, params } = parseUrlAndParams(config);
  const body = parseBody(config.data);
  const db = loadDb();
  const currentUser = getCurrentUser(db);

  const ok = (data, status = 200) => ({
    data,
    status,
    statusText: 'OK',
    headers: {},
    config,
  });

  // --- AUTH ---
  if (method === 'post' && path === '/auth/login/') {
    const identifier = (body.identifier || '').trim().toLowerCase();
    const password = body.password || '';
    const portal = body.expected_role || body.portal || 'CUSTOMER';

    const user = db.users.find(
      (u) =>
        (u.username.toLowerCase() === identifier || u.email.toLowerCase() === identifier) &&
        u.password === password
    );
    if (!user) {
      throw makeError(401, { detail: 'Invalid username/email or password.' });
    }
    if (portal === 'ADMIN' && user.role !== 'ADMIN') {
      throw makeError(403, { detail: 'Admin privileges are required for this portal.' });
    }
    if (portal === 'CUSTOMER' && user.role !== 'CUSTOMER') {
      throw makeError(403, { detail: 'Please use the Admin Operations Portal to sign in as an admin.' });
    }
    const safeUser = sanitizeUser(user);
    return ok({
      access: `local-access-${user.id}-${Date.now()}`,
      refresh: `local-refresh-${user.id}-${Date.now()}`,
      user: safeUser,
    });
  }

  if (method === 'post' && path === '/auth/register/') {
    const username = (body.username || '').trim();
    const email = (body.email || '').trim();
    if (!username || !email || !body.password) {
      throw makeError(400, { detail: 'Username, email, and password are required.' });
    }
    if (db.users.some((u) => u.username.toLowerCase() === username.toLowerCase())) {
      throw makeError(400, { username: ['A user with that username already exists.'] });
    }
    if (db.users.some((u) => u.email.toLowerCase() === email.toLowerCase())) {
      throw makeError(400, { email: ['A user with that email already exists.'] });
    }
    const newUser = {
      id: db.nextIds.user++,
      username,
      email,
      password: body.password,
      role: 'CUSTOMER',
      first_name: body.first_name || body.contact_name || username,
      last_name: body.last_name || '',
      contact_name: body.contact_name || body.first_name || username,
      company_name: body.company_name || username,
      phone: body.phone || body.contact_number || '',
      delivery_address: body.delivery_address || '',
      default_location: body.default_location ? Number(body.default_location) : 1,
      gst_number: body.gst_number || '',
    };
    db.users.push(newUser);
    saveDb(db);
    const safeUser = sanitizeUser(newUser);
    return ok(
      {
        access: `local-access-${newUser.id}-${Date.now()}`,
        refresh: `local-refresh-${newUser.id}-${Date.now()}`,
        user: safeUser,
      },
      201
    );
  }

  if (method === 'get' && path === '/auth/profile/') {
    if (!currentUser) throw makeError(401, { detail: 'Authentication required.' });
    return ok(sanitizeUser(currentUser));
  }

  if (method === 'patch' && path === '/auth/profile/') {
    if (!currentUser) throw makeError(401, { detail: 'Authentication required.' });
    const idx = db.users.findIndex((u) => Number(u.id) === Number(currentUser.id));
    if (idx === -1) throw makeError(404, { detail: 'User not found.' });
    db.users[idx] = {
      ...db.users[idx],
      ...body,
      phone: body.contact_number ?? body.phone ?? db.users[idx].phone,
      default_location: body.default_location ? Number(body.default_location) : db.users[idx].default_location,
    };
    saveDb(db);
    return ok(sanitizeUser(db.users[idx]));
  }

  if (method === 'post' && path === '/auth/logout/') {
    return ok({ detail: 'Logged out.' });
  }

  if (method === 'post' && path === '/auth/forgot-password/') {
    const email = (body.email || '').trim().toLowerCase();
    const user = db.users.find((u) => u.email.toLowerCase() === email);
    if (!user) {
      return ok({ message: 'If that email exists, a reset token has been generated.' });
    }
    return ok({
      message: 'Local reset token generated. Enter a new password below.',
      reset_uid: String(user.id),
      reset_token: `local-reset-${user.id}`,
    });
  }

  if (method === 'post' && path === '/auth/reset-password/') {
    const user = db.users.find((u) => String(u.id) === String(body.uid));
    if (!user || body.token !== `local-reset-${user.id}`) {
      throw makeError(400, { detail: 'Invalid reset token.' });
    }
    user.password = body.new_password;
    saveDb(db);
    return ok({ message: 'Password updated successfully.' });
  }

  // --- LOCATIONS ---
  if (method === 'get' && path === '/orders/locations/') {
    return ok(db.locations);
  }

  // --- ORDERS ---
  if (method === 'get' && path === '/orders/') {
    let list = db.orders.map((o) => enrichOrder(db, o));
    if (currentUser && currentUser.role === 'CUSTOMER') {
      list = list.filter(
        (o) => Number(o.user_id) === Number(currentUser.id) || o.company_name === currentUser.company_name
      );
    }

    const search = (params.get('search') || '').trim().toLowerCase();
    const loc = params.get('delivery_location');
    const urgency = params.get('urgency');
    const status = params.get('status');
    const ordering = params.get('ordering') || '-created_at';
    const page = Number(params.get('page') || 1);
    const pageSize = Number(params.get('page_size') || 20);

    if (search) {
      list = list.filter(
        (o) =>
          o.order_id.toLowerCase().includes(search) ||
          (o.company_name || '').toLowerCase().includes(search) ||
          (o.customer_name || '').toLowerCase().includes(search) ||
          (o.delivery_location_name || '').toLowerCase().includes(search)
      );
    }
    if (loc) list = list.filter((o) => String(o.delivery_location) === String(loc));
    if (urgency) list = list.filter((o) => o.urgency === urgency);
    if (status) list = list.filter((o) => o.status === status);

    const desc = ordering.startsWith('-');
    const field = desc ? ordering.slice(1) : ordering;
    list.sort((a, b) => {
      const av = a[field] ?? '';
      const bv = b[field] ?? '';
      if (av < bv) return desc ? 1 : -1;
      if (av > bv) return desc ? -1 : 1;
      return 0;
    });

    const total = list.length;
    const start = (page - 1) * pageSize;
    const results = list.slice(start, start + pageSize);
    return ok({ count: total, results });
  }

  if (method === 'post' && path === '/orders/') {
    const id = db.nextIds.order++;
    const orderCode = `ORD-2026-${String(id).padStart(3, '0')}`;
    const locId = Number(body.delivery_location || 1);
    const nowIso = new Date().toISOString();
    const newOrder = {
      id,
      order_id: orderCode,
      user_id: currentUser?.id || 2,
      customer_name: body.customer_name || currentUser?.contact_name || 'Customer',
      company_name: body.company_name || currentUser?.company_name || 'Company',
      contact_number: body.contact_number || currentUser?.phone || '',
      delivery_location: locId,
      delivery_location_name: getLocationName(db, locId),
      full_delivery_address: body.full_delivery_address || '',
      package_quantity: Number(body.package_quantity || 1),
      allocated_packages: 0,
      total_weight: String(body.total_weight || '0'),
      urgency: body.urgency || 'Normal',
      required_delivery_date: body.required_delivery_date || new Date().toISOString().split('T')[0],
      special_instructions: body.special_instructions || '',
      status: 'Waiting for Allocation',
      created_at: nowIso,
      assigned_vehicles: [],
      delivery_history: [
        {
          id: 1,
          status: 'Waiting for Allocation',
          note: 'Order submitted and saved locally.',
          created_at: nowIso,
        },
      ],
    };
    db.orders.unshift(newOrder);
    addNotification(db, {
      user_id: newOrder.user_id,
      title: `New Order ${orderCode} Submitted`,
      message: `${newOrder.package_quantity} packages queued for ${newOrder.delivery_location_name}.`,
    });
    saveDb(db);
    return ok(enrichOrder(db, newOrder), 201);
  }

  const orderMatch = path.match(/^\/orders\/(\d+)\/$/);
  if (orderMatch && method === 'patch') {
    const id = Number(orderMatch[1]);
    const ord = db.orders.find((o) => Number(o.id) === id);
    if (!ord) throw makeError(404, { detail: 'Order not found.' });
    Object.assign(ord, {
      ...body,
      package_quantity: body.package_quantity !== undefined ? Number(body.package_quantity) : ord.package_quantity,
      delivery_location: body.delivery_location !== undefined ? Number(body.delivery_location) : ord.delivery_location,
    });
    ord.delivery_history = ord.delivery_history || [];
    ord.delivery_history.push({
      id: ord.delivery_history.length + 1,
      status: ord.status,
      note: 'Order details updated.',
      created_at: new Date().toISOString(),
    });
    saveDb(db);
    return ok(enrichOrder(db, ord));
  }

  const orderCancelMatch = path.match(/^\/orders\/(\d+)\/cancel\/$/);
  if (orderCancelMatch && method === 'post') {
    const id = Number(orderCancelMatch[1]);
    const ord = db.orders.find((o) => Number(o.id) === id);
    if (!ord) throw makeError(404, { detail: 'Order not found.' });
    ord.status = 'Cancelled';
    ord.delivery_history = ord.delivery_history || [];
    ord.delivery_history.push({
      id: ord.delivery_history.length + 1,
      status: 'Cancelled',
      note: 'Cancelled by customer.',
      created_at: new Date().toISOString(),
    });
    saveDb(db);
    return ok(enrichOrder(db, ord));
  }

  const orderStatusMatch = path.match(/^\/orders\/(\d+)\/update-status\/$/);
  if (orderStatusMatch && method === 'post') {
    const id = Number(orderStatusMatch[1]);
    const ord = db.orders.find((o) => Number(o.id) === id);
    if (!ord) throw makeError(404, { detail: 'Order not found.' });
    ord.status = body.status || ord.status;
    ord.delivery_history = ord.delivery_history || [];
    ord.delivery_history.push({
      id: ord.delivery_history.length + 1,
      status: ord.status,
      note: body.note || `Status updated to ${ord.status}.`,
      created_at: new Date().toISOString(),
    });
    saveDb(db);
    return ok(enrichOrder(db, ord));
  }

  // --- VEHICLES ---
  if (method === 'get' && path === '/vehicles/') {
    const list = db.vehicles.map((v) => enrichVehicle(db, v));
    return ok({ count: list.length, results: list });
  }

  if (method === 'post' && path === '/vehicles/') {
    const id = db.nextIds.vehicle++;
    const newVehicle = {
      id,
      vehicle_id: body.vehicle_id || `VEH-${100 + id}`,
      registration_number: body.registration_number || '',
      vehicle_type: body.vehicle_type || 'Medium Box Truck',
      max_weight_capacity: Number(body.max_weight_capacity || 1000),
      max_package_capacity: Number(body.max_package_capacity || 100),
      allocated_weight: 0,
      allocated_packages: 0,
      current_location: body.current_location ? Number(body.current_location) : 1,
      driver_name: body.driver_name || '',
      driver_contact: body.driver_contact || '',
      status: body.status || 'Available',
    };
    db.vehicles.unshift(newVehicle);
    saveDb(db);
    return ok(enrichVehicle(db, newVehicle), 201);
  }

  const vehMatch = path.match(/^\/vehicles\/(\d+)\/$/);
  if (vehMatch && method === 'patch') {
    const id = Number(vehMatch[1]);
    const veh = db.vehicles.find((v) => Number(v.id) === id);
    if (!veh) throw makeError(404, { detail: 'Vehicle not found.' });
    Object.assign(veh, {
      ...body,
      max_weight_capacity: body.max_weight_capacity !== undefined ? Number(body.max_weight_capacity) : veh.max_weight_capacity,
      max_package_capacity: body.max_package_capacity !== undefined ? Number(body.max_package_capacity) : veh.max_package_capacity,
      current_location: body.current_location !== undefined ? (body.current_location ? Number(body.current_location) : null) : veh.current_location,
    });
    saveDb(db);
    return ok(enrichVehicle(db, veh));
  }

  if (vehMatch && method === 'delete') {
    const id = Number(vehMatch[1]);
    db.vehicles = db.vehicles.filter((v) => Number(v.id) !== id);
    saveDb(db);
    return ok({ detail: 'Deleted.' }, 204);
  }

  const vehReleaseMatch = path.match(/^\/vehicles\/(\d+)\/release-capacity\/$/);
  if (vehReleaseMatch && method === 'post') {
    const id = Number(vehReleaseMatch[1]);
    const veh = db.vehicles.find((v) => Number(v.id) === id);
    if (!veh) throw makeError(404, { detail: 'Vehicle not found.' });
    veh.allocated_packages = 0;
    veh.allocated_weight = 0;
    veh.status = 'Available';
    saveDb(db);
    return ok(enrichVehicle(db, veh));
  }

  // --- ALLOCATIONS ---
  if (method === 'get' && path === '/allocations/planner-state/') {
    const pendingOrders = db.orders
      .map((o) => enrichOrder(db, o))
      .filter((o) => !['Cancelled', 'Delivered', 'Fully Allocated', 'Dispatched', 'In Transit'].includes(o.status) && o.pending_packages > 0);
    const availableVehicles = db.vehicles
      .map((v) => enrichVehicle(db, v))
      .filter((v) => v.status !== 'Maintenance' && v.remaining_packages > 0);

    return ok({
      next_scheduled_at: new Date(Date.now() + 1800000).toISOString(),
      pending_orders_count: pendingOrders.length,
      total_pending_packages: pendingOrders.reduce((s, o) => s + o.pending_packages, 0),
      urgent_packages: pendingOrders
        .filter((o) => ['High', 'Critical'].includes(o.urgency))
        .reduce((s, o) => s + o.pending_packages, 0),
      available_vehicles_count: availableVehicles.length,
      pending_orders: pendingOrders,
      available_vehicles: availableVehicles,
      active_preview: db.activePreviewCycle,
      latest_cycle: db.cycles[0] || null,
    });
  }

  if (method === 'get' && path === '/allocations/history/') {
    return ok(db.cycles);
  }

  if (method === 'post' && path === '/allocations/preview/') {
    const preview = buildAllocationPreview(db, false);
    db.activePreviewCycle = preview;
    saveDb(db);
    return ok(preview);
  }

  if (method === 'post' && path === '/allocations/run/') {
    const cycle = buildAllocationPreview(db, true);
    saveDb(db);
    return ok(cycle);
  }

  const approveMatch = path.match(/^\/allocations\/(\d+)\/approve\/$/);
  if (approveMatch && method === 'post') {
    const id = Number(approveMatch[1]);
    if (!db.activePreviewCycle || Number(db.activePreviewCycle.id) !== id) {
      throw makeError(404, { detail: 'Preview cycle not found.' });
    }
    const cycle = db.activePreviewCycle;
    applyCycleToDb(db, cycle);
    saveDb(db);
    return ok(cycle);
  }

  const rejectMatch = path.match(/^\/allocations\/(\d+)\/reject\/$/);
  if (rejectMatch && method === 'post') {
    const id = Number(rejectMatch[1]);
    if (!db.activePreviewCycle || Number(db.activePreviewCycle.id) !== id) {
      throw makeError(404, { detail: 'Preview cycle not found.' });
    }
    const rejected = { ...db.activePreviewCycle, status: 'REJECTED' };
    db.activePreviewCycle = null;
    saveDb(db);
    return ok(rejected);
  }

  // --- ANALYTICS ---
  if (method === 'get' && path === '/analytics/dashboard/') {
    return ok(computeAnalytics(db, currentUser).adminDashboard);
  }

  if (method === 'get' && path === '/analytics/customer-dashboard/') {
    return ok(computeAnalytics(db, currentUser).customerDashboard);
  }

  if (method === 'get' && path === '/analytics/locations/') {
    return ok(computeAnalytics(db, currentUser).locationAnalytics);
  }

  if (method === 'get' && path === '/analytics/reports/') {
    return ok(computeAnalytics(db, currentUser).reports);
  }

  // --- NOTIFICATIONS ---
  if (method === 'get' && path === '/notifications/') {
    const list = db.notifications.filter(
      (n) => n.user_id === null || (currentUser && Number(n.user_id) === Number(currentUser.id))
    );
    return ok({ count: list.length, results: list.slice(0, 12) });
  }

  if (method === 'get' && path === '/notifications/unread-count/') {
    const count = db.notifications.filter(
      (n) => !n.is_read && (n.user_id === null || (currentUser && Number(n.user_id) === Number(currentUser.id)))
    ).length;
    return ok({ unread_count: count });
  }

  const notifReadMatch = path.match(/^\/notifications\/(\d+)\/mark-read\/$/);
  if (notifReadMatch && method === 'post') {
    const id = Number(notifReadMatch[1]);
    const item = db.notifications.find((n) => Number(n.id) === id);
    if (item) {
      item.is_read = true;
      saveDb(db);
    }
    return ok({ status: 'ok' });
  }

  if (method === 'post' && path === '/notifications/mark-all-read/') {
    db.notifications.forEach((n) => {
      if (n.user_id === null || (currentUser && Number(n.user_id) === Number(currentUser.id))) {
        n.is_read = true;
      }
    });
    saveDb(db);
    return ok({ status: 'ok' });
  }

  // --- EXPORTS (Blob fallback) ---
  if (method === 'get' && (path.includes('export') || config.responseType === 'blob')) {
    const analytics = computeAnalytics(db, currentUser);
    const rows = [
      ['Order ID', 'Company', 'Location', 'Packages', 'Allocated', 'Urgency', 'Status'].join(','),
      ...db.orders.map((o) =>
        [
          o.order_id,
          `"${o.company_name}"`,
          `"${getLocationName(db, o.delivery_location)}"`,
          o.package_quantity,
          o.allocated_packages,
          o.urgency,
          o.status,
        ].join(',')
      ),
    ];
    const content = path.includes('vehicles')
      ? [
          ['Vehicle ID', 'Registration', 'Type', 'Max Weight', 'Max Packages', 'Status'].join(','),
          ...db.vehicles.map((v) =>
            [v.vehicle_id, v.registration_number, `"${v.vehicle_type}"`, v.max_weight_capacity, v.max_package_capacity, v.status].join(',')
          ),
        ].join('\n')
      : path.includes('locations')
        ? [
            ['Location', 'Zone', 'Orders', 'Total Packages', 'Share %'].join(','),
            ...analytics.locationAnalytics.locations.map((l) =>
              [l.location_name, l.zone, l.order_count, l.total_packages, l.percentage].join(',')
            ),
          ].join('\n')
        : rows.join('\n');

    return ok(new Blob([content], { type: 'text/plain;charset=utf-8' }));
  }

  throw makeError(404, { detail: `Local endpoint not found: ${method.toUpperCase()} ${path}` });
}
