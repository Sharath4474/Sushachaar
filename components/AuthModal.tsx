import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { SUPPORTED_LANGUAGES, TRAVELER_TYPES_META } from '../lib/config';
import type {
  DietaryPreference,
  TravelerProfile,
  TravelerType,
  UiLanguage,
  UserRecord,
  UserRole,
} from '../types/sushachaar';

export function AuthModal({
  isOpen,
  onClose,
  currentUser,
  travelerProfile,
  onAuthenticated,
  onProfileUpdated,
  onDemoSwitch,
}: {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserRecord | null;
  travelerProfile: TravelerProfile | null;
  onAuthenticated: (user: UserRecord, profile: TravelerProfile | null) => void;
  onProfileUpdated: (profile: TravelerProfile) => void;
  onDemoSwitch: (role: UserRole) => void;
}) {
  const [tab, setTab] = useState<'otp' | 'profile'>(currentUser?.role === 'traveler' ? 'profile' : 'otp');
  const [role, setRole] = useState<UserRole>('traveler');
  const [channel, setChannel] = useState<'email' | 'phone'>('email');
  const [target, setTarget] = useState('');
  const [fullName, setFullName] = useState('');
  const [otpSentCode, setOtpSentCode] = useState<string | null>(null);
  const [otpInput, setOtpInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Traveler profile form
  const [nationality, setNationality] = useState(travelerProfile?.nationality || '');
  const [uiLanguage, setUiLanguage] = useState<UiLanguage>(travelerProfile?.uiLanguage || 'en');
  const [preferredGuideLanguage, setPreferredGuideLanguage] = useState(
    travelerProfile?.preferredGuideLanguage || 'English',
  );
  const [travelerType, setTravelerType] = useState<TravelerType>(
    travelerProfile?.travelerType || 'international',
  );
  const [dietary, setDietary] = useState<DietaryPreference>(travelerProfile?.dietary || 'none');
  const [accessibilityNeeds, setAccessibilityNeeds] = useState(
    travelerProfile?.accessibilityNeeds || '',
  );
  const [groupSize, setGroupSize] = useState(travelerProfile?.groupSize || 2);
  const [travelPurpose, setTravelPurpose] = useState(travelerProfile?.travelPurpose || '');
  const [profileSavedMsg, setProfileSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setProfileSavedMsg(null);
    setTab(currentUser?.role === 'traveler' ? 'profile' : 'otp');
    if (travelerProfile) {
      setNationality(travelerProfile.nationality || '');
      setUiLanguage(travelerProfile.uiLanguage || 'en');
      setPreferredGuideLanguage(travelerProfile.preferredGuideLanguage || 'English');
      setTravelerType(travelerProfile.travelerType || 'international');
      setDietary(travelerProfile.dietary || 'none');
      setAccessibilityNeeds(travelerProfile.accessibilityNeeds || '');
      setGroupSize(travelerProfile.groupSize || 2);
      setTravelPurpose(travelerProfile.travelPurpose || '');
    }
  }, [isOpen, currentUser?.id, currentUser?.role, travelerProfile]);

  if (!isOpen) return null;

  async function handleRequestOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch('/api/auth/request-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ channel, target, role }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not send OTP');
      setOtpSentCode(data.demoOtpCode);
      setOtpInput(data.demoOtpCode || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'OTP request failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch('/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channel,
          target,
          code: otpInput,
          role,
          fullName: fullName.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'OTP verification failed');
      onAuthenticated(data.user, data.travelerProfile);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!currentUser) return;
    setBusy(true);
    setError(null);
    setProfileSavedMsg(null);
    try {
      const res = await fetch('/api/profile/traveler', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: currentUser.id,
          nationality,
          uiLanguage,
          preferredGuideLanguage,
          travelerType,
          dietary,
          accessibilityNeeds,
          groupSize,
          travelPurpose,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save profile');
      onProfileUpdated(data.profile);
      setProfileSavedMsg('Preferences saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Account sign in and preferences"
    >
      <div className="bg-[#FFFDFB] border border-[#E9CEBA] rounded-xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6">
        <div className="flex items-center justify-between pb-4 border-b border-[#E9CEBA]">
          <div>
            <h2 className="text-xl font-bold text-[#431407]">Account & Demo Roles</h2>
            <p className="text-xs text-[#6B3B22] mt-0.5">
              Email OTP works globally without an Indian phone number.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close account modal"
            className="p-2 rounded-lg text-[#854D32] hover:text-[#431407] hover:bg-[#FBECE0] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-4 p-3 rounded-lg bg-[#FBECE0] border border-[#E9CEBA]">
          <p className="text-xs font-semibold text-[#431407] mb-2">
            3-Minute Walkthrough Quick Switch
          </p>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => {
                onDemoSwitch('traveler');
                onClose();
              }}
              className="px-3 py-2 text-xs font-medium rounded-lg bg-white border border-[#E9CEBA] hover:border-[#9A3412] text-[#431407] transition-colors"
            >
              Demo Traveler
            </button>
            <button
              type="button"
              onClick={() => {
                onDemoSwitch('guide');
                onClose();
              }}
              className="px-3 py-2 text-xs font-medium rounded-lg bg-white border border-[#E9CEBA] hover:border-[#9A3412] text-[#431407] transition-colors"
            >
              Demo Student Guide
            </button>
            <button
              type="button"
              onClick={() => {
                onDemoSwitch('admin');
                onClose();
              }}
              className="px-3 py-2 text-xs font-medium rounded-lg bg-white border border-[#E9CEBA] hover:border-[#9A3412] text-[#431407] transition-colors"
            >
              Demo Admin
            </button>
          </div>
        </div>

        {currentUser && currentUser.role === 'traveler' && (
          <div className="flex gap-2 mt-4 p-1 bg-[#FBECE0] rounded-lg">
            <button
              type="button"
              onClick={() => setTab('profile')}
              className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors ${
                tab === 'profile' ? 'bg-white text-[#9A3412]' : 'text-[#6B3B22]'
              }`}
            >
              Traveler Profile
            </button>
            <button
              type="button"
              onClick={() => setTab('otp')}
              className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors ${
                tab === 'otp' ? 'bg-white text-[#9A3412]' : 'text-[#6B3B22]'
              }`}
            >
              Sign In With Another Email / Phone
            </button>
          </div>
        )}

        {error && (
          <div className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
            {error}
          </div>
        )}

        {tab === 'otp' ? (
          <div className="mt-4 space-y-4">
            <div className="grid grid-cols-3 gap-2">
              {(['traveler', 'guide', 'admin'] as UserRole[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRole(r)}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-colors ${
                    role === r
                      ? 'bg-[#9A3412] text-white border-[#9A3412]'
                      : 'bg-white text-[#4A2515] border-[#E9CEBA]'
                  }`}
                >
                  {r === 'traveler' ? 'Traveler' : r === 'guide' ? 'Student Guide' : 'Admin'}
                </button>
              ))}
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setChannel('email');
                  setOtpSentCode(null);
                }}
                className={`flex-1 py-2 text-xs font-semibold rounded-lg border ${
                  channel === 'email'
                    ? 'border-[#EA580C] bg-[#FFF3E6] text-[#9A3412]'
                    : 'border-[#E9CEBA] text-[#6B3B22]'
                }`}
              >
                Email OTP (International)
              </button>
              <button
                type="button"
                onClick={() => {
                  setChannel('phone');
                  setOtpSentCode(null);
                }}
                className={`flex-1 py-2 text-xs font-semibold rounded-lg border ${
                  channel === 'phone'
                    ? 'border-[#EA580C] bg-[#FFF3E6] text-[#9A3412]'
                    : 'border-[#E9CEBA] text-[#6B3B22]'
                }`}
              >
                Phone OTP
              </button>
            </div>

            {!otpSentCode ? (
              <form onSubmit={handleRequestOtp} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-[#4A2515] mb-1">
                    Full Name (for new accounts)
                  </label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g., Kenji Takahashi"
                    className="w-full px-3 py-2 text-sm bg-[#FFF7F0] border border-[#E9CEBA] rounded-lg focus:outline-none focus:border-[#9A3412]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A2515] mb-1">
                    {channel === 'email' ? 'Email address' : 'Mobile number with country code'}
                  </label>
                  <input
                    type={channel === 'email' ? 'email' : 'tel'}
                    required
                    value={target}
                    onChange={(e) => setTarget(e.target.value)}
                    placeholder={channel === 'email' ? 'visitor@example.com' : '+91 9876543210'}
                    className="w-full px-3 py-2 text-sm bg-[#FFF7F0] border border-[#E9CEBA] rounded-lg focus:outline-none focus:border-[#9A3412]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-2.5 px-4 rounded-lg bg-gradient-to-r from-[#EA580C] to-[#C2410C] hover:from-[#C2410C] hover:to-[#9A3412] text-white text-sm font-semibold transition-all disabled:opacity-50"
                >
                  {busy ? 'Sending code...' : 'Send Demo OTP'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="space-y-3">
                <div className="p-3 rounded-lg bg-[#FFF3E6] border border-[#F0B482] text-xs text-[#9A3412]">
                  Demo OTP generated: <span className="font-mono font-bold">{otpSentCode}</span> (or enter 123456).
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A2515] mb-1">
                    Enter 6-digit OTP
                  </label>
                  <input
                    type="text"
                    required
                    value={otpInput}
                    onChange={(e) => setOtpInput(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono bg-[#FFF7F0] border border-[#E9CEBA] rounded-lg focus:outline-none focus:border-[#9A3412]"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setOtpSentCode(null)}
                    className="px-4 py-2.5 rounded-lg border border-[#E9CEBA] text-xs font-semibold text-[#4A2515]"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="flex-1 py-2.5 px-4 rounded-lg bg-[#9A3412] hover:bg-[#7C2D12] text-white text-sm font-semibold transition-colors disabled:opacity-50"
                  >
                    {busy ? 'Verifying...' : 'Verify & Sign In'}
                  </button>
                </div>
              </form>
            )}
          </div>
        ) : (
          <form onSubmit={handleSaveProfile} className="mt-4 space-y-3">
            {profileSavedMsg && (
              <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
                {profileSavedMsg}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#4A2515] mb-1">
                  Nationality (optional)
                </label>
                <input
                  type="text"
                  value={nationality}
                  onChange={(e) => setNationality(e.target.value)}
                  placeholder="e.g., Japan, India, USA"
                  className="w-full px-3 py-2 text-sm bg-[#FFF7F0] border border-[#E9CEBA] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A2515] mb-1">
                  UI Language
                </label>
                <select
                  value={uiLanguage}
                  onChange={(e) => setUiLanguage(e.target.value as UiLanguage)}
                  className="w-full px-3 py-2 text-sm border border-[#E9CEBA] rounded-lg bg-[#FFF7F0]"
                >
                  <option value="en">English</option>
                  <option value="te">తెలుగు (Telugu)</option>
                  <option value="hi">हिन्दी (Hindi)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#4A2515] mb-1">
                  Preferred Guide Language
                </label>
                <select
                  value={preferredGuideLanguage}
                  onChange={(e) => setPreferredGuideLanguage(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#E9CEBA] rounded-lg bg-[#FFF7F0]"
                >
                  {SUPPORTED_LANGUAGES.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A2515] mb-1">
                  Traveler Type
                </label>
                <select
                  value={travelerType}
                  onChange={(e) => setTravelerType(e.target.value as TravelerType)}
                  className="w-full px-3 py-2 text-sm border border-[#E9CEBA] rounded-lg bg-[#FFF7F0]"
                >
                  {TRAVELER_TYPES_META.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#4A2515] mb-1">
                  Dietary Preference
                </label>
                <select
                  value={dietary}
                  onChange={(e) => setDietary(e.target.value as DietaryPreference)}
                  className="w-full px-3 py-2 text-sm border border-[#E9CEBA] rounded-lg bg-[#FFF7F0]"
                >
                  <option value="none">No restriction</option>
                  <option value="veg">Vegetarian</option>
                  <option value="vegan">Vegan</option>
                  <option value="jain">Jain</option>
                  <option value="halal">Halal</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A2515] mb-1">
                  Group Size
                </label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={groupSize}
                  onChange={(e) => setGroupSize(Number(e.target.value) || 1)}
                  className="w-full px-3 py-2 text-sm bg-[#FFF7F0] border border-[#E9CEBA] rounded-lg tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#4A2515] mb-1">
                Accessibility Needs
              </label>
              <input
                type="text"
                value={accessibilityNeeds}
                onChange={(e) => setAccessibilityNeeds(e.target.value)}
                placeholder="e.g., Wheelchair ramps, minimal stairs"
                className="w-full px-3 py-2 text-sm bg-[#FFF7F0] border border-[#E9CEBA] rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#4A2515] mb-1">
                Travel Purpose
              </label>
              <input
                type="text"
                value={travelPurpose}
                onChange={(e) => setTravelPurpose(e.target.value)}
                placeholder="e.g., First time in Andhra Pradesh, heritage + street food"
                className="w-full px-3 py-2 text-sm bg-[#FFF7F0] border border-[#E9CEBA] rounded-lg"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 px-4 rounded-lg bg-[#9A3412] hover:bg-[#7C2D12] text-white text-sm font-semibold transition-colors"
            >
              {busy ? 'Saving...' : 'Save Traveler Preferences'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
