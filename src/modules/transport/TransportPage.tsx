import { reportSchoolError } from '@/services/reportSchoolError';
import React, { useState, useMemo } from 'react';
import {
  PageHeader,
  StatCard,
  Badge,
  Button,
  Input,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  EmptyState,
} from '@/components/ui';
import {
  Bus,
  MapPin,
  Users,
  Navigation,
  Plus,
  Search,
  Phone,
  Clock,
  CheckCircle,
  AlertTriangle,
} from 'lucide-react';
import { schoolService as dataService } from '@/services/dataService';
import type { VehicleRecord, RouteRecord, StopRecord, StudentTransport } from '@/types';

export default function TransportPage() {
  const [vehicles, setVehicles] = useState<VehicleRecord[]>(() => dataService.getVehicles());
  const [routes, setRoutes] = useState<RouteRecord[]>(() => dataService.getRoutes());
  const [allocations, setAllocations] = useState(() => dataService.getStudentTransport());
  const students = useMemo(() => dataService.getStudents(), []);

  // Filter states
  const [studentSearch, setStudentSearch] = useState('');
  const [routeFilter, setRouteFilter] = useState('all');

  // Allocate Student Modal state
  const [isAllocateOpen, setIsAllocateOpen] = useState(false);
  const [selectedStudentId, setSelectedStudentId] = useState(students[0]?.id || '');
  const [selectedRouteId, setSelectedRouteId] = useState(routes[0]?.id || '');
  const [selectedStopId, setSelectedStopId] = useState('');

  // Add Vehicle Modal state
  const [isVehicleModalOpen, setIsVehicleModalOpen] = useState(false);
  const [vehNumber, setVehNumber] = useState('');
  const [vehType, setVehType] = useState('Bus (40 Seater)');
  const [driverName, setDriverName] = useState('');
  const [driverPhone, setDriverPhone] = useState('');
  const [vehCapacity, setVehCapacity] = useState('40');

  // Add Route Modal state
  const [isRouteModalOpen, setIsRouteModalOpen] = useState(false);
  const [routeName, setRouteName] = useState('');
  const [routeDesc, setRouteDesc] = useState('');
  const [routeVehicleId, setRouteVehicleId] = useState(vehicles[0]?.id || '');

  // Stats
  const totalFleet = useMemo(() => vehicles.length, [vehicles]);
  const totalCapacity = useMemo(() => vehicles.reduce((acc, v) => acc + (v.capacity || 0), 0), [vehicles]);
  const totalAllocated = useMemo(() => allocations.filter((a) => a.status === 'active').length, [allocations]);
  const activeRoutesCount = useMemo(() => routes.filter((r) => r.status === 'active').length, [routes]);

  // Stops for selected route in allocate modal
  const stopsForSelectedRoute = useMemo(() => {
    const r = routes.find((rt) => rt.id === selectedRouteId);
    return r?.stops || [];
  }, [routes, selectedRouteId]);

  // Filtered allocations
  const filteredAllocations = useMemo(() => {
    return allocations.filter((alloc) => {
      const q = studentSearch.toLowerCase();
      const studentName = alloc.student?.full_name?.toLowerCase() || '';
      const rollNo = alloc.student?.roll_number?.toLowerCase() || '';
      const admNo = alloc.student?.admission_number?.toLowerCase() || '';
      const matchesSearch = !q || studentName.includes(q) || rollNo.includes(q) || admNo.includes(q);
      const matchesRoute = routeFilter === 'all' || alloc.route_id === routeFilter;
      return matchesSearch && matchesRoute;
    });
  }, [allocations, studentSearch, routeFilter]);

  // Handle Allocate
  const handleAllocate = async (e: React.FormEvent) => {
    try {
    e.preventDefault();
    if (!selectedStudentId || !selectedRouteId) {
      alert('Please select both a student and a route.');
      return;
    }

    const targetRoute = routes.find((r) => r.id === selectedRouteId);
    const firstStopId = stopsForSelectedRoute[0]?.id || null;

    await dataService.allocateStudentTransport({
      student_id: selectedStudentId,
      route_id: selectedRouteId,
      stop_id: selectedStopId || firstStopId,
      vehicle_id: targetRoute?.vehicle_id || null,
      start_date: new Date().toISOString().slice(0, 10),
      end_date: null,
      status: 'active',
    });

    setAllocations(dataService.getStudentTransport());
    setIsAllocateOpen(false);

    } catch (error) { reportSchoolError(error); }
  };

  // Handle Add Vehicle
  const handleAddVehicle = async (e: React.FormEvent) => {
    try {
    e.preventDefault();
    if (!vehNumber.trim() || !driverName.trim()) {
      alert('Please fill in vehicle registration number and driver name.');
      return;
    }

    const newVeh = await dataService.createVehicle({
      vehicle_number: vehNumber.trim().toUpperCase(),
      vehicle_type: vehType,
      capacity: parseInt(vehCapacity, 10) || 30,
      driver_name: driverName.trim(),
      driver_phone: driverPhone.trim() || null,
      status: 'active',
    });

    setVehicles([...vehicles, newVeh]);
    setIsVehicleModalOpen(false);

    // Reset
    setVehNumber('');
    setDriverName('');
    setDriverPhone('');

    } catch (error) { reportSchoolError(error); }
  };

  // Handle Add Route
  const handleAddRoute = async (e: React.FormEvent) => {
    try {
    e.preventDefault();
    if (!routeName.trim()) {
      alert('Please enter route name.');
      return;
    }

    const newRt = await dataService.createRoute({
      name: routeName.trim(),
      description: routeDesc.trim() || null,
      vehicle_id: routeVehicleId || null,
      status: 'active',
    });

    setRoutes(dataService.getRoutes());
    setIsRouteModalOpen(false);

    // Reset
    setRouteName('');
    setRouteDesc('');

    } catch (error) { reportSchoolError(error); }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="School Transport Management"
        description="Oversee bus fleet, designate pickup routes and stop times, and allocate transportation for students."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setIsVehicleModalOpen(true)}>
              <Plus className="mr-2 h-4 w-4" /> Add Vehicle
            </Button>
            <Button variant="outline" size="sm" onClick={() => setIsRouteModalOpen(true)}>
              <Plus className="mr-2 h-4 w-4" /> Add Route
            </Button>
            <Button size="sm" onClick={() => setIsAllocateOpen(true)}>
              <Navigation className="mr-2 h-4 w-4" /> Allocate Student
            </Button>
          </div>
        }
      />

      {/* Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Fleet Vehicles"
          value={totalFleet}
          description="Buses & Vans registered"
          icon={Bus}
        />
        <StatCard
          title="Active Routes"
          value={activeRoutesCount}
          description="Transit corridors covered"
          icon={Navigation}
        />
        <StatCard
          title="Allocated Students"
          value={totalAllocated}
          description="Daily transport users"
          icon={Users}
        />
        <StatCard
          title="Seating Capacity"
          value={totalCapacity}
          description={`${totalCapacity - totalAllocated} vacant seats`}
          icon={CheckCircle}
        />
      </div>

      {/* Tabs */}
      <Tabs defaultValue="vehicles" className="space-y-6">
        <TabsList className="grid w-full grid-cols-3 max-w-lg">
          <TabsTrigger value="vehicles">Fleet Vehicles</TabsTrigger>
          <TabsTrigger value="routes">Routes & Stops</TabsTrigger>
          <TabsTrigger value="allocations">Student Allocations</TabsTrigger>
        </TabsList>

        {/* Tab 1: Vehicles */}
        <TabsContent value="vehicles" className="space-y-4">
          <Card>
            <div className="overflow-x-auto -mx-4 sm:mx-0">
              <table className="w-full text-left text-sm min-w-[640px] sm:min-w-[700px]">
                <thead className="bg-muted/50 text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b">
                  <tr>
                    <th className="px-4 py-3">Vehicle Number</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Driver Name</th>
                    <th className="px-4 py-3">Driver Contact</th>
                    <th className="px-4 py-3">Seating Capacity</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {vehicles.map((v) => (
                    <tr key={v.id} className="hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-3">
                        <div className="font-mono font-bold text-foreground flex items-center gap-2">
                          <Bus className="h-4 w-4 text-primary" /> {v.vehicle_number}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{v.vehicle_type || 'School Bus'}</td>
                      <td className="px-4 py-3 font-medium">{v.driver_name || 'Assigned Driver'}</td>
                      <td className="px-4 py-3">
                        {v.driver_phone ? (
                          <a
                            href={`tel:${v.driver_phone}`}
                            className="inline-flex items-center gap-1 text-xs text-primary hover:underline font-mono"
                          >
                            <Phone className="h-3 w-3" /> {v.driver_phone}
                          </a>
                        ) : (
                          <span className="text-muted-foreground text-xs">N/A</span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-semibold">{v.capacity || 40} Passengers</td>
                      <td className="px-4 py-3">
                        <Badge variant={v.status === 'active' ? 'success' : 'secondary'}>
                          {v.status.toUpperCase()}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </TabsContent>

        {/* Tab 2: Routes & Stops */}
        <TabsContent value="routes" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {routes.map((route) => {
              const assignedVehicle = vehicles.find((v) => v.id === route.vehicle_id);

              return (
                <Card key={route.id} className="flex flex-col justify-between">
                  <CardHeader className="pb-3 border-b">
                    <div className="flex items-start justify-between">
                      <div>
                        <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
                          <Navigation className="h-4 w-4 text-primary" /> {route.name}
                        </CardTitle>
                        <p className="text-xs text-muted-foreground mt-1">
                          {route.description || 'Designated residential transit line'}
                        </p>
                      </div>
                      <Badge variant={route.status === 'active' ? 'success' : 'secondary'}>
                        {route.status}
                      </Badge>
                    </div>

                    <div className="mt-2 text-xs flex items-center gap-2 text-muted-foreground">
                      <Bus className="h-3.5 w-3.5 text-primary" />
                      <span>
                        Vehicle: <strong className="text-foreground">{assignedVehicle?.vehicle_number || 'Pending'}</strong>
                      </span>
                      <span>•</span>
                      <span>Driver: {assignedVehicle?.driver_name || 'Staff'}</span>
                    </div>
                  </CardHeader>

                  <CardContent className="pt-4 space-y-3">
                    <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Scheduled Stops & Timings
                    </div>

                    {route.stops && route.stops.length > 0 ? (
                      <div className="space-y-2">
                        {route.stops.map((stop, idx) => (
                          <div
                            key={stop.id}
                            className="p-2.5 bg-muted/40 rounded-lg flex items-center justify-between text-xs"
                          >
                            <div className="flex items-center gap-2">
                              <span className="h-5 w-5 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center text-[10px]">
                                {idx + 1}
                              </span>
                              <div>
                                <div className="font-semibold text-foreground">{stop.name}</div>
                                {stop.location && (
                                  <div className="text-[11px] text-muted-foreground">{stop.location}</div>
                                )}
                              </div>
                            </div>

                            <div className="text-right text-[11px]">
                              {stop.pickup_time && (
                                <div className="text-emerald-700 dark:text-emerald-400 font-medium">
                                  Pickup: {stop.pickup_time}
                                </div>
                              )}
                              {stop.drop_time && (
                                <div className="text-muted-foreground">Drop: {stop.drop_time}</div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="p-4 text-center text-xs text-muted-foreground border border-dashed rounded-lg">
                        No stops configured for this route yet.
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </TabsContent>

        {/* Tab 3: Allocations */}
        <TabsContent value="allocations" className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search allocated students..."
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                className="pl-9"
              />
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-muted-foreground">Route:</span>
              <select
                value={routeFilter}
                onChange={(e) => setRouteFilter(e.target.value)}
                className="rounded-md border border-input bg-background px-3 py-1.5 text-xs ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="all">All Routes</option>
                {routes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <Card>
            <div className="overflow-x-auto -mx-4 sm:mx-0">
              <table className="w-full text-left text-sm min-w-[640px] sm:min-w-[700px]">
                <thead className="bg-muted/50 text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b">
                  <tr>
                    <th className="px-4 py-3">Student Name</th>
                    <th className="px-4 py-3">Admission No</th>
                    <th className="px-4 py-3">Assigned Route</th>
                    <th className="px-4 py-3">Vehicle</th>
                    <th className="px-4 py-3">Pickup Stop</th>
                    <th className="px-4 py-3">Allocated Since</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredAllocations.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-8">
                        <EmptyState
                          icon={Users}
                          title="No Transport Allocations Found"
                          description="No students match the selected route or search criteria."
                          actionLabel="Allocate Student"
                          onAction={() => setIsAllocateOpen(true)}
                        />
                      </td>
                    </tr>
                  ) : (
                    filteredAllocations.map((item) => (
                      <tr key={item.id} className="hover:bg-muted/30 transition-colors">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-foreground">{item.student?.full_name || 'Student'}</div>
                          <div className="text-xs text-muted-foreground">
                            {item.student?.current_enrollment?.class?.name || 'Class 10'}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs">{item.student?.admission_number || 'N/A'}</td>
                        <td className="px-4 py-3 font-medium text-foreground">{item.route?.name || 'Assigned Route'}</td>
                        <td className="px-4 py-3">
                          <span className="font-mono text-xs font-semibold">
                            {vehicles.find((v) => v.id === item.vehicle_id || v.id === item.route?.vehicle_id)?.vehicle_number || 'KA-01-EA-1002'}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5 text-xs">
                            <MapPin className="h-3.5 w-3.5 text-primary shrink-0" />
                            <span>{item.stop?.name || 'Designated Stop'}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-muted-foreground">
                          {new Date(item.start_date).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant={item.status === 'active' ? 'success' : 'secondary'}>
                            {item.status.toUpperCase()}
                          </Badge>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Allocate Student Modal */}
      <Dialog open={isAllocateOpen} onOpenChange={setIsAllocateOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Allocate Student to Transport Route</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAllocate} className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-foreground">Select Student *</label>
              <select
                required
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.full_name} ({s.admission_number})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground">Select Route *</label>
              <select
                required
                value={selectedRouteId}
                onChange={(e) => {
                  setSelectedRouteId(e.target.value);
                  const rt = routes.find((r) => r.id === e.target.value);
                  setSelectedStopId(rt?.stops?.[0]?.id || '');
                }}
                className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
              >
                {routes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground">Pickup / Drop Stop</label>
              <select
                value={selectedStopId}
                onChange={(e) => setSelectedStopId(e.target.value)}
                className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
              >
                {stopsForSelectedRoute.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name} ({st.pickup_time || '08:00 AM'})
                  </option>
                ))}
              </select>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsAllocateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Allocate Student</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add Vehicle Modal */}
      <Dialog open={isVehicleModalOpen} onOpenChange={setIsVehicleModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Register School Vehicle</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAddVehicle} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-foreground">Vehicle Reg Number *</label>
                <Input
                  required
                  value={vehNumber}
                  onChange={(e) => setVehNumber(e.target.value)}
                  placeholder="KA-01-EA-1003"
                  className="mt-1 font-mono uppercase"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground">Vehicle Type *</label>
                <Input
                  required
                  value={vehType}
                  onChange={(e) => setVehType(e.target.value)}
                  placeholder="Bus / Van / Mini Bus"
                  className="mt-1"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-foreground">Driver Full Name *</label>
                <Input
                  required
                  value={driverName}
                  onChange={(e) => setDriverName(e.target.value)}
                  placeholder="Driver Name"
                  className="mt-1"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground">Driver Phone Number</label>
                <Input
                  value={driverPhone}
                  onChange={(e) => setDriverPhone(e.target.value)}
                  placeholder="+91 98..."
                  className="mt-1"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground">Passenger Capacity</label>
              <Input
                type="number"
                value={vehCapacity}
                onChange={(e) => setVehCapacity(e.target.value)}
                className="mt-1"
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsVehicleModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Register Vehicle</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add Route Modal */}
      <Dialog open={isRouteModalOpen} onOpenChange={setIsRouteModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Create Transport Route</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAddRoute} className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-foreground">Route Name *</label>
              <Input
                required
                value={routeName}
                onChange={(e) => setRouteName(e.target.value)}
                placeholder="e.g. Route 3 - North Metro Corridor"
                className="mt-1"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground">Route Description / Areas</label>
              <Input
                value={routeDesc}
                onChange={(e) => setRouteDesc(e.target.value)}
                placeholder="e.g. Covers Hebbal, Yelahanka, and Jakkur"
                className="mt-1"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground">Assign Vehicle</label>
              <select
                value={routeVehicleId}
                onChange={(e) => setRouteVehicleId(e.target.value)}
                className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
              >
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.vehicle_number} ({v.vehicle_type || 'Bus'})
                  </option>
                ))}
              </select>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsRouteModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Create Route</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
