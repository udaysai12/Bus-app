'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Bus, CheckCircle2, RefreshCw } from 'lucide-react';
import { apiClient } from '@/lib/apiClient';
import { BusLoadingState, ErrorStateCard } from '@/components/ui/AppStateViews';
import { PageHeader } from '@/components/ui/PageHeader';
import { CoachFormCard } from '@/components/fleet/CoachFormCard';
import { ActiveCoachesTable } from '@/components/fleet/ActiveCoachesTable';
import { ScheduleFormCard } from '@/components/fleet/ScheduleFormCard';
import { SchedulesTable } from '@/components/fleet/SchedulesTable';
import { RouteTimelineManager } from '@/components/fleet/RouteTimelineManager';
import { QuickCreateCrewModal } from '@/components/fleet/QuickCreateCrewModal';
import { WomenSafetyPanel } from '@/components/fleet/WomenSafetyPanel';
import {
  AMENITY_PRESETS,
  CoachFormValues,
  DEFAULT_CANCELLATION_POLICY,
  FleetTab,
  loadStoredAmenityOptions,
  saveStoredAmenityOptions,
  ScheduleFormValues,
  toLocalInputValue,
} from '@/components/fleet/types';

function getLayoutSeatsCount(layout: Record<string, unknown> | undefined): string {
  if (!layout) return '30';
  const countObj = layout._count as { seats?: number } | undefined;
  if (typeof countObj?.seats === 'number' && countObj.seats > 0) {
    return String(countObj.seats);
  }
  if (Array.isArray(layout.seats) && layout.seats.length > 0) {
    return String(layout.seats.length);
  }
  return '30';
}

function createInitialCoachForm(operatorId = '', seatLayoutId = '', seatsCount = '30'): CoachFormValues {
  return {
    name: '',
    busNumber: '',
    serviceNumber: '',
    busModel: '',
    description: '',
    operatorId,
    seatLayoutId,
    category: 'AC_SLEEPER',
    axleType: 'MULTI_AXLE',
    totalSeats: seatsCount,
    rating: '4.5',
    gpsDeviceId: '',
    isAc: true,
    hasSleeper: true,
    hasSeater: false,
    womenFriendly: true,
    womenAdjacencyRestricted: true,
    womenAllowCompanionBooking: true,
    womenPreferenceRequired: false,
    isActive: true,
    selectedAmenities: ['WIFI', 'CHARGING', 'WATER_BOTTLE', 'LIVE_TRACKING'],
    amenityOptions: AMENITY_PRESETS,
    cancellationPolicy: DEFAULT_CANCELLATION_POLICY,
    passengerPolicy: '',
    luggagePolicy: '1 cabin bag + 15kg check-in luggage free',
  };
}

function createInitialScheduleForm(): ScheduleFormValues {
  return {
    busId: '',
    routeId: '',
    departureTime: '',
    arrivalTime: '',
    baseFare: '1199',
  };
}

