'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Clock,
  MapPin,
  Navigation,
  Plus,
  Route,
  Save,
  Trash2,
} from 'lucide-react';
import { CustomSelect } from '@/components/ui/CustomSelect';
import { EmptyStateCard } from '@/components/ui/AppStateViews';
import { FLEET_FIELD_CLS } from './types';

interface RouteTimelineManagerProps {
  routes: Array<Record<string, unknown>>;
  cities: Array<Record<string, unknown>>;
  stations: Array<Record<string, unknown>>;
  busy: boolean;
  onCreateRoute: (payload: {
    originCityId: string;
    destinationCityId: string;
    distanceKm: number;
    durationMinutes: number;
  }) => Promise<string | null>;
  onAddBoardingPoint: (
    routeId: string,
    payload: {
      name: string;
      address: string;
      landmark?: string;
      offsetMinutes: number;
      reportingMinutes: number;
    }
  ) => Promise<void>;
  onDeleteBoardingPoint: (routeId: string, pointId: string) => Promise<void>;
  onAddDroppingPoint: (
    routeId: string,
    payload: {
      name: string;
      address: string;
      landmark?: string;
      offsetMinutes: number;
    }
  ) => Promise<void>;
  onDeleteDroppingPoint: (routeId: string, pointId: string) => Promise<void>;
  onSaveStopsTimeline: (
    routeId: string,
    stops: Array<{
      stationId: string;
      stopOrder: number;
      offsetMinutes: number;
      landmark?: string;
    }>
  ) => Promise<void>;
}

