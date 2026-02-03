'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import {
  UserGroupIcon,
  PhoneIcon,
  EnvelopeIcon,
  IdentificationIcon,
  MapPinIcon,
  CameraIcon,
  ArrowRightIcon,
  CheckCircleIcon,
  XMarkIcon,
  EyeIcon,
  EyeSlashIcon,
} from '@heroicons/react/24/outline';

const API_URL = process.env.NEXT_PUBLIC_API_URL;

export default function AgentPage() {
  const router = useRouter();
  const [mode, setMode] = useState<'landing' | 'login' | 'register'>('landing');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [agentId, setAgentId] = useState('');
  
  // Login form
  const [loginData, setLoginData] = useState({ phone: '', password: '' });
  
  // Registration form
  const [registerData, setRegisterData] = useState({
    full_name: '',
    phone: '',
    email: '',
    id_number: '',
    county: '',
    town: '',
    password: '',
    confirmPassword: '',
  });
  const [passportPhoto, setPassportPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  
  // Check if already logged in as agent
  useEffect(() => {
    const token = localStorage.getItem('agentToken');
    if (token) {
      // Verify token and redirect to portal
      checkAgentStatus(token);
    }
  }, []);
  
  const checkAgentStatus = async (token: string) => {
    try {
      const res = await fetch(`${API_URL}/agents/profile/`, {
        headers: { 'Authorization': `Token ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        if (data.agent?.status === 'approved') {
          router.push('/agents/portal');
        } else if (data.agent?.status === 'pending') {
          setMode('landing');
          setError('Your application is still pending approval. Please check your email.');
        }
      } else {
        localStorage.removeItem('agentToken');
      }
    } catch {
      localStorage.removeItem('agentToken');
    }
  };
  
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    
    try {
      const res = await fetch(`${API_URL}/agents/login/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(loginData),
      });
      
      const data = await res.json();
      
      if (data.success) {
        localStorage.setItem('agentToken', data.token);
        
        if (data.agent.status === 'approved') {
          router.push('/agents/portal');
        } else if (data.agent.status === 'pending') {
          setError('Your application is still pending approval. Please check your email.');
        } else if (data.agent.status === 'rejected') {
          setError('Your application was rejected. Please contact support.');
        } else if (data.agent.status === 'suspended') {
          setError('Your account has been suspended. Please contact support.');
        }
      } else {
        setError(data.error?.message || 'Login failed');
      }
    } catch {
      setError('Connection error. Please try again.');
    } finally {
      setLoading(false);
    }
  };
  
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    
    // Validation
    if (registerData.password !== registerData.confirmPassword) {
      setError('Passwords do not match');
      setLoading(false);
      return;
    }
    
    if (registerData.password.length < 6) {
      setError('Password must be at least 6 characters');
      setLoading(false);
      return;
    }
    
    if (!passportPhoto) {
      setError('Please upload a passport photo');
      setLoading(false);
      return;
    }
    
    try {
      const formData = new FormData();
      formData.append('full_name', registerData.full_name);
      formData.append('phone', registerData.phone);
      formData.append('email', registerData.email);
      formData.append('id_number', registerData.id_number);
      formData.append('county', registerData.county);
      formData.append('town', registerData.town);
      formData.append('password', registerData.password);
      formData.append('passport_photo', passportPhoto);
      
      const res = await fetch(`${API_URL}/agents/register/`, {
        method: 'POST',
        body: formData,
      });
      
      const data = await res.json();
      
      if (data.success) {
        setAgentId(data.agent_id);
        setShowSuccess(true);
      } else {
        // Parse error details
        if (data.error?.details) {
          const details = data.error.details;
          const errorMessages = Object.entries(details)
            .map(([key, value]) => `${key}: ${Array.isArray(value) ? value.join(', ') : value}`)
            .join('; ');
          setError(errorMessages);
        } else {
          setError(data.error?.message || 'Registration failed');
        }
      }
    } catch {
      setError('Connection error. Please try again.');
    } finally {
      setLoading(false);
    }
  };
  
  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setPassportPhoto(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setPhotoPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };
  
  // Success Modal
  if (showSuccess) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-8 text-center">
          <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <CheckCircleIcon className="w-10 h-10 text-green-600" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Application Submitted!</h2>
          <p className="text-gray-600 mb-4">
            Your agent application has been received. We will review your details and send an approval email to your registered email address.
          </p>
          <div className="bg-gray-50 rounded-lg p-4 mb-6">
            <p className="text-sm text-gray-500">Your Agent ID</p>
            <p className="text-xl font-bold text-gray-900">{agentId}</p>
          </div>
          <p className="text-sm text-gray-500 mb-6">
            Please save your Agent ID for reference. Approval usually takes 24-48 hours.
          </p>
          <button
            onClick={() => {
              setShowSuccess(false);
              setMode('login');
            }}
            className="w-full py-3 bg-red-600 text-white font-semibold rounded-xl hover:bg-red-700 transition-colors"
          >
            Back to Login
          </button>
        </div>
      </div>
    );
  }
  
  // Landing Page
  if (mode === 'landing') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-red-50 via-white to-orange-50">
        {/* Hero Section */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            {/* Left Content */}
            <div>
              <h1 className="text-4xl lg:text-5xl font-bold text-gray-900 mb-6">
                Earn Money by <span className="text-red-600">Onboarding Customers</span>
              </h1>
              
              <p className="text-lg text-gray-600 mb-8">
                Join our network of agents and earn commissions for every customer you bring to TepStore. 
                Help businesses and individuals access device financing while building your income.
              </p>
              
              {/* Benefits */}
              <div className="space-y-3 mb-8">
                {[
                  'Earn up to 5% commission on every deal',
                  'Real-time dashboard to track your earnings',
                  'Support from TepStore team',
                  'No capital required to start',
                ].map((benefit, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <span className="w-1.5 h-1.5 rounded-full bg-red-600 flex-shrink-0" />
                    <span className="text-gray-700">{benefit}</span>
                  </div>
                ))}
              </div>
              
              {/* CTA Buttons */}
              <div className="flex flex-col sm:flex-row gap-4">
                <button
                  onClick={() => setMode('register')}
                  className="flex items-center justify-center gap-2 px-6 py-3 bg-red-600 text-white font-semibold rounded-xl hover:bg-red-700 transition-colors"
                >
                  Register as Agent
                  <ArrowRightIcon className="w-5 h-5" />
                </button>
                <button
                  onClick={() => setMode('login')}
                  className="flex items-center justify-center gap-2 px-6 py-3 bg-white border-2 border-gray-200 text-gray-700 font-semibold rounded-xl hover:border-gray-300 transition-colors"
                >
                  Already an Agent? Sign In
                </button>
              </div>
              
              {error && (
                <div className="mt-4 p-4 bg-yellow-50 border border-yellow-200 rounded-lg text-yellow-800">
                  {error}
                </div>
              )}
            </div>
            
            {/* Right - Stats Card */}
            <div className="bg-white rounded-3xl shadow-2xl p-8 lg:p-10">
              <h3 className="text-2xl font-bold text-gray-900 mb-6">Agent Benefits</h3>
              
              <div className="grid grid-cols-2 gap-6 mb-8">
                <div className="bg-red-50 rounded-2xl p-6 text-center">
                  <p className="text-3xl font-bold text-red-600">5%</p>
                  <p className="text-sm text-gray-600">Commission Rate</p>
                </div>
                <div className="bg-red-50 rounded-2xl p-6 text-center">
                  <p className="text-3xl font-bold text-red-600">24hrs</p>
                  <p className="text-sm text-gray-600">Quick Approval</p>
                </div>
                <div className="bg-red-50 rounded-2xl p-6 text-center">
                  <p className="text-3xl font-bold text-red-600">KES 0</p>
                  <p className="text-sm text-gray-600">Startup Cost</p>
                </div>
                <div className="bg-red-50 rounded-2xl p-6 text-center">
                  <p className="text-3xl font-bold text-red-600">∞</p>
                  <p className="text-sm text-gray-600">Earning Potential</p>
                </div>
              </div>
              
              <div className="border-t pt-6">
                <h4 className="font-semibold text-gray-900 mb-4">How it Works</h4>
                <div className="space-y-4">
                  <div className="flex gap-4">
                    <div className="w-8 h-8 rounded-full bg-red-100 flex items-center justify-center text-red-600 font-bold text-sm">1</div>
                    <div>
                      <p className="font-medium text-gray-900">Register & Get Approved</p>
                      <p className="text-sm text-gray-500">Submit your KYC documents</p>
                    </div>
                  </div>
                  <div className="flex gap-4">
                    <div className="w-8 h-8 rounded-full bg-red-100 flex items-center justify-center text-red-600 font-bold text-sm">2</div>
                    <div>
                      <p className="font-medium text-gray-900">Onboard Customers</p>
                      <p className="text-sm text-gray-500">Use the agent portal to add leads</p>
                    </div>
                  </div>
                  <div className="flex gap-4">
                    <div className="w-8 h-8 rounded-full bg-red-100 flex items-center justify-center text-red-600 font-bold text-sm">3</div>
                    <div>
                      <p className="font-medium text-gray-900">Earn Commissions</p>
                      <p className="text-sm text-gray-500">Get paid for closed deals</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }
  
  // Login Form
  if (mode === 'login') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-red-50 via-white to-orange-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-8">
          <button
            onClick={() => setMode('landing')}
            className="text-gray-500 hover:text-gray-700 mb-6"
          >
            ← Back
          </button>
          
          <div className="text-center mb-8">
            <div className="w-16 h-16 bg-red-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <UserGroupIcon className="w-8 h-8 text-red-600" />
            </div>
            <h2 className="text-2xl font-bold text-gray-900">Agent Login</h2>
            <p className="text-gray-500">Sign in to access your portal</p>
          </div>
          
          {error && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
              {error}
            </div>
          )}
          
          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Phone Number</label>
              <div className="relative">
                <PhoneIcon className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="tel"
                  value={loginData.phone}
                  onChange={(e) => setLoginData({ ...loginData, phone: e.target.value })}
                  placeholder="0712345678"
                  className="w-full pl-12 pr-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500 focus:border-red-500 text-gray-900"
                  required
                />
              </div>
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Password</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={loginData.password}
                  onChange={(e) => setLoginData({ ...loginData, password: e.target.value })}
                  placeholder="••••••••"
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500 focus:border-red-500 text-gray-900"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 transform -translate-y-1/2 text-gray-400"
                >
                  {showPassword ? <EyeSlashIcon className="w-5 h-5" /> : <EyeIcon className="w-5 h-5" />}
                </button>
              </div>
            </div>
            
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-red-600 text-white font-semibold rounded-xl hover:bg-red-700 transition-colors disabled:opacity-50"
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>
          
          <p className="text-center mt-6 text-gray-500">
            Not registered?{' '}
            <button onClick={() => setMode('register')} className="text-red-600 font-medium hover:underline">
              Apply as Agent
            </button>
          </p>
        </div>
      </div>
    );
  }
  
  // Registration Form
  return (
    <div className="min-h-screen bg-gradient-to-br from-red-50 via-white to-orange-50 py-8 px-4">
      <div className="max-w-2xl mx-auto">
        <div className="bg-white rounded-2xl shadow-xl p-8">
          <button
            onClick={() => setMode('landing')}
            className="text-gray-500 hover:text-gray-700 mb-6"
          >
            ← Back
          </button>
          
          <div className="text-center mb-8">
            <h2 className="text-2xl font-bold text-gray-900">Agent Application</h2>
            <p className="text-gray-500">Complete your KYC to become a TepStore agent</p>
          </div>
          
          {error && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm flex items-start gap-2">
              <XMarkIcon className="w-5 h-5 flex-shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
          
          <form onSubmit={handleRegister} className="space-y-6">
            {/* Passport Photo */}
            <div className="flex justify-center mb-6">
              <label className="cursor-pointer">
                <div className={`w-32 h-32 rounded-full border-2 border-dashed ${photoPreview ? 'border-green-500' : 'border-gray-300'} flex items-center justify-center overflow-hidden bg-gray-50 hover:bg-gray-100 transition-colors`}>
                  {photoPreview ? (
                    <Image src={photoPreview} alt="Passport" width={128} height={128} className="w-full h-full object-cover" />
                  ) : (
                    <div className="text-center">
                      <CameraIcon className="w-8 h-8 text-gray-400 mx-auto mb-1" />
                      <p className="text-xs text-gray-500">Upload Photo</p>
                    </div>
                  )}
                </div>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoChange}
                  className="hidden"
                />
              </label>
            </div>
            <p className="text-center text-sm text-gray-500 -mt-4 mb-6">Passport Photo (required)</p>
            
            {/* Personal Details */}
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Full Name *</label>
                <div className="relative">
                  <IdentificationIcon className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <input
                    type="text"
                    value={registerData.full_name}
                    onChange={(e) => setRegisterData({ ...registerData, full_name: e.target.value })}
                    placeholder="John Doe"
                    className="w-full pl-12 pr-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500 focus:border-red-500 text-gray-900"
                    required
                  />
                </div>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">ID Number *</label>
                <input
                  type="text"
                  value={registerData.id_number}
                  onChange={(e) => setRegisterData({ ...registerData, id_number: e.target.value })}
                  placeholder="12345678"
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500 focus:border-red-500 text-gray-900"
                  required
                />
              </div>
            </div>
            
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Phone Number *</label>
                <div className="relative">
                  <PhoneIcon className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <input
                    type="tel"
                    value={registerData.phone}
                    onChange={(e) => setRegisterData({ ...registerData, phone: e.target.value })}
                    placeholder="0712345678"
                    className="w-full pl-12 pr-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500 focus:border-red-500 text-gray-900"
                    required
                  />
                </div>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Email *</label>
                <div className="relative">
                  <EnvelopeIcon className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <input
                    type="email"
                    value={registerData.email}
                    onChange={(e) => setRegisterData({ ...registerData, email: e.target.value })}
                    placeholder="agent@example.com"
                    className="w-full pl-12 pr-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500 focus:border-red-500 text-gray-900"
                    required
                  />
                </div>
              </div>
            </div>
            
            {/* Location */}
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">County *</label>
                <div className="relative">
                  <MapPinIcon className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <input
                    type="text"
                    value={registerData.county}
                    onChange={(e) => setRegisterData({ ...registerData, county: e.target.value })}
                    placeholder="Nairobi"
                    className="w-full pl-12 pr-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500 focus:border-red-500 text-gray-900"
                    required
                  />
                </div>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Town *</label>
                <input
                  type="text"
                  value={registerData.town}
                  onChange={(e) => setRegisterData({ ...registerData, town: e.target.value })}
                  placeholder="Westlands"
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500 focus:border-red-500 text-gray-900"
                  required
                />
              </div>
            </div>
            
            {/* Password */}
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Password *</label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={registerData.password}
                    onChange={(e) => setRegisterData({ ...registerData, password: e.target.value })}
                    placeholder="Min. 6 characters"
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500 focus:border-red-500 text-gray-900"
                    required
                    minLength={6}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-1/2 transform -translate-y-1/2 text-gray-400"
                  >
                    {showPassword ? <EyeSlashIcon className="w-5 h-5" /> : <EyeIcon className="w-5 h-5" />}
                  </button>
                </div>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Confirm Password *</label>
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={registerData.confirmPassword}
                  onChange={(e) => setRegisterData({ ...registerData, confirmPassword: e.target.value })}
                  placeholder="Confirm password"
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500 focus:border-red-500 text-gray-900"
                  required
                />
              </div>
            </div>
            
            <button
              type="submit"
              disabled={loading}
              className="w-full py-4 bg-red-600 text-white font-semibold rounded-xl hover:bg-red-700 transition-colors disabled:opacity-50"
            >
              {loading ? 'Submitting...' : 'Submit Application'}
            </button>
          </form>
          
          <p className="text-center mt-6 text-gray-500">
            Already registered?{' '}
            <button onClick={() => setMode('login')} className="text-red-600 font-medium hover:underline">
              Sign In
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
