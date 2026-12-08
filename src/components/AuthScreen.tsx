import React, { useState } from 'react';
import { ArrowRight, Lock, Mail, User } from 'lucide-react';

export interface AuthUser {
  id: number;
  email: string;
  name: string;
  avatarUrl: string | null;
}

interface AuthScreenProps {
  onAuthenticated: (user: AuthUser, token: string) => void;
}

export const CadifyLogoMark: React.FC<{ size?: number }> = ({ size = 32 }) => (
  <div
    style={{ width: size, height: size }}
    className="rounded-[10px] bg-[#E8D5B7] flex items-center justify-center shrink-0"
  >
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className="w-[62%] h-[62%]"
    >
      <path
        d="M5.5 7.5C5.5 6.39543 6.39543 5.5 7.5 5.5C8.1 5.5 8.65 5.75 9.05 6.15L12 9.1L14.95 6.15C15.35 5.75 15.9 5.5 16.5 5.5C17.6046 5.5 18.5 6.39543 18.5 7.5C18.5 8.1 18.25 8.65 17.85 9.05L14.9 12L17.85 14.95C18.25 15.35 18.5 15.9 18.5 16.5C18.5 17.6046 17.6046 18.5 16.5 18.5C15.9 18.5 15.35 18.25 14.95 17.85L12 14.9L9.05 17.85C8.65 18.25 8.1 18.5 7.5 18.5C6.39543 18.5 5.5 17.6046 5.5 16.5C5.5 15.9 5.75 15.35 6.15 14.95L9.1 12L6.15 9.05C5.75 8.65 5.5 8.1 5.5 7.5Z"
        fill="#2A2118"
      />
    </svg>
  </div>
);

export const AuthScreen: React.FC<AuthScreenProps> = ({ onAuthenticated }) => {
  const [mode, setMode] = useState<'login' | 'register'>('register');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const body = mode === 'login' ? { email, password } : { name, email, password };
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Authentication failed');
        return;
      }
      onAuthenticated(data.user, data.token);
    } catch {
      setError('Unable to reach server. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#F5F5F6] flex items-center justify-center p-6">
      <div className="w-full max-w-[420px] bg-white rounded-[16px] shadow-[0_6px_30px_rgba(15,23,42,0.06)] border border-[#ECEEF2] p-7">
        <div className="flex items-center gap-3 mb-6">
          <CadifyLogoMark size={36} />
          <div>
            <h1 className="text-[18px] font-bold text-[#18181B] tracking-tight leading-tight">
              Cadify
            </h1>
            <p className="text-[12px] text-[#71717A]">
              2D CAD for Floorplan &amp; Electronics Enclosures
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 bg-[#F3F4F6] p-1 rounded-full mb-5">
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`py-1.5 text-[12.5px] font-medium rounded-full transition-colors ${
              mode === 'register'
                ? 'bg-white text-[#18181B] shadow-sm'
                : 'text-[#71717A] hover:text-[#18181B]'
            }`}
          >
            Create Account
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`py-1.5 text-[12.5px] font-medium rounded-full transition-colors ${
              mode === 'login'
                ? 'bg-white text-[#18181B] shadow-sm'
                : 'text-[#71717A] hover:text-[#18181B]'
            }`}
          >
            Sign In
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'register' && (
            <div>
              <label className="block text-[12px] font-medium text-[#52525B] mb-1">
                Full Name
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ari Pratama"
                  className="w-full h-10 pl-9 pr-3 bg-[#F3F4F6] rounded-[10px] text-[13px] text-[#18181B] placeholder-[#9CA3AF] outline-none focus:ring-2 focus:ring-[#B08B57]/30 focus:bg-white transition-all border border-transparent focus:border-[#B08B57]"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-[12px] font-medium text-[#52525B] mb-1">
              Work Email
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="engineer@company.com"
                className="w-full h-10 pl-9 pr-3 bg-[#F3F4F6] rounded-[10px] text-[13px] text-[#18181B] placeholder-[#9CA3AF] outline-none focus:ring-2 focus:ring-[#B08B57]/30 focus:bg-white transition-all border border-transparent focus:border-[#B08B57]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[12px] font-medium text-[#52525B] mb-1">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full h-10 pl-9 pr-3 bg-[#F3F4F6] rounded-[10px] text-[13px] text-[#18181B] placeholder-[#9CA3AF] outline-none focus:ring-2 focus:ring-[#B08B57]/30 focus:bg-white transition-all border border-transparent focus:border-[#B08B57]"
              />
            </div>
          </div>

          {error && (
            <div className="text-[12px] text-red-700 bg-red-50 border border-red-200 rounded-[8px] px-3 py-2">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full h-10 bg-[#E8D5B7] hover:bg-[#DEC39B] disabled:opacity-60 text-[#2A2118] text-[13px] font-semibold rounded-[10px] flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <span>
              {loading
                ? 'Authenticating...'
                : mode === 'register'
                ? 'Create Workspace Account'
                : 'Sign In to Workspace'}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <p className="mt-4 text-[11px] text-[#71717A] text-center">
          Projects, dimensions, and CAD files persist in PostgreSQL &amp; RustFS object storage.
        </p>
      </div>
    </div>
  );
};
