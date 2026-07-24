'use client';

// ============================================================
// SafeVision AI — Police Registration
// ============================================================

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { Shield, Lock, Mail, Loader2, ArrowLeft, Building2, MapPin, Phone, User as UserIcon, Eye, EyeOff } from 'lucide-react';
import SearchableSelect from '@/components/shared/SearchableSelect';
import { getStates, getDistricts, getCities } from '@/data/indiaLocations';

export default function PoliceRegister() {
  const [formData, setFormData] = useState({
    stationName: '',
    officerName: '',
    email: '',
    password: '',
    phone: '',
    address: '',
    district: '',
    state: '',
    city: '',
    stationId: '',
  });
  
  const [showPassword, setShowPassword] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const { signUp, loading, error, clearError } = useAuth();
  const router = useRouter();

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await signUp(formData);
      setSubmitted(true);
    } catch (err) {
      // Error handled by AuthContext
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  // Cascading location handlers
  const handleStateChange = (val: string) => {
    setFormData({ ...formData, state: val, district: '', city: '' });
  };
  const handleDistrictChange = (val: string) => {
    setFormData({ ...formData, district: val, city: '' });
  };
  const handleCityChange = (val: string) => {
    setFormData({ ...formData, city: val });
  };

  const availableDistricts = getDistricts(formData.state);
  const availableCities = getCities(formData.state, formData.district);

  return (
    <div className="min-h-screen bg-[#0a0e1a] flex items-center justify-center p-4 relative overflow-hidden py-12">
      {/* Dynamic Background */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[20%] left-[10%] w-[500px] h-[500px] bg-blue-500/10 rounded-full blur-[120px] mix-blend-screen" />
        <div className="absolute bottom-[20%] right-[10%] w-[600px] h-[600px] bg-cyan-500/10 rounded-full blur-[150px] mix-blend-screen" />
        <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-[0.15] mix-blend-overlay" />
      </div>



      <div className="w-full max-w-2xl relative z-10 animate-fade-in">
        <div className="bg-[#111827]/80 backdrop-blur-xl border border-white/10 rounded-3xl p-8 shadow-2xl">
          
          <div className="flex flex-col items-center mb-8">
            <div className="w-16 h-16 bg-blue-500/10 border border-blue-500/20 rounded-2xl flex items-center justify-center mb-4 shadow-[0_0_15px_rgba(59,130,246,0.2)]">
              <Shield className="w-8 h-8 text-blue-400" />
            </div>
            <h1 className="text-2xl font-bold text-white tracking-tight">Police Station Registration</h1>
            <p className="text-sm text-slate-400 mt-2 text-center max-w-sm">
              Request access to the SafeVision AI network. All registrations require admin approval.
            </p>
          </div>

          {!submitted ? (
            <form onSubmit={handleRegister} className="space-y-6">
              {error && (
                <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-sm p-3 rounded-xl flex items-center justify-between">
                  <span>{error}</span>
                  <button type="button" onClick={clearError} className="hover:text-red-300">×</button>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 border-b border-white/5 pb-2">Station Details</h3>
                  
                  <div>
                    <label className="block text-sm font-medium text-slate-400 mb-1.5 flex items-center gap-2"><Building2 className="w-4 h-4" /> Station Name</label>
                    <input type="text" name="stationName" required value={formData.stationName} onChange={handleChange} className="w-full bg-[#0c1222] border border-white/5 rounded-xl px-4 py-2.5 text-white placeholder:text-slate-600 focus:border-blue-500/50 outline-none text-sm" placeholder="Central Railway Station" />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-slate-400 mb-1.5 flex items-center gap-2"><Shield className="w-4 h-4" /> Official Station ID</label>
                    <input type="text" name="stationId" required value={formData.stationId} onChange={handleChange} className="w-full bg-[#0c1222] border border-white/5 rounded-xl px-4 py-2.5 text-white placeholder:text-slate-600 focus:border-blue-500/50 outline-none font-mono text-sm" placeholder="MH-CEN-001" />
                  </div>

                  {/* Cascading Location: State → District → City */}
                  <div>
                    <label className="block text-sm font-medium text-slate-400 mb-1.5 flex items-center gap-2"><MapPin className="w-4 h-4" /> State</label>
                    <SearchableSelect
                      label="State"
                      value={formData.state}
                      onChange={handleStateChange}
                      options={getStates()}
                      placeholder="Select State"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-400 mb-1.5 flex items-center gap-2"><MapPin className="w-4 h-4" /> District</label>
                    <SearchableSelect
                      label="District"
                      value={formData.district}
                      onChange={handleDistrictChange}
                      options={availableDistricts}
                      placeholder={formData.state ? "Select District" : "Select state first"}
                      disabled={!formData.state}
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-400 mb-1.5 flex items-center gap-2"><MapPin className="w-4 h-4" /> City</label>
                    <SearchableSelect
                      label="City"
                      value={formData.city}
                      onChange={handleCityChange}
                      options={availableCities}
                      placeholder={formData.district ? "Select City" : "Select district first"}
                      disabled={!formData.district}
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-400 mb-1.5 flex items-center gap-2"><MapPin className="w-4 h-4" /> Full Address</label>
                    <input type="text" name="address" required value={formData.address} onChange={handleChange} className="w-full bg-[#0c1222] border border-white/5 rounded-xl px-4 py-2.5 text-white placeholder:text-slate-600 focus:border-blue-500/50 outline-none text-sm" placeholder="1st Floor, Main Bldg..." />
                  </div>
                </div>

                <div className="space-y-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 border-b border-white/5 pb-2">Account Details</h3>

                  <div>
                    <label className="block text-sm font-medium text-slate-400 mb-1.5 flex items-center gap-2"><UserIcon className="w-4 h-4" /> In-Charge Officer Name</label>
                    <input type="text" name="officerName" required value={formData.officerName} onChange={handleChange} className="w-full bg-[#0c1222] border border-white/5 rounded-xl px-4 py-2.5 text-white placeholder:text-slate-600 focus:border-blue-500/50 outline-none text-sm" placeholder="Insp. Rajesh Kumar" />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-400 mb-1.5 flex items-center gap-2"><Mail className="w-4 h-4" /> Station Email (Login ID)</label>
                    <input type="email" name="email" required value={formData.email} onChange={handleChange} className="w-full bg-[#0c1222] border border-white/5 rounded-xl px-4 py-2.5 text-white placeholder:text-slate-600 focus:border-blue-500/50 outline-none text-sm font-mono" placeholder="station@police.gov.in" />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-400 mb-1.5 flex items-center gap-2"><Phone className="w-4 h-4" /> Official Phone</label>
                    <input type="tel" name="phone" required value={formData.phone} onChange={handleChange} className="w-full bg-[#0c1222] border border-white/5 rounded-xl px-4 py-2.5 text-white placeholder:text-slate-600 focus:border-blue-500/50 outline-none text-sm font-mono" placeholder="+91 98765 43210" />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-400 mb-1.5 flex items-center gap-2"><Lock className="w-4 h-4" /> Account Password</label>
                    <div className="relative group">
                      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 group-focus-within:text-blue-400 transition-colors" />
                      <input type={showPassword ? "text" : "password"} name="password" required value={formData.password} onChange={handleChange} className="w-full bg-[#0c1222] border border-white/5 rounded-xl pl-10 pr-12 py-2.5 text-white placeholder:text-slate-600 focus:border-blue-500/50 outline-none text-sm font-mono" placeholder="••••••••" />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 transition-colors focus:outline-none"
                        aria-label={showPassword ? "Hide password" : "Show password"}
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-white/5">
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-blue-600 hover:bg-blue-500 text-white font-semibold py-3.5 rounded-xl shadow-lg hover:shadow-blue-500/25 transition-all outline-none focus:ring-2 focus:ring-blue-500/50 focus:ring-offset-2 focus:ring-offset-[#111827] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Submit Registration Request'}
                </button>
              </div>
            </form>
          ) : (
            <div className="text-center py-8">
              <div className="w-20 h-20 bg-emerald-500/10 border border-emerald-500/20 rounded-full flex items-center justify-center mx-auto mb-6">
                <Shield className="w-10 h-10 text-emerald-400" />
              </div>
              <h2 className="text-2xl font-bold text-white mb-2">Request Submitted</h2>
              <p className="text-slate-400 mb-8 max-w-sm mx-auto">
                Your station registration request has been forwarded to the SafeVision administration team for verification. You will be notified via email once approved.
              </p>
              <Link href="/police/login" className="bg-blue-600 hover:bg-blue-500 px-8 py-3 rounded-xl text-white font-semibold transition-colors">
                Return to Login
              </Link>
            </div>
          )}

          {!submitted && (
            <div className="mt-8 pt-6 border-t border-white/5 text-center px-4">
              <p className="text-sm text-slate-500">
                Already have an approved account?{' '}
                <Link href="/police/login" className="text-blue-400 hover:text-blue-300 font-medium transition-colors">
                  Login here
                </Link>
              </p>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