export function RouteTimelineManager({
  routes,
  cities,
  stations,
  busy,
  onCreateRoute,
  onAddBoardingPoint,
  onDeleteBoardingPoint,
  onAddDroppingPoint,
  onDeleteDroppingPoint,
  onSaveStopsTimeline,
}: RouteTimelineManagerProps) {
  const [selectedRouteId, setSelectedRouteId] = useState('');

  // Create Route form
  const [showNewRoute, setShowNewRoute] = useState(false);
  const [originCityId, setOriginCityId] = useState('');
  const [destCityId, setDestCityId] = useState('');
  const [distanceKm, setDistanceKm] = useState('450');
  const [durationMinutes, setDurationMinutes] = useState('480');

  // Add Boarding Point form
  const [bpName, setBpName] = useState('');
  const [bpAddress, setBpAddress] = useState('');
  const [bpLandmark, setBpLandmark] = useState('');
  const [bpOffset, setBpOffset] = useState('0');
  const [bpReporting, setBpReporting] = useState('15');

  // Add Dropping Point form
  const [dpName, setDpName] = useState('');
  const [dpAddress, setDpAddress] = useState('');
  const [dpLandmark, setDpLandmark] = useState('');
  const [dpOffset, setDpOffset] = useState('480');

  // Intermediate Route Stops timeline
  const [stopsDraft, setStopsDraft] = useState<
    Array<{ stationId: string; offsetMinutes: number; landmark: string }>
  >([]);
  const [newStopStationId, setNewStopStationId] = useState('');
  const [newStopOffset, setNewStopOffset] = useState('120');
  const [newStopLandmark, setNewStopLandmark] = useState('');

  useEffect(() => {
    if (!selectedRouteId && routes[0]?.id) {
      setSelectedRouteId(String(routes[0].id));
    }
  }, [routes, selectedRouteId]);

  useEffect(() => {
    if (!originCityId && cities[0]?.id) setOriginCityId(String(cities[0].id));
    if (!destCityId && cities[1]?.id) setDestCityId(String(cities[1].id));
  }, [cities, originCityId, destCityId]);

  useEffect(() => {
    if (!newStopStationId && stations[0]?.id) {
      setNewStopStationId(String(stations[0].id));
    }
  }, [stations, newStopStationId]);

  const activeRoute = useMemo(
    () => routes.find((r) => String(r.id) === selectedRouteId) ?? routes[0],
    [routes, selectedRouteId]
  );

  const boardingPoints = (
    (activeRoute?.boardingPoints as Array<Record<string, unknown>> | undefined) ?? []
  ).slice();
  const droppingPoints = (
    (activeRoute?.droppingPoints as Array<Record<string, unknown>> | undefined) ?? []
  ).slice();

  useEffect(() => {
    const rawStops =
      (activeRoute?.stops as Array<Record<string, unknown>> | undefined) ?? [];
    setStopsDraft(
      rawStops.map((s) => ({
        stationId: String(s.stationId ?? ''),
        offsetMinutes: Number(s.offsetMinutes ?? 0),
        landmark: String(s.landmark ?? ''),
      }))
    );
    if (activeRoute?.durationMinutes) {
      setDpOffset(String(activeRoute.durationMinutes));
    }
  }, [activeRoute]);

  const combinedTimeline = useMemo(() => {
    const items: Array<{
      kind: 'BOARDING' | 'STOP' | 'DROPPING';
      title: string;
      subtitle: string;
      offsetMinutes: number;
    }> = [];

    for (const bp of boardingPoints) {
      items.push({
        kind: 'BOARDING',
        title: String(bp.name ?? ''),
        subtitle: `Boarding • ${String(bp.address ?? '')}`,
        offsetMinutes: Number(bp.offsetMinutes ?? 0),
      });
    }
    for (const st of stopsDraft) {
      const station = stations.find((s) => String(s.id) === st.stationId);
      items.push({
        kind: 'STOP',
        title: String(station?.name ?? 'Route Stop'),
        subtitle: st.landmark || String(station?.address ?? 'Transit Stop'),
        offsetMinutes: st.offsetMinutes,
      });
    }
    for (const dp of droppingPoints) {
      items.push({
        kind: 'DROPPING',
        title: String(dp.name ?? ''),
        subtitle: `Dropping • ${String(dp.address ?? '')}`,
        offsetMinutes: Number(dp.offsetMinutes ?? 0),
      });
    }
    return items.sort((a, b) => a.offsetMinutes - b.offsetMinutes);
  }, [boardingPoints, droppingPoints, stopsDraft, stations]);

  const submitCreateRoute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!originCityId || !destCityId || originCityId === destCityId) return;
    const newId = await onCreateRoute({
      originCityId,
      destinationCityId: destCityId,
      distanceKm: Math.max(10, Number(distanceKm) || 350),
      durationMinutes: Math.max(30, Number(durationMinutes) || 480),
    });
    if (newId) {
      setSelectedRouteId(newId);
      setShowNewRoute(false);
    }
  };

  const submitBoardingPoint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRoute?.id || !bpName.trim() || !bpAddress.trim()) return;
    await onAddBoardingPoint(String(activeRoute.id), {
      name: bpName.trim(),
      address: bpAddress.trim(),
      landmark: bpLandmark.trim() || undefined,
      offsetMinutes: Math.max(0, Number(bpOffset) || 0),
      reportingMinutes: Math.max(5, Number(bpReporting) || 15),
    });
    setBpName('');
    setBpAddress('');
    setBpLandmark('');
  };

  const submitDroppingPoint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRoute?.id || !dpName.trim() || !dpAddress.trim()) return;
    await onAddDroppingPoint(String(activeRoute.id), {
      name: dpName.trim(),
      address: dpAddress.trim(),
      landmark: dpLandmark.trim() || undefined,
      offsetMinutes: Math.max(0, Number(dpOffset) || 0),
    });
    setDpName('');
    setDpAddress('');
    setDpLandmark('');
  };

  const addStopRow = () => {
    if (!newStopStationId) return;
    setStopsDraft((prev) =>
      [
        ...prev,
        {
          stationId: newStopStationId,
          offsetMinutes: Math.max(0, Number(newStopOffset) || 0),
          landmark: newStopLandmark.trim(),
        },
      ].sort((a, b) => a.offsetMinutes - b.offsetMinutes)
    );
    setNewStopLandmark('');
  };

  return (
    <div className="space-y-6">
      <section className="rounded-[24px] border border-[#E1E4E7] bg-white p-4 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="m-0 flex items-center gap-2 font-display text-lg font-bold text-[#24272B]">
              <Route size={18} className="text-[#C62835]" />
              <span>Routes, Boarding/Dropping Points &amp; Timelines</span>
            </h2>
            <p className="mb-0 mt-0.5 text-xs text-[#737980]">
              Configure pickup points, drop points, and stop offset timelines relative to schedule departure time
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowNewRoute((v) => !v)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border-0 bg-[#24272B] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#C62835]"
          >
            <Plus size={14} />
            <span>{showNewRoute ? 'Close Route Form' : 'New Route'}</span>
          </button>
        </div>

        {showNewRoute && (
          <form
            onSubmit={submitCreateRoute}
            className="mb-5 grid grid-cols-1 gap-3.5 rounded-2xl border border-[#E1E4E7] bg-[#F8F9FA] p-4 sm:grid-cols-2 lg:grid-cols-5"
          >
            <CustomSelect
              label="Origin City"
              searchable
              value={originCityId}
              onChange={setOriginCityId}
              options={cities.map((c) => ({
                value: String(c.id),
                label: String(c.name),
                hint: String(c.code ?? ''),
              }))}
            />
            <CustomSelect
              label="Destination City"
              searchable
              value={destCityId}
              onChange={setDestCityId}
              options={cities.map((c) => ({
                value: String(c.id),
                label: String(c.name),
                hint: String(c.code ?? ''),
              }))}
            />
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#555A60]">
                Distance (km)
              </label>
              <input
                type="number"
                min={10}
                className={FLEET_FIELD_CLS}
                value={distanceKm}
                onChange={(e) => setDistanceKm(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#555A60]">
                Duration (mins)
              </label>
              <input
                type="number"
                min={30}
                className={FLEET_FIELD_CLS}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
                required
              />
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                disabled={busy}
                className="w-full cursor-pointer rounded-full border-0 bg-[#C62835] px-4 py-3 text-xs font-bold text-white transition hover:bg-[#AE1F2B] disabled:opacity-60"
              >
                Create Route
              </button>
            </div>
          </form>
        )}

        {routes.length === 0 ? (
          <EmptyStateCard
            title="No routes created yet"
            subtitle="Create your first city-to-city route above to add boarding & dropping points."
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
            <CustomSelect
              label="Select Route to Manage"
              searchable
              searchPlaceholder="Search origin or destination city..."
              value={String(activeRoute?.id ?? '')}
              onChange={setSelectedRouteId}
              options={routes.map((r) => {
                const origin = r.originCity as { name?: string } | undefined;
                const dest = r.destinationCity as { name?: string } | undefined;
                return {
                  value: String(r.id),
                  label: `${String(origin?.name ?? '')} → ${String(dest?.name ?? '')}`,
                  hint: `${String(r.distanceKm ?? 0)} km · ${String(r.durationMinutes ?? 0)}m`,
                };
              })}
            />
            <div className="flex items-center gap-3 rounded-2xl border border-[#E1E4E7] bg-[#F8F9FA] px-4 py-3 text-xs">
              <Clock size={16} className="shrink-0 text-[#C62835]" />
              <div>
                <div className="font-bold text-[#24272B]">
                  {boardingPoints.length} Boarding · {droppingPoints.length} Dropping ·{' '}
                  {stopsDraft.length} Stops
                </div>
                <div className="text-[#737980]">
                  Offsets auto-calculate exact stop clock times for each departure!
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {activeRoute && (
        <>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Boarding Points Card */}
            <section className="rounded-[24px] border border-[#E1E4E7] bg-white p-4 sm:p-6">
              <h3 className="m-0 flex items-center gap-2 font-display text-base font-bold text-[#24272B]">
                <MapPin size={16} className="text-[#C62835]" />
                <span>Boarding Points ({boardingPoints.length})</span>
              </h3>
              <p className="mb-4 mt-0.5 text-xs text-[#737980]">
                Pickup stops shown to passengers before seat checkout
              </p>

              <div className="mb-4 space-y-2">
                {boardingPoints.length === 0 ? (
                  <div className="rounded-xl bg-[#F8F9FA] p-3 text-xs text-[#737980]">
                    No boarding points added yet for this route.
                  </div>
                ) : (
                  boardingPoints.map((bp) => (
                    <div
                      key={String(bp.id)}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[#E1E4E7] p-3 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-[#24272B]">
                          {String(bp.name)}{' '}
                          <span className="ml-1 rounded-full bg-[#C62835]/10 px-2 py-0.5 text-[10px] font-bold text-[#C62835]">
                            +{String(bp.offsetMinutes ?? 0)} mins
                          </span>
                        </div>
                        <div className="truncate text-[#737980]">
                          {String(bp.address ?? '')}
                          {bp.landmark ? ` (${String(bp.landmark)})` : ''} · Report{' '}
                          {String(bp.reportingMinutes ?? 15)}m early
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          onDeleteBoardingPoint(String(activeRoute.id), String(bp.id))
                        }
                        className="cursor-pointer rounded-lg border border-[#E1E4E7] bg-white p-1.5 text-[#737980] hover:border-[#D84040] hover:text-[#D84040]"
                        title="Delete boarding point"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))
                )}
              </div>

              <form onSubmit={submitBoardingPoint} className="space-y-2.5 border-t border-[#E1E4E7] pt-4">
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <input
                    className={FLEET_FIELD_CLS}
                    placeholder="Pickup Name (e.g. Miyapur X Roads)"
                    value={bpName}
                    onChange={(e) => setBpName(e.target.value)}
                    required
                  />
                  <input
                    className={FLEET_FIELD_CLS}
                    placeholder="Address (e.g. NH65 Metro Pillar 12)"
                    value={bpAddress}
                    onChange={(e) => setBpAddress(e.target.value)}
                    required
                  />
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <input
                    className={FLEET_FIELD_CLS}
                    placeholder="Landmark (Optional)"
                    value={bpLandmark}
                    onChange={(e) => setBpLandmark(e.target.value)}
                  />
                  <input
                    type="number"
                    min={0}
                    className={FLEET_FIELD_CLS}
                    placeholder="Offset mins (e.g. 15)"
                    value={bpOffset}
                    onChange={(e) => setBpOffset(e.target.value)}
                  />
                  <input
                    type="number"
                    min={5}
                    className={FLEET_FIELD_CLS}
                    placeholder="Report early (15m)"
                    value={bpReporting}
                    onChange={(e) => setBpReporting(e.target.value)}
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border-0 bg-[#C62835] px-4 py-2 text-xs font-bold text-white hover:bg-[#AE1F2B] disabled:opacity-60"
                >
                  <Plus size={14} />
                  <span>Add Boarding Point</span>
                </button>
              </form>
            </section>

            {/* Dropping Points Card */}
            <section className="rounded-[24px] border border-[#E1E4E7] bg-white p-4 sm:p-6">
              <h3 className="m-0 flex items-center gap-2 font-display text-base font-bold text-[#24272B]">
                <Navigation size={16} className="text-[#23865B]" />
                <span>Dropping Points ({droppingPoints.length})</span>
              </h3>
              <p className="mb-4 mt-0.5 text-xs text-[#737980]">
                Destination drop stops &amp; arrival offset minutes from departure
              </p>

              <div className="mb-4 space-y-2">
                {droppingPoints.length === 0 ? (
                  <div className="rounded-xl bg-[#F8F9FA] p-3 text-xs text-[#737980]">
                    No dropping points added yet for this route.
                  </div>
                ) : (
                  droppingPoints.map((dp) => (
                    <div
                      key={String(dp.id)}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[#E1E4E7] p-3 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-[#24272B]">
                          {String(dp.name)}{' '}
                          <span className="ml-1 rounded-full bg-[#23865B]/12 px-2 py-0.5 text-[10px] font-bold text-[#23865B]">
                            +{String(dp.offsetMinutes ?? 0)} mins
                          </span>
                        </div>
                        <div className="truncate text-[#737980]">
                          {String(dp.address ?? '')}
                          {dp.landmark ? ` (${String(dp.landmark)})` : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          onDeleteDroppingPoint(String(activeRoute.id), String(dp.id))
                        }
                        className="cursor-pointer rounded-lg border border-[#E1E4E7] bg-white p-1.5 text-[#737980] hover:border-[#D84040] hover:text-[#D84040]"
                        title="Delete dropping point"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))
                )}
              </div>

              <form onSubmit={submitDroppingPoint} className="space-y-2.5 border-t border-[#E1E4E7] pt-4">
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <input
                    className={FLEET_FIELD_CLS}
                    placeholder="Drop Name (e.g. Silk Board)"
                    value={dpName}
                    onChange={(e) => setDpName(e.target.value)}
                    required
                  />
                  <input
                    className={FLEET_FIELD_CLS}
                    placeholder="Address (e.g. Outer Ring Rd Flyover)"
                    value={dpAddress}
                    onChange={(e) => setDpAddress(e.target.value)}
                    required
                  />
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <input
                    className={FLEET_FIELD_CLS}
                    placeholder="Landmark (Optional)"
                    value={dpLandmark}
                    onChange={(e) => setDpLandmark(e.target.value)}
                  />
                  <input
                    type="number"
                    min={0}
                    className={FLEET_FIELD_CLS}
                    placeholder="Offset mins (e.g. 480)"
                    value={dpOffset}
                    onChange={(e) => setDpOffset(e.target.value)}
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border-0 bg-[#23865B] px-4 py-2 text-xs font-bold text-white hover:opacity-90 disabled:opacity-60"
                >
                  <Plus size={14} />
                  <span>Add Dropping Point</span>
                </button>
              </form>
            </section>
          </div>

          {/* Combined Route Timeline & Intermediate Stops */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className="rounded-[24px] border border-[#E1E4E7] bg-white p-4 sm:p-6">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div>
                  <h3 className="m-0 font-display text-base font-bold text-[#24272B]">
                    Intermediate Corridor Stops ({stopsDraft.length})
                  </h3>
                  <p className="mb-0 mt-0.5 text-xs text-[#737980]">
                    Add mid-route stations &amp; offset timings for live passenger tracking timeline
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    onSaveStopsTimeline(
                      String(activeRoute.id),
                      stopsDraft.map((s, idx) => ({
                        stationId: s.stationId,
                        stopOrder: idx + 1,
                        offsetMinutes: s.offsetMinutes,
                        landmark: s.landmark || undefined,
                      }))
                    )
                  }
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border-0 bg-[#24272B] px-4 py-2 text-xs font-bold text-white hover:bg-[#C62835] disabled:opacity-60"
                >
                  <Save size={13} />
                  <span>Save Stops</span>
                </button>
              </div>

              <div className="mb-4 space-y-2">
                {stopsDraft.map((st, idx) => {
                  const station = stations.find((s) => String(s.id) === st.stationId);
                  return (
                    <div
                      key={`${st.stationId}-${idx}`}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[#E1E4E7] p-3 text-xs"
                    >
                      <div>
                        <span className="mr-2 rounded bg-[#24272B] px-1.5 py-0.5 text-[10px] font-bold text-white">
                          #{idx + 1}
                        </span>
                        <span className="font-bold text-[#24272B]">
                          {String(station?.name ?? st.stationId)}
                        </span>
                        <span className="ml-2 font-semibold text-[#C62835]">
                          +{st.offsetMinutes} mins
                        </span>
                        {st.landmark ? (
                          <span className="ml-2 text-[#737980]">({st.landmark})</span>
                        ) : null}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setStopsDraft((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="cursor-pointer rounded-lg border border-[#E1E4E7] bg-white p-1.5 text-[#737980] hover:text-[#D84040]"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  );
                })}
              </div>

              {stations.length > 0 && (
                <div className="grid grid-cols-1 gap-2.5 border-t border-[#E1E4E7] pt-4 sm:grid-cols-3">
                  <CustomSelect
                    searchable
                    size="compact"
                    value={newStopStationId}
                    onChange={setNewStopStationId}
                    placeholder="Select station"
                    options={stations.map((s) => ({
                      value: String(s.id),
                      label: String(s.name),
                    }))}
                  />
                  <input
                    type="number"
                    min={0}
                    className={FLEET_FIELD_CLS}
                    placeholder="Offset mins (e.g. 120)"
                    value={newStopOffset}
                    onChange={(e) => setNewStopOffset(e.target.value)}
                  />
                  <div className="flex gap-2">
                    <input
                      className={FLEET_FIELD_CLS}
                      placeholder="Landmark"
                      value={newStopLandmark}
                      onChange={(e) => setNewStopLandmark(e.target.value)}
                    />
                    <button
                      type="button"
                      onClick={addStopRow}
                      className="shrink-0 cursor-pointer rounded-xl border-0 bg-[#24272B] px-3 text-xs font-bold text-white"
                    >
                      + Stop
                    </button>
                  </div>
                </div>
              )}
            </section>

            {/* Timeline Preview */}
            <section className="rounded-[24px] border border-[#E1E4E7] bg-white p-4 sm:p-6">
              <h3 className="m-0 font-display text-base font-bold text-[#24272B]">
                Live Journey Timeline Preview
              </h3>
              <p className="mb-4 mt-0.5 text-xs text-[#737980]">
                Chronological sequence shown to passengers &amp; live GPS tracking
              </p>

              {combinedTimeline.length === 0 ? (
                <div className="rounded-xl bg-[#F8F9FA] p-4 text-xs text-[#737980]">
                  Add boarding, intermediate stop, or dropping points to preview the timeline.
                </div>
              ) : (
                <div className="space-y-3 border-l-2 border-[#E1E4E7] pl-4">
                  {combinedTimeline.map((item, i) => (
                    <div key={`${item.kind}-${i}`} className="relative">
                      <span
                        className={`absolute -left-[23px] top-1 h-3 w-3 rounded-full border-2 border-white ${
                          item.kind === 'BOARDING'
                            ? 'bg-[#C62835]'
                            : item.kind === 'DROPPING'
                              ? 'bg-[#23865B]'
                              : 'bg-[#24272B]'
                        }`}
                      />
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-[#24272B]">{item.title}</span>
                        <span className="rounded-full bg-[#F3F4F5] px-2 py-0.5 font-mono text-[10.5px] font-bold text-[#555A60]">
                          Dep +{item.offsetMinutes}m
                        </span>
                      </div>
                      <div className="text-[11.5px] text-[#737980]">{item.subtitle}</div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