export default function FleetPage() {
  const [activeTab, setActiveTab] = useState<FleetTab>('coaches');

  const [buses, setBuses] = useState<Array<Record<string, unknown>>>([]);
  const [schedules, setSchedules] = useState<Array<Record<string, unknown>>>([]);
  const [layouts, setLayouts] = useState<Array<Record<string, unknown>>>([]);
  const [operators, setOperators] = useState<Array<Record<string, unknown>>>([]);
  const [routes, setRoutes] = useState<Array<Record<string, unknown>>>([]);
  const [cities, setCities] = useState<Array<Record<string, unknown>>>([]);
  const [stations, setStations] = useState<Array<Record<string, unknown>>>([]);
  const [conductors, setConductors] = useState<Array<Record<string, unknown>>>([]);
  const [drivers, setDrivers] = useState<Array<Record<string, unknown>>>([]);
  const [assigningScheduleId, setAssigningScheduleId] = useState<string | null>(null);
  const [quickCrewRole, setQuickCrewRole] = useState<'CONDUCTOR' | 'DRIVER' | null>(null);

  const [editingBusId, setEditingBusId] = useState<string | null>(null);
  const [coachForm, setCoachForm] = useState<CoachFormValues>(() =>
    createInitialCoachForm()
  );
  const [scheduleForm, setScheduleForm] = useState<ScheduleFormValues>(
    createInitialScheduleForm
  );

  const [loading, setLoading] = useState(true);
  const [submittingCoach, setSubmittingCoach] = useState(false);
  const [submittingSchedule, setSubmittingSchedule] = useState(false);
  const [deactivatingId, setDeactivatingId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState('');
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(
    null
  );

  const loadAll = useCallback(async (showSpinner = true) => {
    if (showSpinner) setLoading(true);
    setLoadError('');
    try {
      const res = await apiClient.get('/admin/fleet-bootstrap');
      const boot = res.data.data as {
        buses?: Array<Record<string, unknown>>;
        schedules?: Array<Record<string, unknown>>;
        layouts?: Array<Record<string, unknown>>;
        operators?: Array<Record<string, unknown>>;
        routes?: Array<Record<string, unknown>>;
        cities?: Array<Record<string, unknown>>;
        stations?: Array<Record<string, unknown>>;
        conductors?: Array<Record<string, unknown>>;
        drivers?: Array<Record<string, unknown>>;
      };
      const busList = boot.buses ?? [];
      const layoutList = boot.layouts ?? [];
      const opList = boot.operators ?? [];
      const routeList = boot.routes ?? [];
      const condList = boot.conductors ?? [];
      const drvList = boot.drivers ?? [];

      setBuses(busList);
      setSchedules(boot.schedules ?? []);
      setLayouts(layoutList);
      setOperators(opList);
      setRoutes(routeList);
      setCities(boot.cities ?? []);
      setStations(boot.stations ?? []);
      setConductors(condList.filter((c) => c.isActive !== false));
      setDrivers(drvList.filter((d) => d.isActive !== false));

      const firstLayout = layoutList[0];
      const defaultSeats = getLayoutSeatsCount(firstLayout);

      setCoachForm((prev) => ({
        ...prev,
        operatorId: prev.operatorId || String(opList[0]?.id ?? ''),
        seatLayoutId: prev.seatLayoutId || String(firstLayout?.id ?? ''),
        totalSeats: prev.seatLayoutId ? prev.totalSeats : defaultSeats,
        amenityOptions: loadStoredAmenityOptions(),
      }));
      setScheduleForm((prev) => {
        if (prev.departureTime) {
          return {
            ...prev,
            busId: prev.busId || String(busList[0]?.id ?? ''),
            routeId: prev.routeId || String(routeList[0]?.id ?? ''),
          };
        }
        const dep = new Date(Date.now() + 86400000);
        dep.setHours(21, 0, 0, 0);
        const arr = new Date(dep.getTime() + 8 * 3600000);
        return {
          ...prev,
          busId: prev.busId || String(busList[0]?.id ?? ''),
          routeId: prev.routeId || String(routeList[0]?.id ?? ''),
          departureTime: toLocalInputValue(dep),
          arrivalTime: toLocalInputValue(arr),
        };
      });
    } catch {
      setLoadError('Unable to load fleet and schedules. Ensure backend is running.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleCategoryChange = (nextCategory: string) => {
    setCoachForm((prev) => ({
      ...prev,
      category: nextCategory,
      isAc: !nextCategory.startsWith('NON_AC'),
      hasSleeper:
        nextCategory.includes('SLEEPER') && nextCategory !== 'VOLVO_MULTI_AXLE',
      hasSeater:
        nextCategory.includes('SEATER') || nextCategory === 'VOLVO_MULTI_AXLE',
      axleType:
        nextCategory === 'VOLVO_MULTI_AXLE' ? 'MULTI_AXLE' : prev.axleType,
    }));
  };

  const handleLayoutChange = (nextLayoutId: string) => {
    const chosen = layouts.find((l) => String(l.id) === nextLayoutId);
    const nextSeats = getLayoutSeatsCount(chosen);
    setCoachForm((prev) => ({
      ...prev,
      seatLayoutId: nextLayoutId,
      totalSeats: nextSeats,
    }));
  };

  const resetCoachForm = () => {
    setEditingBusId(null);
    const chosenLayout =
      layouts.find((l) => String(l.id) === coachForm.seatLayoutId) ?? layouts[0];
    const seatsCount = getLayoutSeatsCount(chosenLayout);
    setCoachForm(
      createInitialCoachForm(
        coachForm.operatorId || String(operators[0]?.id ?? ''),
        coachForm.seatLayoutId || String(layouts[0]?.id ?? ''),
        seatsCount
      )
    );
  };

  const startEditingBus = (bus: Record<string, unknown>) => {
    setActiveTab('coaches');
    setNotice(null);
    setEditingBusId(String(bus.id));
    const rawAmenities = Array.isArray(bus.amenities) ? bus.amenities : [];
    const existingAmenities = rawAmenities
      .map((a) => String((a as { code?: unknown }).code ?? '').toUpperCase())
      .filter(Boolean);
    const storedOptions = loadStoredAmenityOptions();
    const mergedOptions = [...storedOptions];
    for (const raw of rawAmenities) {
      const code = String((raw as { code?: unknown }).code ?? '')
        .trim()
        .toUpperCase();
      const label = String((raw as { label?: unknown }).label ?? '').trim();
      if (!code || !label) continue;
      if (!mergedOptions.some((o) => o.code === code)) {
        mergedOptions.push({ code, label });
      }
    }
    saveStoredAmenityOptions(mergedOptions);

    setCoachForm({
      name: String(bus.name ?? ''),
      busNumber: String(bus.busNumber ?? ''),
      serviceNumber: String(bus.serviceNumber ?? ''),
      busModel: String(bus.busModel ?? ''),
      description: String(bus.description ?? ''),
      operatorId: String(bus.operatorId ?? coachForm.operatorId),
      seatLayoutId: String(bus.seatLayoutId ?? coachForm.seatLayoutId),
      category: String(bus.category ?? 'AC_SLEEPER'),
      axleType: String(bus.axleType ?? 'SINGLE_AXLE'),
      totalSeats: String(bus.totalSeats ?? 30),
      rating: String(bus.rating ?? 4.5),
      gpsDeviceId: String(bus.gpsDeviceId ?? ''),
      isAc: Boolean(bus.isAc),
      hasSleeper: Boolean(bus.hasSleeper),
      hasSeater: Boolean(bus.hasSeater),
      womenFriendly: Boolean(bus.womenFriendly ?? true),
      womenAdjacencyRestricted: Boolean(bus.womenAdjacencyRestricted ?? true),
      womenAllowCompanionBooking: Boolean(bus.womenAllowCompanionBooking ?? true),
      womenPreferenceRequired: Boolean(bus.womenPreferenceRequired ?? false),
      isActive: bus.isActive !== false,
      selectedAmenities: existingAmenities,
      amenityOptions: mergedOptions,
      cancellationPolicy: String(
        bus.cancellationPolicy ?? DEFAULT_CANCELLATION_POLICY
      ),
      passengerPolicy: String(bus.passengerPolicy ?? ''),
      luggagePolicy: String(bus.luggagePolicy ?? ''),
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const saveCoach = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    if (!coachForm.operatorId || !coachForm.seatLayoutId) {
      setNotice({
        tone: 'error',
        text: 'Select both an Operator and a Seat Layout.',
      });
      return;
    }

    setSubmittingCoach(true);
    const amenities = coachForm.amenityOptions
      .filter((a) => coachForm.selectedAmenities.includes(a.code))
      .map((a) => ({ code: a.code, label: a.label }));

    const scalarPayload = {
      operatorId: coachForm.operatorId,
      seatLayoutId: coachForm.seatLayoutId,
      name: coachForm.name.trim(),
      busNumber: coachForm.busNumber.trim().toUpperCase(),
      serviceNumber: coachForm.serviceNumber.trim().toUpperCase() || null,
      busModel: coachForm.busModel.trim() || null,
      description: coachForm.description.trim() || null,
      category: coachForm.category,
      axleType: coachForm.axleType,
      totalSeats: Math.max(1, Number(coachForm.totalSeats) || 30),
      rating: Math.min(5, Math.max(1, Number(coachForm.rating) || 4.5)),
      gpsDeviceId: coachForm.gpsDeviceId.trim() || null,
      isAc: coachForm.isAc,
      hasSleeper: coachForm.hasSleeper,
      hasSeater: coachForm.hasSeater,
      womenFriendly: coachForm.womenFriendly,
      womenAdjacencyRestricted: coachForm.womenAdjacencyRestricted,
      womenAllowCompanionBooking: coachForm.womenAllowCompanionBooking,
      womenPreferenceRequired: coachForm.womenPreferenceRequired,
      isActive: coachForm.isActive,
      cancellationPolicy: coachForm.cancellationPolicy.trim() || null,
      passengerPolicy: coachForm.passengerPolicy.trim() || null,
      luggagePolicy: coachForm.luggagePolicy.trim() || null,
      amenities,
    };

    try {
      if (editingBusId) {
        await apiClient.patch(`/admin/buses/${editingBusId}`, scalarPayload);
        setNotice({ tone: 'success', text: 'Coach details updated successfully.' });
      } else {
        await apiClient.post('/admin/buses', scalarPayload);
        setNotice({ tone: 'success', text: 'New coach registered successfully.' });
      }
      resetCoachForm();
      await loadAll(false);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message ||
        'Failed to save coach details. Check registration number and try again.';
      setNotice({ tone: 'error', text: msg });
    } finally {
      setSubmittingCoach(false);
    }
  };

  const deactivateBus = async (id: string) => {
    setNotice(null);
    setDeactivatingId(id);
    try {
      await apiClient.delete(`/admin/buses/${id}`);
      if (editingBusId === id) {
        resetCoachForm();
      }
      setNotice({ tone: 'success', text: 'Coach deactivated.' });
      await loadAll(false);
    } catch {
      setNotice({ tone: 'error', text: 'Unable to deactivate coach.' });
    } finally {
      setDeactivatingId(null);
    }
  };

  const computeArrival = (routeId: string, depTime: string) => {
    const route = routes.find((r) => String(r.id) === routeId);
    const durationMin = Number(route?.durationMinutes ?? 0);
    const depMs = new Date(depTime).getTime();
    if (durationMin > 0 && !Number.isNaN(depMs)) {
      return toLocalInputValue(new Date(depMs + durationMin * 60000));
    }
    return null;
  };

  const createSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    if (!scheduleForm.busId || !scheduleForm.routeId) {
      setNotice({ tone: 'error', text: 'Select both a Coach and a Route.' });
      return;
    }

    setSubmittingSchedule(true);
    try {
      await apiClient.post('/admin/schedules', {
        busId: scheduleForm.busId,
        routeId: scheduleForm.routeId,
        departureTime: new Date(scheduleForm.departureTime).toISOString(),
        arrivalTime: new Date(scheduleForm.arrivalTime).toISOString(),
        baseFare: Math.max(100, Number(scheduleForm.baseFare) || 999),
      });
      setNotice({ tone: 'success', text: 'Bus schedule created successfully.' });
      await loadAll(false);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || 'Unable to create schedule.';
      setNotice({ tone: 'error', text: msg });
    } finally {
      setSubmittingSchedule(false);
    }
  };

  const assignCrew = async (
    scheduleId: string,
    payload: { conductorId?: string | null; driverId?: string | null },
    label: string
  ) => {
    setNotice(null);
    setAssigningScheduleId(scheduleId);
    try {
      await apiClient.post(`/admin/schedules/${scheduleId}/assign-crew`, payload);
      setNotice({
        tone: 'success',
        text: `${label} assignment updated.`,
      });
      await loadAll(false);
    } catch {
      setNotice({ tone: 'error', text: `Failed to update ${label.toLowerCase()} assignment.` });
    } finally {
      setAssigningScheduleId(null);
    }
  };

  const [routeBusy, setRouteBusy] = useState(false);

  const handleCreateRoute = async (payload: {
    originCityId: string;
    destinationCityId: string;
    distanceKm: number;
    durationMinutes: number;
  }): Promise<string | null> => {
    setNotice(null);
    setRouteBusy(true);
    try {
      const res = await apiClient.post('/admin/routes', payload);
      setNotice({ tone: 'success', text: 'Route created successfully.' });
      await loadAll(false);
      return res.data?.data?.id ? String(res.data.data.id) : null;
    } catch {
      setNotice({ tone: 'error', text: 'Failed to create route.' });
      return null;
    } finally {
      setRouteBusy(false);
    }
  };

  const handleAddBoardingPoint = async (
    routeId: string,
    payload: {
      name: string;
      address: string;
      landmark?: string;
      offsetMinutes: number;
      reportingMinutes: number;
    }
  ) => {
    setNotice(null);
    setRouteBusy(true);
    try {
      await apiClient.post(`/admin/routes/${routeId}/boarding-points`, payload);
      setNotice({ tone: 'success', text: 'Boarding point added to route.' });
      await loadAll(false);
    } catch {
      setNotice({ tone: 'error', text: 'Failed to add boarding point.' });
    } finally {
      setRouteBusy(false);
    }
  };

  const handleDeleteBoardingPoint = async (routeId: string, pointId: string) => {
    setNotice(null);
    setRouteBusy(true);
    try {
      await apiClient.delete(`/admin/routes/${routeId}/boarding-points/${pointId}`);
      setNotice({ tone: 'success', text: 'Boarding point removed.' });
      await loadAll(false);
    } catch {
      setNotice({ tone: 'error', text: 'Failed to delete boarding point.' });
    } finally {
      setRouteBusy(false);
    }
  };

  const handleAddDroppingPoint = async (
    routeId: string,
    payload: {
      name: string;
      address: string;
      landmark?: string;
      offsetMinutes: number;
    }
  ) => {
    setNotice(null);
    setRouteBusy(true);
    try {
      await apiClient.post(`/admin/routes/${routeId}/dropping-points`, payload);
      setNotice({ tone: 'success', text: 'Dropping point added to route.' });
      await loadAll(false);
    } catch {
      setNotice({ tone: 'error', text: 'Failed to add dropping point.' });
    } finally {
      setRouteBusy(false);
    }
  };

  const handleDeleteDroppingPoint = async (routeId: string, pointId: string) => {
    setNotice(null);
    setRouteBusy(true);
    try {
      await apiClient.delete(`/admin/routes/${routeId}/dropping-points/${pointId}`);
      setNotice({ tone: 'success', text: 'Dropping point removed.' });
      await loadAll(false);
    } catch {
      setNotice({ tone: 'error', text: 'Failed to delete dropping point.' });
    } finally {
      setRouteBusy(false);
    }
  };

  const handleSaveStopsTimeline = async (
    routeId: string,
    stops: Array<{
      stationId: string;
      stopOrder: number;
      offsetMinutes: number;
      landmark?: string;
    }>
  ) => {
    setNotice(null);
    setRouteBusy(true);
    try {
      await apiClient.put(`/admin/routes/${routeId}/stops`, { stops });
      setNotice({ tone: 'success', text: 'Route stop timeline saved.' });
      await loadAll(false);
    } catch {
      setNotice({ tone: 'error', text: 'Failed to save route timeline.' });
    } finally {
      setRouteBusy(false);
    }
  };

  if (loading && buses.length === 0 && schedules.length === 0) {
    return <BusLoadingState message="Loading coaches, layouts & schedules..." />;
  }

  if (loadError && buses.length === 0) {
    return (
      <div className="p-5 md:p-7">
        <ErrorStateCard message={loadError} onRetry={() => loadAll()} />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        badge={
          <>
            <Bus size={12} className="text-[#C62835]" />
            <span>FLEET MANAGEMENT</span>
          </>
        }
        title="Buses, Seat Layouts & Schedules"
        subtitle={`${buses.length} active coaches · ${schedules.length} schedules · ${routes.length} routes · ${operators.length} operators`}
        actions={
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:justify-end">
            <div className="grid w-full grid-cols-2 gap-1.5 rounded-2xl bg-[#F3F4F5] p-1.5 sm:inline-flex sm:w-auto sm:flex-wrap sm:gap-1 sm:rounded-full sm:p-1">
              <button
                type="button"
                onClick={() => setActiveTab('coaches')}
                className={`cursor-pointer truncate rounded-xl border-0 px-3 py-2 text-center text-xs font-semibold transition sm:rounded-full sm:px-3.5 sm:py-1.5 ${
                  activeTab === 'coaches'
                    ? 'bg-[#24272B] text-white shadow-xs'
                    : 'bg-white/70 text-[#555A60] hover:text-[#24272B] sm:bg-transparent'
                }`}
              >
                Coaches ({buses.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('schedules')}
                className={`cursor-pointer truncate rounded-xl border-0 px-3 py-2 text-center text-xs font-semibold transition sm:rounded-full sm:px-3.5 sm:py-1.5 ${
                  activeTab === 'schedules'
                    ? 'bg-[#24272B] text-white shadow-xs'
                    : 'bg-white/70 text-[#555A60] hover:text-[#24272B] sm:bg-transparent'
                }`}
              >
                Schedules ({schedules.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('routes')}
                className={`cursor-pointer truncate rounded-xl border-0 px-3 py-2 text-center text-xs font-semibold transition sm:rounded-full sm:px-3.5 sm:py-1.5 ${
                  activeTab === 'routes'
                    ? 'bg-[#24272B] text-white shadow-xs'
                    : 'bg-white/70 text-[#555A60] hover:text-[#24272B] sm:bg-transparent'
                }`}
              >
                Routes &amp; Points ({routes.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('crew')}
                className={`cursor-pointer truncate rounded-xl border-0 px-3 py-2 text-center text-xs font-semibold transition sm:rounded-full sm:px-3.5 sm:py-1.5 ${
                  activeTab === 'crew'
                    ? 'bg-[#24272B] text-white shadow-xs'
                    : 'bg-white/70 text-[#555A60] hover:text-[#24272B] sm:bg-transparent'
                }`}
              >
                Daily Crew &amp; Buses
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('women-safety')}
                className={`col-span-2 cursor-pointer truncate rounded-xl border-0 px-3 py-2 text-center text-xs font-semibold transition sm:col-auto sm:rounded-full sm:px-3.5 sm:py-1.5 ${
                  activeTab === 'women-safety'
                    ? 'bg-[#BE185D] text-white shadow-xs'
                    : 'bg-[#FDF2F8] text-[#BE185D] hover:bg-[#FCE7F3] sm:bg-transparent'
                }`}
              >
                Women Safety
              </button>
            </div>

            <button
              type="button"
              onClick={() => loadAll(false)}
              disabled={loading}
              className="inline-flex w-full shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border-0 bg-[#24272B] px-4 py-2 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-60 sm:w-auto"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              <span>{loading ? 'Refreshing...' : 'Refresh'}</span>
            </button>
          </div>
        }
      />

      <div className="space-y-5 p-4 sm:p-5 lg:p-7">
        {notice && (
          <div
            className={`flex items-center gap-2 rounded-2xl border px-4 py-3 text-sm font-semibold ${
              notice.tone === 'success'
                ? 'border-[#23865B]/25 bg-[#23865B]/10 text-[#23865B]'
                : 'border-[#D84040]/25 bg-[#D84040]/10 text-[#D84040]'
            }`}
          >
            {notice.tone === 'success' ? (
              <CheckCircle2 size={17} />
            ) : (
              <AlertCircle size={17} />
            )}
            <span>{notice.text}</span>
          </div>
        )}

        {activeTab === 'coaches' ? (
          <>
            <CoachFormCard
              editingBusId={editingBusId}
              values={coachForm}
              operators={operators}
              layouts={layouts}
              submitting={submittingCoach}
              onChange={setCoachForm}
              onCategoryChange={handleCategoryChange}
              onLayoutChange={handleLayoutChange}
              onCancelEdit={resetCoachForm}
              onSubmit={saveCoach}
            />
            <ActiveCoachesTable
              buses={buses}
              deactivatingId={deactivatingId}
              onEdit={startEditingBus}
              onDeactivate={deactivateBus}
            />
          </>
        ) : activeTab === 'schedules' ? (
          <>
            <ScheduleFormCard
              values={scheduleForm}
              buses={buses}
              routes={routes}
              submitting={submittingSchedule}
              onChange={setScheduleForm}
              onRouteChange={(routeId) => {
                const nextArr = computeArrival(routeId, scheduleForm.departureTime);
                setScheduleForm((prev) => ({
                  ...prev,
                  routeId,
                  arrivalTime: nextArr ?? prev.arrivalTime,
                }));
              }}
              onDepartureChange={(departureTime) => {
                const nextArr = computeArrival(scheduleForm.routeId, departureTime);
                setScheduleForm((prev) => ({
                  ...prev,
                  departureTime,
                  arrivalTime: nextArr ?? prev.arrivalTime,
                }));
              }}
              onSubmit={createSchedule}
            />
            <SchedulesTable
              schedules={schedules}
              conductors={conductors}
              drivers={drivers}
              assigningScheduleId={assigningScheduleId}
              defaultDayTab="today"
              onAssignConductor={(scheduleId, cid) =>
                assignCrew(scheduleId, { conductorId: cid || null }, 'Conductor')
              }
              onAssignDriver={(scheduleId, did) =>
                assignCrew(scheduleId, { driverId: did || null }, 'Driver')
              }
              onOpenQuickAddCrew={(role) => setQuickCrewRole(role)}
            />
          </>
        ) : activeTab === 'routes' ? (
          <RouteTimelineManager
            routes={routes}
            cities={cities}
            stations={stations}
            busy={routeBusy}
            onCreateRoute={handleCreateRoute}
            onAddBoardingPoint={handleAddBoardingPoint}
            onDeleteBoardingPoint={handleDeleteBoardingPoint}
            onAddDroppingPoint={handleAddDroppingPoint}
            onDeleteDroppingPoint={handleDeleteDroppingPoint}
            onSaveStopsTimeline={handleSaveStopsTimeline}
          />
        ) : activeTab === 'women-safety' ? (
          <WomenSafetyPanel
            onNotify={(tone, text) => setNotice({ tone, text })}
          />
        ) : (
          <SchedulesTable
            schedules={schedules}
            conductors={conductors}
            drivers={drivers}
            assigningScheduleId={assigningScheduleId}
            defaultDayTab="today"
            onAssignConductor={(scheduleId, cid) =>
              assignCrew(scheduleId, { conductorId: cid || null }, 'Conductor')
            }
            onAssignDriver={(scheduleId, did) =>
              assignCrew(scheduleId, { driverId: did || null }, 'Driver')
            }
            onOpenQuickAddCrew={(role) => setQuickCrewRole(role)}
          />
        )}
      </div>

      <QuickCreateCrewModal
        open={quickCrewRole !== null}
        initialRole={quickCrewRole ?? 'CONDUCTOR'}
        operators={operators}
        onClose={() => setQuickCrewRole(null)}
        onCreated={async (_role, msg) => {
          setNotice({ tone: 'success', text: msg });
          await loadAll();
        }}
      />
    </div>
  );
}
