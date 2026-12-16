'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bus,
  CheckCircle2,
  Grid3X3,
  Image as ImageIcon,
  Lock,
  Navigation,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import { apiClient } from '@/lib/apiClient';
import { BusLoadingState, ErrorStateCard } from '@/components/ui/AppStateViews';
import { PageHeader } from '@/components/ui/PageHeader';
import { CustomSelect } from '@/components/ui/CustomSelect';

type DesignerTab = 'layout' | 'blocks' | 'photos' | 'telemetry';

interface CellSlot {
  row: number;
  column: number;
  seatNumber: string;
  objectType: string;
  seatType: 'SEATER' | 'SLEEPER';
  priceMultiplier: number;
}

export default function DesignerControlPage() {
  const [tab, setTab] = useState<DesignerTab>('layout');
  const [schedules, setSchedules] = useState<Array<Record<string, unknown>>>([]);
  const [buses, setBuses] = useState<Array<Record<string, unknown>>>([]);
  const [telemetry, setTelemetry] = useState<Array<Record<string, unknown>>>([]);
  const [incidents, setIncidents] = useState<Array<Record<string, unknown>>>([]);

  // Layout Designer state
  const [layoutName, setLayoutName] = useState('Custom Sleeper 2+1');
  const [rows, setRows] = useState(6);
  const [cols, setCols] = useState(4);
  const [deck, setDeck] = useState<'LOWER' | 'UPPER'>('LOWER');
  const [brush, setBrush] = useState<'SEAT' | 'DRIVER_CABIN' | 'STAIRCASE' | 'TOILET' | 'EMPTY'>('SEAT');
  const [grid, setGrid] = useState<CellSlot[]>([]);

  // Seat blocking & bus replacement
  const [selectedScheduleId, setSelectedScheduleId] = useState('');
  const [scheduleSeats, setScheduleSeats] = useState<Array<Record<string, unknown>>>([]);
  const [blockReason, setBlockReason] = useState('Maintenance Hold');
  const [replacementBusId, setReplacementBusId] = useState('');
  const [replacementPreview, setReplacementPreview] = useState<Record<string, unknown> | null>(null);

  // Bus photos
  const [photoBusId, setPhotoBusId] = useState('');
  const [photoCategory, setPhotoCategory] = useState<'FRONT' | 'SIDE' | 'REAR' | 'INTERIOR' | 'BERTH' | 'WASHROOM'>('FRONT');
  const [photoUrl, setPhotoUrl] = useState('');
  const [photoIsActual, setPhotoIsActual] = useState(true);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const initGrid = useCallback((r: number, c: number) => {
    const cells: CellSlot[] = [];
    for (let row = 0; row < r; row++) {
      for (let col = 0; col < c; col++) {
        cells.push({
          row,
          column: col,
          seatNumber: `L${row * c + col + 1}`,
          objectType: 'SEAT',
          seatType: 'SLEEPER',
          priceMultiplier: 1.0,
        });
      }
    }
    setGrid(cells);
  }, []);

  useEffect(() => {
    initGrid(rows, cols);
  }, [rows, cols, initGrid]);

  const loadScheduleSeats = useCallback(async (schId: string) => {
    if (!schId) return;
    try {
      const res = await apiClient.get(`/schedules/${schId}/seats`);
      setScheduleSeats((res.data?.data?.seats as Array<Record<string, unknown>>) ?? []);
    } catch {
      setScheduleSeats([]);
    }
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [schRes, busRes, telRes, incRes] = await Promise.all([
        apiClient.get('/admin/schedules'),
        apiClient.get('/admin/buses'),
        apiClient.get('/admin/fleet-telemetry'),
        apiClient.get('/admin/incidents'),
      ]);
      const schList = (schRes.data?.data as Array<Record<string, unknown>>) ?? [];
      const busList = (busRes.data?.data as Array<Record<string, unknown>>) ?? [];
      setSchedules(schList);
      setBuses(busList);
      setTelemetry((telRes.data?.data as Array<Record<string, unknown>>) ?? []);
      setIncidents((incRes.data?.data as Array<Record<string, unknown>>) ?? []);
      const schId = selectedScheduleId || (schList[0]?.id ? String(schList[0].id) : '');
      if (schId) {
        setSelectedScheduleId(schId);
        await loadScheduleSeats(schId);
      }
      if (!photoBusId && busList[0]?.id) {
        setPhotoBusId(String(busList[0].id));
        setReplacementBusId(String(busList[0].id));
      }
    } catch {
      setError('Failed to load layout designer and fleet controls.');
    } finally {
      setLoading(false);
    }
  }, [selectedScheduleId, photoBusId, loadScheduleSeats]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const paintCell = (idx: number) => {
    setGrid((prev) =>
      prev.map((cell, i) =>
        i === idx
          ? {
              ...cell,
              objectType: brush,
              seatNumber:
                brush === 'SEAT'
                  ? `${deck[0]}${idx + 1}`
                  : `${brush.slice(0, 3)}-${idx + 1}`,
            }
          : cell
      )
    );
  };

  const saveLayout = async () => {
    const activeCells = grid.filter((g) => g.objectType !== 'EMPTY');
    await apiClient.post('/admin/seat-layouts', {
      name: `${layoutName.trim()} (${Date.now().toString().slice(-4)})`,
      totalDecks: 1,
      rows,
      columns: cols,
      seats: activeCells.map((c) => ({
        seatNumber: c.seatNumber,
        deck,
        row: c.row,
        column: c.column,
        seatType: c.seatType,
        berthType: c.seatType === 'SEATER' ? 'LOWER_SEATER' : 'LOWER_SINGLE_SLEEPER',
        objectType: c.objectType,
        label: c.objectType === 'SEAT' ? null : c.objectType,
        priceMultiplier: c.priceMultiplier,
      })),
    });
    setNotice('Visual seat layout saved & ready for buses.');
    await loadAll();
  };

  const blockSeat = async (seatId: string) => {
    await apiClient.post(`/admin/schedules/${selectedScheduleId}/seat-blocks`, {
      seatIds: [seatId],
      reason: blockReason,
    });
    setNotice('Seat blocked live.');
    await loadScheduleSeats(selectedScheduleId);
  };

  const previewReplacement = async () => {
    if (!selectedScheduleId || !replacementBusId) return;
    const res = await apiClient.get(
      `/admin/schedules/${selectedScheduleId}/replacement-preview`,
      { params: { replacementBusId } }
    );
    setReplacementPreview((res.data?.data as Record<string, unknown>) ?? null);
  };

  const replaceBus = async () => {
    if (!selectedScheduleId || !replacementBusId) return;
    const res = await apiClient.post(`/admin/schedules/${selectedScheduleId}/replace-bus`, {
      newBusId: replacementBusId,
      reason: 'Operational coach swap',
    });
    setReplacementPreview(null);
    setNotice(`Replaced coach cleanly (${res.data?.data?.remappedCount ?? 0} seats mapped).`);
    await loadAll();
  };

  const selectedPhotoBus = buses.find((b) => String(b.id) === photoBusId);
  const selectedBusPhotos = Array.isArray(selectedPhotoBus?.photoManifest)
    ? (selectedPhotoBus.photoManifest as Array<Record<string, unknown>>)
    : [];

  const savePhoto = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!photoBusId || !photoUrl.trim()) return;
    setUploadingPhoto(true);
    try {
      await apiClient.patch(`/admin/buses/${photoBusId}/photos`, {
        photos: [
          ...selectedBusPhotos,
          {
            category: photoCategory,
            url: photoUrl.trim(),
            isActual: photoIsActual,
          },
        ],
      });
      setPhotoUrl('');
      setNotice('Verified bus gallery photo added.');
      await loadAll();
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handlePhotoFileUpload = async (file: File | undefined) => {
    if (!file || !photoBusId) return;
    setUploadingPhoto(true);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const raw = String(reader.result ?? '');
          const idx = raw.indexOf(',');
          resolve(idx >= 0 ? raw.slice(idx + 1) : raw);
        };
        reader.onerror = () => reject(new Error('Failed to read image file'));
        reader.readAsDataURL(file);
      });
      const uploadRes = await apiClient.post('/admin/assets/upload', {
        filename: file.name,
        base64,
        contentType: file.type || 'image/jpeg',
      });
      const uploadedUrl = uploadRes.data?.data?.url as string | undefined;
      if (!uploadedUrl) throw new Error('No image URL returned');
      await apiClient.patch(`/admin/buses/${photoBusId}/photos`, {
        photos: [
          ...selectedBusPhotos,
          {
            category: photoCategory,
            url: uploadedUrl,
            isActual: photoIsActual,
          },
        ],
      });
      setNotice('Uploaded photo to cloud gallery & saved to coach.');
      await loadAll();
    } catch {
      setNotice('Photo upload failed — paste a direct https:// image URL or check Cloudinary config.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const removeBusPhoto = async (indexToRemove: number) => {
    if (!photoBusId) return;
    setUploadingPhoto(true);
    try {
      const next = selectedBusPhotos.filter((_, idx) => idx !== indexToRemove);
      await apiClient.patch(`/admin/buses/${photoBusId}/photos`, { photos: next });
      setNotice('Photo removed from coach gallery.');
      await loadAll();
    } finally {
      setUploadingPhoto(false);
    }
  };

  return (
    <div>
      <PageHeader
        badge="Engineering & Control"
        title="Layout Designer, Live Blocks & Fleet Telemetry"
        subtitle="Build versioned 2D layouts, block/unblock trip seats, swap replacement buses, manage verified photos & resolve GPS incidents."
        actions={
          <button
            type="button"
            onClick={loadAll}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#E1E4E7] bg-white px-4 py-2.5 text-sm font-semibold"
          >
            <RefreshCw size={16} />
            <span>Refresh</span>
          </button>
        }
      />

      <div className="space-y-5 p-4 sm:p-5 lg:p-7">
        {notice && (
        <div className="flex items-center gap-2 rounded-2xl border border-[#23865B]/25 bg-[#23865B]/10 px-4 py-3 text-sm font-semibold text-[#23865B]">
          <CheckCircle2 size={16} />
          <span>{notice}</span>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        {(
          [
            { id: 'layout', label: '2D Layout Designer', icon: Grid3X3 },
            { id: 'blocks', label: 'Seat Blocking & Bus Swap', icon: Lock },
            { id: 'photos', label: 'Verified Bus Photos', icon: ImageIcon },
            { id: 'telemetry', label: 'Live GPS & Incidents', icon: Navigation },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-center text-xs font-bold sm:px-4 ${
                tab === item.id
                  ? 'bg-[#C62835] text-white'
                  : 'border border-[#E1E4E7] bg-white text-[#555A60]'
              }`}
            >
              <Icon size={15} className="shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <BusLoadingState message="Loading layout tools and live fleet telemetry..." />
      ) : error ? (
        <ErrorStateCard message={error} onRetry={loadAll} />
      ) : tab === 'layout' ? (
        <div className="space-y-4 rounded-2xl border border-[#E1E4E7] bg-white p-4 sm:p-5">
          <div className="flex flex-wrap items-end gap-2.5 sm:gap-3">
            <input
              value={layoutName}
              onChange={(e) => setLayoutName(e.target.value)}
              placeholder="Layout Name"
              className="w-full rounded-xl border border-[#E1E4E7] px-3 py-2 text-sm font-semibold sm:w-auto"
            />
            <select
              value={deck}
              onChange={(e) => setDeck(e.target.value as 'LOWER' | 'UPPER')}
              className="rounded-xl border border-[#E1E4E7] px-3 py-2 text-sm"
            >
              <option value="LOWER">Lower Deck</option>
              <option value="UPPER">Upper Deck</option>
            </select>
            <input
              type="number"
              min={2}
              max={12}
              value={rows}
              onChange={(e) => setRows(Number(e.target.value) || 6)}
              className="w-20 rounded-xl border border-[#E1E4E7] px-3 py-2 text-sm"
            />
            <input
              type="number"
              min={2}
              max={6}
              value={cols}
              onChange={(e) => setCols(Number(e.target.value) || 4)}
              className="w-20 rounded-xl border border-[#E1E4E7] px-3 py-2 text-sm"
            />
            <div className="flex flex-wrap gap-1.5">
              {(['SEAT', 'DRIVER_CABIN', 'STAIRCASE', 'TOILET', 'EMPTY'] as const).map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setBrush(b)}
                  className={`cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-bold ${
                    brush === b ? 'bg-[#24272B] text-white' : 'bg-[#F3F4F5] text-[#555A60]'
                  }`}
                >
                  {b}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={saveLayout}
              className="cursor-pointer rounded-xl bg-[#C62835] px-4 py-2 text-xs font-bold text-white"
            >
              Save New Layout
            </button>
          </div>

          <div className="overflow-x-auto pb-1">
            <div
              className="grid min-w-[280px] gap-2"
              style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
            >
              {grid.map((cell, idx) => (
                <button
                  key={`${cell.row}-${cell.column}`}
                  type="button"
                  onClick={() => paintCell(idx)}
                  className={`cursor-pointer rounded-xl border p-2.5 text-center text-xs font-bold transition sm:p-3 ${
                    cell.objectType === 'SEAT'
                      ? 'border-[#23865B]/40 bg-[#23865B]/10 text-[#24272B]'
                      : cell.objectType === 'EMPTY'
                        ? 'border-dashed border-[#D9DDE0] bg-white text-[#AEB3B8]'
                        : 'border-[#E5A12B] bg-[#E5A12B]/15 text-[#9C6509]'
                  }`}
                >
                  {cell.objectType === 'SEAT' ? cell.seatNumber : cell.objectType}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : tab === 'blocks' ? (
        <div className="space-y-4 rounded-2xl border border-[#E1E4E7] bg-white p-4 sm:p-5">
          <div className="grid gap-4 md:grid-cols-2">
            <CustomSelect
              label="Schedule"
              value={selectedScheduleId}
              onChange={(id) => {
                setSelectedScheduleId(id);
                loadScheduleSeats(id);
              }}
              options={schedules.map((s) => ({
                value: String(s.id),
                label: `${String((s.bus as { name?: string })?.name ?? '')} (${new Date(String(s.departureTime)).toLocaleDateString()})`,
              }))}
            />
            <div>
              <label className="mb-1 block text-xs font-bold text-[#555A60]">Block Reason</label>
              <input
                value={blockReason}
                onChange={(e) => setBlockReason(e.target.value)}
                className="w-full rounded-xl border border-[#E1E4E7] px-3 py-2.5 text-sm"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-end gap-3 rounded-xl bg-[#F8F9FA] p-3">
            <div className="w-full min-w-0 flex-1 sm:min-w-[240px]">
              <CustomSelect
                label="Emergency Bus Replacement"
                value={replacementBusId}
                onChange={setReplacementBusId}
                options={buses.map((b) => ({
                  value: String(b.id),
                  label: `${String(b.name)} (${String(b.busNumber)})`,
                }))}
              />
            </div>
            <button
              type="button"
              onClick={previewReplacement}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#24272B] bg-white px-4 py-2.5 text-xs font-bold text-[#24272B]"
            >
              <span>Preview Compatibility</span>
            </button>
            <button
              type="button"
              onClick={replaceBus}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#24272B] px-4 py-2.5 text-xs font-bold text-white"
            >
              <Bus size={15} />
              <span>Swap Replacement Bus</span>
            </button>
          </div>

          {replacementPreview && (
            <div className="space-y-2 rounded-xl border border-[#E1E4E7] bg-[#F8F9FA] p-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 font-bold text-[#24272B]">
                <span>
                  Capacity Delta: {String(replacementPreview.capacityDelta ?? 0)} • Confirmed Seats:{' '}
                  {String(replacementPreview.confirmedSeatsCount ?? 0)} • Unmapped:{' '}
                  {String(replacementPreview.unmappedCount ?? 0)}
                </span>
                {Array.isArray(replacementPreview.missingAmenities) &&
                replacementPreview.missingAmenities.length > 0 ? (
                  <span className="text-[#D84040]">
                    Missing Amenities: {(replacementPreview.missingAmenities as string[]).join(', ')}
                  </span>
                ) : (
                  <span className="text-[#23865B]">All amenities matched</span>
                )}
              </div>
              <div className="grid gap-1.5 sm:grid-cols-2">
                {((replacementPreview.mapping as Array<Record<string, unknown>>) ?? []).map((m, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between rounded-lg bg-white px-2.5 py-1.5"
                  >
                    <span>
                      {String(m.passengerName)} ({String(m.bookingPnr)}): {String(m.oldSeatNumber)} →{' '}
                      <strong>{String(m.newSeatNumber ?? 'MANUAL')}</strong>
                    </span>
                    <span
                      className={`font-bold ${
                        String(m.matchType) === 'UNMAPPED'
                          ? 'text-[#D84040]'
                          : String(m.matchType) === 'EQUIVALENT'
                            ? 'text-[#9C6509]'
                            : 'text-[#23865B]'
                      }`}
                    >
                      {String(m.matchType)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {scheduleSeats.map((s) => (
              <button
                key={String(s.id)}
                type="button"
                disabled={String(s.availability) !== 'AVAILABLE'}
                onClick={() => blockSeat(String(s.id))}
                className={`rounded-xl border p-2.5 text-xs font-bold ${
                  String(s.availability) === 'BLOCKED'
                    ? 'border-[#E5A12B] bg-[#E5A12B]/15 text-[#9C6509]'
                    : String(s.availability) !== 'AVAILABLE'
                      ? 'border-[#E1E4E7] bg-[#F3F4F5] text-[#737980]'
                      : 'cursor-pointer border-[#23865B]/35 bg-white hover:border-[#C62835]'
                }`}
              >
                <div>{String(s.seatNumber)}</div>
                <div className="text-[10px]">{String(s.availability)}</div>
              </button>
            ))}
          </div>
        </div>
      ) : tab === 'photos' ? (
        <div className="space-y-6">
          <form
            onSubmit={savePhoto}
            className="space-y-4 rounded-2xl border border-[#E1E4E7] bg-white p-5"
          >
            <CustomSelect
              label="Select Bus Coach"
              searchable
              value={photoBusId}
              onChange={setPhotoBusId}
              options={buses.map((b) => ({
                value: String(b.id),
                label: `${String(b.name)} (${String(b.busNumber)})`,
              }))}
            />
            <div className="grid gap-3 sm:grid-cols-3">
              <select
                value={photoCategory}
                onChange={(e) => setPhotoCategory(e.target.value as 'FRONT')}
                className="rounded-xl border border-[#E1E4E7] px-3 py-2.5 text-sm"
              >
                <option value="FRONT">Front Exterior</option>
                <option value="SIDE">Side View</option>
                <option value="REAR">Rear View</option>
                <option value="INTERIOR">Interior Aisle</option>
                <option value="BERTH">Sleeper Berth</option>
                <option value="WASHROOM">Washroom</option>
              </select>
              <input
                value={photoUrl}
                onChange={(e) => setPhotoUrl(e.target.value)}
                placeholder="Paste image URL (https://...) or upload a file below"
                className="rounded-xl border border-[#E1E4E7] px-3 py-2.5 text-sm sm:col-span-2"
              />
            </div>
            <label className="flex items-center gap-2 text-xs font-semibold text-[#555A60]">
              <input
                type="checkbox"
                checked={photoIsActual}
                onChange={(e) => setPhotoIsActual(e.target.checked)}
              />
              <span>Mark as Actual Verified Coach Photo (vs. model representative image)</span>
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={uploadingPhoto || !photoUrl.trim()}
                className="cursor-pointer rounded-xl border-0 bg-[#C62835] px-5 py-2.5 text-xs font-bold text-white disabled:opacity-50"
              >
                {uploadingPhoto ? 'Saving...' : 'Add Photo by URL'}
              </button>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#24272B] bg-[#24272B] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#3A3E44]">
                <Upload size={14} />
                <span>{uploadingPhoto ? 'Uploading...' : 'Upload Image File'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  disabled={uploadingPhoto}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    void handlePhotoFileUpload(file);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
          </form>

          <div className="rounded-2xl border border-[#E1E4E7] bg-white p-5">
            <h3 className="m-0 mb-3 text-sm font-extrabold text-[#24272B]">
              Uploaded Gallery ({selectedBusPhotos.length})
            </h3>
            {selectedBusPhotos.length === 0 ? (
              <div className="text-xs text-[#737980]">
                No photos uploaded for this coach yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
                {selectedBusPhotos.map((p, idx) => (
                  <div
                    key={`${String(p.url)}-${idx}`}
                    className="overflow-hidden rounded-xl border border-[#E1E4E7] bg-[#F8F9FA]"
                  >
                    <img
                      src={String(p.url)}
                      alt={String(p.category ?? 'Coach photo')}
                      className="h-36 w-full object-cover"
                    />
                    <div className="flex items-center justify-between gap-2 p-2.5 text-xs">
                      <div className="flex items-center gap-1.5">
                        <span className="rounded bg-[#24272B] px-2 py-0.5 text-[10px] font-bold text-white">
                          {String(p.category ?? 'PHOTO')}
                        </span>
                        {p.isActual ? (
                          <span className="rounded bg-[#23865B]/15 px-2 py-0.5 text-[10px] font-bold text-[#23865B]">
                            ACTUAL
                          </span>
                        ) : null}
                      </div>
                      <button
                        type="button"
                        disabled={uploadingPhoto}
                        onClick={() => void removeBusPhoto(idx)}
                        className="cursor-pointer rounded-lg border border-[#E1E4E7] bg-white p-1 text-[#737980] hover:text-[#D84040]"
                        title="Remove photo"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="space-y-3 rounded-2xl border border-[#E1E4E7] bg-white p-4 sm:p-5">
            <h3 className="text-sm font-extrabold text-[#24272B]">Live Fleet GPS Map & Status</h3>
            {(() => {
              const livePin = telemetry.find(
                (t) =>
                  t.latestGps &&
                  typeof (t.latestGps as Record<string, unknown>).latitude === 'number'
              );
              const gps = (livePin?.latestGps as Record<string, unknown> | undefined) ?? null;
              const lat = gps ? Number(gps.latitude) : 17.385;
              const lon = gps ? Number(gps.longitude) : 78.4867;
              return (
                <div className="overflow-hidden rounded-xl border border-[#E1E4E7]">
                  <iframe
                    title="Live Fleet OSM Map"
                    className="h-52 w-full border-0"
                    src={`https://www.openstreetmap.org/export/embed.html?bbox=${lon - 0.12}%2C${lat - 0.08}%2C${lon + 0.12}%2C${lat + 0.08}&layer=mapnik&marker=${lat}%2C${lon}`}
                  />
                  <div className="flex items-center justify-between bg-[#F8F9FA] px-3 py-1.5 text-[11px] text-[#555A60]">
                    <span>
                      {livePin
                        ? `Active Pin: ${String(livePin.busName)} (${lat.toFixed(4)}, ${lon.toFixed(4)})`
                        : 'OpenStreetMap Fleet View (Hyderabad Corridor Default)'}
                    </span>
                    <a
                      href={`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=12/${lat}/${lon}`}
                      target="_blank"
                      rel="noreferrer"
                      className="font-bold text-[#C62835] hover:underline"
                    >
                      Open Full OSM
                    </a>
                  </div>
                </div>
              );
            })()}
            {telemetry.map((t) => (
              <div
                key={String(t.scheduleId)}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E1E4E7] p-3 text-xs"
              >
                <div>
                  <div className="font-bold text-[#24272B]">
                    {String(t.busName)} • {String(t.route)}
                  </div>
                  <div className="text-[#737980]">
                    Status: {String(t.status)} •{' '}
                    {t.isStale ? `Stale / No signal (${String(t.staleSeconds ?? 'N/A')}s)` : 'Live signal OK'}
                  </div>
                </div>
                <span
                  className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold ${
                    t.isStale
                      ? 'bg-[#E5A12B]/15 text-[#9C6509]'
                      : 'bg-[#23865B]/15 text-[#23865B]'
                  }`}
                >
                  {t.isStale ? 'STALE' : 'LIVE'}
                </span>
              </div>
            ))}
          </div>

          <div className="space-y-3 rounded-2xl border border-[#E1E4E7] bg-white p-4 sm:p-5">
            <h3 className="flex items-center gap-2 text-sm font-extrabold text-[#24272B]">
              <AlertTriangle size={16} className="text-[#C62835]" />
              <span>Driver & Crew Incidents</span>
            </h3>
            {incidents.length === 0 ? (
              <div className="text-xs text-[#737980]">No open incidents reported.</div>
            ) : (
              incidents.map((inc) => (
                <div
                  key={String(inc.id)}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E1E4E7] p-3 text-xs"
                >
                  <div>
                    <div className="font-bold text-[#24272B]">
                      {String(inc.type)} ({String(inc.severity)})
                    </div>
                    <div className="text-[#737980]">{String(inc.description)}</div>
                  </div>
                  {String(inc.status) !== 'RESOLVED' && (
                    <button
                      type="button"
                      onClick={async () => {
                        await apiClient.patch(`/admin/incidents/${inc.id}`, {
                          status: 'RESOLVED',
                        });
                        await loadAll();
                      }}
                      className="cursor-pointer rounded-lg bg-[#23865B] px-3 py-1 font-bold text-white"
                    >
                      Resolve
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
