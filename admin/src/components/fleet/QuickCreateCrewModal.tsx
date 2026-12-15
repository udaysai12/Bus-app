'use client';

import React, { useEffect, useState } from 'react';
import { Check, Copy, Eye, EyeOff, UserPlus, X } from 'lucide-react';
import { apiClient } from '@/lib/apiClient';
import { CustomSelect } from '@/components/ui/CustomSelect';
import { FLEET_FIELD_CLS } from './types';

interface QuickCreateCrewModalProps {
  open: boolean;
  initialRole?: 'CONDUCTOR' | 'DRIVER';
  operators: Array<Record<string, unknown>>;
  onClose: () => void;
  onCreated: (role: 'CONDUCTOR' | 'DRIVER', message: string) => Promise<void> | void;
}

export function QuickCreateCrewModal({
  open,
  initialRole = 'CONDUCTOR',
  operators,
  onClose,
  onCreated,
}: QuickCreateCrewModalProps) {
  const [role, setRole] = useState<'CONDUCTOR' | 'DRIVER'>(initialRole);
  useEffect(() => {
    if (open) setRole(initialRole);
  }, [open, initialRole]);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [staffCode, setStaffCode] = useState('');
  const [licenseNumber, setLicenseNumber] = useState('');
  const [operatorId, setOperatorId] = useState(() => String(operators[0]?.id ?? ''));
  const [showPw, setShowPw] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [createdCreds, setCreatedCreds] = useState<{
    role: string;
    fullName: string;
    identifier: string;
    password: string;
    staffCode: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const selectedOpId = operatorId || String(operators[0]?.id ?? '');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const endpoint = role === 'DRIVER' ? '/admin/drivers' : '/admin/conductors';
      const cleanPass = password.trim();
      const res = await apiClient.post(endpoint, {
        fullName: fullName.trim(),
        phone: phone.trim() || undefined,
        email: email.trim() || undefined,
        password: cleanPass,
        operatorId: selectedOpId || undefined,
        staffCode: staffCode.trim() || undefined,
        ...(role === 'DRIVER' && licenseNumber.trim()
          ? { licenseNumber: licenseNumber.trim() }
          : {}),
      });
      const data = res.data?.data as Record<string, unknown> | undefined;
      const staff = data?.staffProfile as Record<string, unknown> | undefined;
      setCreatedCreds({
        role,
        fullName: fullName.trim(),
        identifier: phone.trim() || email.trim(),
        password: cleanPass,
        staffCode: String(staff?.staffCode ?? role),
      });
      setFullName('');
      setPhone('');
      setEmail('');
      setPassword('');
      setStaffCode('');
      setLicenseNumber('');
      await onCreated(
        role,
        `${role === 'DRIVER' ? 'Driver' : 'Conductor'} account created and ready to assign.`
      );
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message ?? 'Unable to create crew login. Check phone/email uniqueness.';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const copyCreds = async () => {
    if (!createdCreds || typeof navigator === 'undefined') return;
    await navigator.clipboard.writeText(
      `LSD Travels ${createdCreds.role} Login\nName: ${createdCreds.fullName}\nCode: ${createdCreds.staffCode}\nLogin: ${createdCreds.identifier}\nPassword: ${createdCreds.password}`
    );
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-[2px] sm:p-4">
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-[24px] border border-[#E1E4E7] bg-white p-4 shadow-2xl sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="m-0 flex items-center gap-2 font-display text-lg font-bold text-[#24272B]">
            <UserPlus size={18} className="text-[#C62835]" />
            <span>Quick Add Crew Login</span>
          </h3>
          <button
            type="button"
            onClick={() => {
              setCreatedCreds(null);
              onClose();
            }}
            className="cursor-pointer rounded-full border border-[#E1E4E7] p-1.5 text-[#555A60] hover:bg-[#F3F4F5]"
          >
            <X size={16} />
          </button>
        </div>

        <div className="mb-4 inline-flex rounded-full bg-[#F3F4F5] p-1">
          {(['CONDUCTOR', 'DRIVER'] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRole(r)}
              className={`cursor-pointer rounded-full px-4 py-1.5 text-xs font-bold transition ${
                role === r
                  ? 'bg-[#24272B] text-white'
                  : 'text-[#555A60] hover:text-[#24272B]'
              }`}
            >
              {r === 'CONDUCTOR' ? 'Conductor' : 'Driver'}
            </button>
          ))}
        </div>

        {createdCreds && (
          <div className="mb-4 rounded-2xl border border-[#23865B]/30 bg-[#23865B]/10 p-3.5 text-xs">
            <div className="flex items-center justify-between font-bold text-[#23865B]">
              <span>
                Created {createdCreds.role}: {createdCreds.fullName}
              </span>
              <button
                type="button"
                onClick={copyCreds}
                className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-[#23865B] px-2.5 py-1 text-[11px] text-white"
              >
                {copied ? <Check size={12} /> : <Copy size={12} />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            <div className="mt-1.5 text-[#24272B]">
              Login: <strong>{createdCreds.identifier}</strong> · Password:{' '}
              <strong>{createdCreds.password}</strong>
            </div>
          </div>
        )}

        {error && (
          <div className="mb-3 rounded-xl border border-[#D84040]/30 bg-[#D84040]/10 px-3 py-2 text-xs font-semibold text-[#D84040]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            required
            className={FLEET_FIELD_CLS}
            placeholder="Full Name *"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
          />
          <div className="grid grid-cols-2 gap-2.5">
            <input
              className={FLEET_FIELD_CLS}
              placeholder="Phone (+9198...)"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
            <input
              type="email"
              className={FLEET_FIELD_CLS}
              placeholder="Email (optional)"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="relative">
            <input
              required
              minLength={6}
              type={showPw ? 'text' : 'password'}
              className={`${FLEET_FIELD_CLS} pr-10`}
              placeholder="Initial Password (min 6 chars) *"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              onClick={() => setShowPw((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-[#737980]"
            >
              {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
          <CustomSelect
            label="Operator"
            value={selectedOpId}
            onChange={setOperatorId}
            options={operators.map((op) => ({
              value: String(op.id),
              label: String(op.name),
            }))}
          />
          <div className="grid grid-cols-2 gap-2.5">
            <input
              className={FLEET_FIELD_CLS}
              placeholder="Staff Code (optional)"
              value={staffCode}
              onChange={(e) => setStaffCode(e.target.value)}
            />
            {role === 'DRIVER' && (
              <input
                className={FLEET_FIELD_CLS}
                placeholder="Driving License #"
                value={licenseNumber}
                onChange={(e) => setLicenseNumber(e.target.value)}
              />
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setCreatedCreds(null);
                onClose();
              }}
              className="cursor-pointer rounded-full border border-[#E1E4E7] bg-white px-4 py-2 text-xs font-semibold text-[#555A60]"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="cursor-pointer rounded-full border-0 bg-[#C62835] px-5 py-2 text-xs font-bold text-white disabled:opacity-60"
            >
              {submitting ? 'Creating...' : `Create ${role === 'DRIVER' ? 'Driver' : 'Conductor'}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
