'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { productsAPI, employersAPI, dlightAPI, Product, Employer, DLightDevice } from '@/lib/api';
import { useStore } from '@/lib/store-context';
import ProductCard from '@/components/products/ProductCard';
import { 
  UserIcon, 
  BuildingOfficeIcon, 
  UsersIcon, 
  BuildingLibraryIcon,
  ArrowRightIcon,
  ArrowLeftIcon,
  CheckCircleIcon,
  MagnifyingGlassIcon,
  FunnelIcon,
  DevicePhoneMobileIcon,
} from '@heroicons/react/24/outline';

// Profile types
const profileTypes = [
  { id: 'individual', name: 'Individual', description: 'Personal device financing', icon: UserIcon },
  { id: 'business', name: 'Business', description: 'For your company or enterprise', icon: BuildingOfficeIcon },
  { id: 'group', name: 'Group', description: 'Chama, SACCO, or cooperative', icon: UsersIcon },
  { id: 'other', name: 'Other', description: 'NGO, Government Agency, etc.', icon: BuildingLibraryIcon },
];

// Employment status options
const employmentStatuses = [
  { id: 'employed', name: 'Employed' },
  { id: 'self-employed', name: 'Self-Employed' },
  { id: 'not-employed', name: 'Not Employed' },
];

// Generate TEP ID
const generateTepId = () => {
  const year = new Date().getFullYear();
  const random = Math.random().toString(36).substring(2, 7).toUpperCase();
  return `TEP-${year}-${random}`;
};

export default function MSMEPage() {
  const router = useRouter();
  const { user, isAuthenticated, register, login } = useStore();
  
  // Flow state
  const [currentStep, setCurrentStep] = useState(1);
  const [profileType, setProfileType] = useState<string | null>(null);
  const [deviceCategory, setDeviceCategory] = useState<string | null>(null);
  
  // Registration form state (simplified to 3 steps)
  const [registrationStep, setRegistrationStep] = useState(1);
  const [authMode, setAuthMode] = useState<'register' | 'login'>('register');
  const [loginData, setLoginData] = useState({ phone: '', password: '' });
  const [formData, setFormData] = useState({
    employmentStatus: '',
    employerId: '',
    employerName: '',
    phoneNumber: '',
    nationalId: '',
    email: '',
    firstName: '',
    lastName: '',
    password: '',
  });
  const [errorMessage, setErrorMessage] = useState('');
  
  // Data
  const [employers, setEmployers] = useState<Employer[]>([]);
  const [employerSearch, setEmployerSearch] = useState('');
  const [products, setProducts] = useState<Product[]>([]);
  const [dlightDevices, setDlightDevices] = useState<DLightDevice[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [showCatalogue, setShowCatalogue] = useState(false);

  // TEP ID is generated during registration submission, not on mount

  // Load employers
  useEffect(() => {
    const fetchEmployers = async () => {
      try {
        const data = await employersAPI.getAll();
        setEmployers(data);
      } catch (error) {
        console.error('Error fetching employers:', error);
      }
    };
    fetchEmployers();
  }, []);

  // Load products when showing catalogue
  useEffect(() => {
    if (showCatalogue && deviceCategory) {
      const fetchProducts = async () => {
        setLoading(true);
        try {
          if (deviceCategory === 'consumer') {
            // Fetch d.light devices for consumer category
            const devices = await dlightAPI.getAll();
            setDlightDevices(devices);
            setProducts([]);
          } else {
            // Fetch enterprise products for business category
            const response = await productsAPI.getByType('enterprise');
            setProducts(response.results || []);
            setDlightDevices([]);
          }
        } catch (error) {
          console.error('Error fetching products:', error);
        } finally {
          setLoading(false);
        }
      };
      fetchProducts();
    }
  }, [showCatalogue, deviceCategory]);

  // Filter employers by search
  const filteredEmployers = employers.filter(emp =>
    emp.name.toLowerCase().includes(employerSearch.toLowerCase())
  );

  // Filter and sort products (for enterprise)
  const filteredProducts = products.filter(product =>
    product.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    product.brand?.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const sortedProducts = [...filteredProducts].sort((a, b) => {
    switch (sortBy) {
      case 'price-low':
        return parseFloat(a.current_price) - parseFloat(b.current_price);
      case 'price-high':
        return parseFloat(b.current_price) - parseFloat(a.current_price);
      case 'name':
        return a.name.localeCompare(b.name);
      default:
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    }
  });

  // Filter and sort d.light devices (for consumer)
  const filteredDlightDevices = dlightDevices.filter(device =>
    device.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    device.model_number?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const sortedDlightDevices = [...filteredDlightDevices].sort((a, b) => {
    switch (sortBy) {
      case 'price-low':
        return parseFloat(a.price) - parseFloat(b.price);
      case 'price-high':
        return parseFloat(b.price) - parseFloat(a.price);
      case 'name':
        return a.name.localeCompare(b.name);
      default:
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    }
  });

  // Handle profile type selection
  const handleProfileTypeSelect = (type: string) => {
    setProfileType(type);
    setCurrentStep(2);
  };

  // Handle device category selection
  const handleDeviceCategorySelect = (category: string) => {
    setDeviceCategory(category);
    if (category === 'consumer') {
      if (isAuthenticated) {
        setShowCatalogue(true);
      } else {
        setCurrentStep(3);
      }
    } else {
      setShowCatalogue(true);
    }
  };

  // Handle login submit
  const handleLoginSubmit = async () => {
    setErrorMessage('');
    setSubmitting(true);
    
    try {
      await login(loginData.phone.replace(/\s/g, ''), loginData.password);
      setShowCatalogue(true);
    } catch (error: unknown) {
      console.error('Login error:', error);
      let message = 'Login failed. Please check your credentials.';
      if (error instanceof Error) {
        message = error.message;
      }
      setErrorMessage(message);
    } finally {
      setSubmitting(false);
    }
  };

  // Handle registration form submit (now 2 steps)
  const handleRegistrationSubmit = async () => {
    setErrorMessage('');
    
    if (registrationStep < 2) {
      setRegistrationStep(registrationStep + 1);
      return;
    }

    // Final submit - generate TEP ID at submission time
    setSubmitting(true);
    const tepId = generateTepId();
    try {
      await register({
        username: formData.phoneNumber.replace(/\s/g, ''),
        email: formData.email || `${formData.phoneNumber.replace(/\s/g, '')}@tepstore.africa`,
        password: formData.password,
        first_name: formData.firstName,
        last_name: formData.lastName,
        phone: formData.phoneNumber,
        tep_id: tepId,
        employment_status: formData.employmentStatus,
        employer: formData.employerId ? parseInt(formData.employerId) : null,
        national_id: formData.nationalId,
        user_type: profileType,
      });
      
      setShowCatalogue(true);
    } catch (error: unknown) {
      console.error('Registration error:', error);
      let message = 'Registration failed. Please try again.';
      if (error instanceof Error) {
        message = error.message;
      } else if (typeof error === 'object' && error !== null) {
        // Handle object errors
        const errObj = error as Record<string, unknown>;
        if (errObj.message) {
          message = typeof errObj.message === 'string' ? errObj.message : JSON.stringify(errObj.message);
        } else if (errObj.details) {
          message = typeof errObj.details === 'string' ? errObj.details : JSON.stringify(errObj.details);
        }
      }
      setErrorMessage(message);
    } finally {
      setSubmitting(false);
    }
  };

  // Can proceed to next registration step? (2 steps total)
  const canProceedRegistration = () => {
    switch (registrationStep) {
      case 1:
        // Step 1: Employment status + Employer (if employed)
        if (!formData.employmentStatus) return false;
        if (formData.employmentStatus === 'employed' && !formData.employerId) return false;
        return true;
      case 2:
        // Step 2: Contact + Personal details
        return formData.phoneNumber.replace(/\s/g, '').length >= 10 && 
               formData.nationalId.length >= 6 && 
               formData.firstName.length > 0 && 
               formData.lastName.length > 0 &&
               formData.password.length >= 6;
      default:
        return false;
    }
  };

  // If already authenticated, skip to step 2
  useEffect(() => {
    if (isAuthenticated && user && currentStep === 1) {
      setCurrentStep(2);
    }
  }, [isAuthenticated, user, currentStep]);

  // Render Step 1: Profile Type Selection
  const renderProfileTypeSelection = () => (
    <div className="max-w-4xl mx-auto">
      <div className="text-center mb-12">
        <h1 className="text-3xl lg:text-4xl font-bold text-gray-900 mb-4">
          Let's Get Started
        </h1>
        <p className="text-lg text-gray-600">
          Tell us about yourself so we can find the best financing options for you
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        {profileTypes.map((type) => (
          <button
            key={type.id}
            onClick={() => handleProfileTypeSelect(type.id)}
            className="group bg-white rounded-2xl p-6 border-2 border-gray-100 hover:border-red-500 hover:shadow-lg transition-all text-left"
          >
            <div className="flex items-start gap-4">
              <div className="w-14 h-14 bg-red-50 rounded-xl flex items-center justify-center group-hover:bg-red-100 transition-colors">
                <type.icon className="w-7 h-7 text-red-600" />
              </div>
              <div className="flex-1">
                <h3 className="text-xl font-semibold text-gray-900 mb-1">{type.name}</h3>
                <p className="text-gray-600">{type.description}</p>
              </div>
              <ArrowRightIcon className="w-5 h-5 text-gray-400 group-hover:text-red-600 transition-colors mt-1" />
            </div>
          </button>
        ))}
      </div>
    </div>
  );

  // Render Step 2: Device Category Selection (Simplified - no colors/icons)
  const renderDeviceCategorySelection = () => (
    <div className="max-w-2xl mx-auto">
      <button 
        onClick={() => setCurrentStep(1)}
        className="flex items-center gap-2 text-gray-600 hover:text-red-600 mb-8 transition-colors"
      >
        <ArrowLeftIcon className="w-4 h-4" />
        Back
      </button>

      <div className="text-center mb-12">
        <h1 className="text-3xl lg:text-4xl font-bold text-gray-900 mb-4">
          What type of device are you looking for?
        </h1>
      </div>

      <div className="space-y-4">
        <button
          onClick={() => handleDeviceCategorySelect('consumer')}
          className="w-full bg-white rounded-2xl p-6 border-2 border-gray-100 hover:border-red-500 hover:shadow-lg transition-all text-left"
        >
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-xl font-semibold text-gray-900 mb-1">Consumer Devices</h3>
              <p className="text-gray-600">Entry-level smartphones with salary deduction financing</p>
            </div>
            <ArrowRightIcon className="w-5 h-5 text-gray-400" />
          </div>
        </button>

        <button
          onClick={() => handleDeviceCategorySelect('business')}
          className="w-full bg-white rounded-2xl p-6 border-2 border-gray-100 hover:border-red-500 hover:shadow-lg transition-all text-left"
        >
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-xl font-semibold text-gray-900 mb-1">Business Devices</h3>
              <p className="text-gray-600">Mid to high-tier devices with soft POS & e-TIMS</p>
            </div>
            <ArrowRightIcon className="w-5 h-5 text-gray-400" />
          </div>
        </button>
      </div>
    </div>
  );

  // Render Step 3: Registration or Login
  const renderRegistration = () => (
    <div className="max-w-xl mx-auto">
      <button 
        onClick={() => {
          if (authMode === 'login') {
            setAuthMode('register');
            setErrorMessage('');
          } else if (registrationStep > 1) {
            setRegistrationStep(registrationStep - 1);
          } else {
            setCurrentStep(2);
          }
        }}
        className="flex items-center gap-2 text-gray-600 hover:text-red-600 mb-8 transition-colors"
      >
        <ArrowLeftIcon className="w-4 h-4" />
        Back
      </button>

      {/* Auth Mode Toggle */}
      <div className="text-center mb-6">
        <h1 className="text-2xl font-bold text-gray-900 mb-2">
          {authMode === 'login' ? 'Welcome Back' : 'Create Your Account'}
        </h1>
        <p className="text-gray-600 mb-4">Access MSME device financing</p>
        <div className="inline-flex bg-gray-100 rounded-xl p-1">
          <button
            onClick={() => { setAuthMode('register'); setErrorMessage(''); }}
            className={`px-6 py-2 rounded-lg font-medium transition-all ${
              authMode === 'register' ? 'bg-red-600 text-white shadow-sm' : 'text-gray-600 hover:text-red-600'
            }`}
          >
            Register
          </button>
          <button
            onClick={() => { setAuthMode('login'); setErrorMessage(''); }}
            className={`px-6 py-2 rounded-lg font-medium transition-all ${
              authMode === 'login' ? 'bg-red-600 text-white shadow-sm' : 'text-gray-600 hover:text-red-600'
            }`}
          >
            Login
          </button>
        </div>
      </div>

      {errorMessage && (
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded-xl mb-6">
          {errorMessage}
        </div>
      )}

      {/* Login Form */}
      {authMode === 'login' && (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Phone Number</label>
              <input
                type="tel"
                placeholder="0712 345 678"
                value={loginData.phone}
                onChange={(e) => setLoginData({ ...loginData, phone: e.target.value })}
                className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500 focus:border-transparent text-lg text-gray-900 bg-white"
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Password</label>
              <input
                type="password"
                placeholder="Enter your password"
                value={loginData.password}
                onChange={(e) => setLoginData({ ...loginData, password: e.target.value })}
                className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500 focus:border-transparent text-lg text-gray-900 bg-white"
              />
            </div>
          </div>

          <button
            onClick={handleLoginSubmit}
            disabled={!loginData.phone || !loginData.password || submitting}
            className="w-full mt-6 py-4 bg-red-600 text-white font-semibold rounded-xl hover:bg-red-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
          >
            {submitting ? 'Logging in...' : 'Login'}
          </button>

          <p className="text-center text-sm text-gray-500 mt-4">
            Don&apos;t have an account?{' '}
            <button onClick={() => setAuthMode('register')} className="text-red-600 font-medium hover:underline">
              Register
            </button>
          </p>
        </div>
      )}

      {/* Registration Form */}
      {authMode === 'register' && (
        <>
          {/* Progress indicator */}
          <div className="flex items-center justify-center gap-2 mb-8">
            {[1, 2].map((step) => (
              <div
                key={step}
                className={`h-2 rounded-full transition-all ${
                  step === registrationStep ? 'w-8 bg-red-600' : 
                  step < registrationStep ? 'w-2 bg-red-600' : 'w-2 bg-gray-200'
                }`}
              />
            ))}
          </div>

          <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
            {/* Step 1: Employment Status + Employer */}
            {registrationStep === 1 && (
              <div>
                <h2 className="text-xl font-bold text-gray-900 mb-6">Employment Information</h2>
                
                <div className="mb-6">
                  <label className="block text-sm font-medium text-gray-700 mb-3">Employment Status</label>
                  <div className="grid grid-cols-3 gap-3">
                    {employmentStatuses.map((status) => (
                      <button
                        key={status.id}
                        onClick={() => setFormData({ ...formData, employmentStatus: status.id, employerId: '' })}
                        className={`p-4 rounded-xl border-2 text-sm font-semibold transition-all ${
                          formData.employmentStatus === status.id
                            ? 'border-red-500 bg-red-50 text-red-700 shadow-md'
                            : 'border-gray-300 bg-white text-gray-700 hover:border-red-400 hover:bg-red-50'
                        }`}
                      >
                        {status.name}
                      </button>
                    ))}
                  </div>
                </div>
            
                {formData.employmentStatus === 'employed' && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Select Your Employer</label>
                    <div className="relative mb-3">
                      <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                      <input
                        type="text"
                        placeholder="Search employer..."
                        value={employerSearch}
                        onChange={(e) => setEmployerSearch(e.target.value)}
                        className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500 focus:border-transparent text-gray-900 bg-white"
                      />
                    </div>
                    
                    <div className="max-h-48 overflow-y-auto space-y-2">
                      {filteredEmployers.slice(0, 10).map((employer) => (
                        <button
                          key={employer.id}
                          onClick={() => setFormData({ ...formData, employerId: employer.id.toString(), employerName: employer.name })}
                          className={`w-full p-3 rounded-xl border-2 text-left transition-all ${
                            formData.employerId === employer.id.toString()
                              ? 'border-red-500 bg-red-50'
                              : 'border-gray-200 hover:border-red-300'
                          }`}
                        >
                          <p className="font-medium text-gray-900">{employer.name}</p>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

        {/* Step 2: Contact & Personal Details (Combined) */}
        {registrationStep === 2 && (
          <div>
            <h2 className="text-xl font-bold text-gray-900 mb-6">Your Details</h2>
            
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">First Name *</label>
                  <input
                    type="text"
                    placeholder="John"
                    value={formData.firstName}
                    onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500 focus:border-transparent text-gray-900 bg-white"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Last Name *</label>
                  <input
                    type="text"
                    placeholder="Doe"
                    value={formData.lastName}
                    onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500 focus:border-transparent text-gray-900 bg-white"
                  />
                </div>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Phone Number *</label>
                <input
                  type="tel"
                  placeholder="0712 345 678"
                  value={formData.phoneNumber}
                  onChange={(e) => setFormData({ ...formData, phoneNumber: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500 focus:border-transparent text-lg text-gray-900 bg-white"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Email (Optional)</label>
                <input
                  type="email"
                  placeholder="you@email.com"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500 focus:border-transparent text-gray-900 bg-white"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">National ID Number *</label>
                <input
                  type="text"
                  placeholder="12345678"
                  value={formData.nationalId}
                  onChange={(e) => setFormData({ ...formData, nationalId: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500 focus:border-transparent text-lg text-gray-900 bg-white"
                />
                <p className="text-xs text-gray-500 mt-1">Used for verification only - no credit check</p>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Create Password *</label>
                <input
                  type="password"
                  placeholder="Minimum 6 characters"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500 focus:border-transparent text-lg text-gray-900 bg-white"
                />
                <p className="text-xs text-gray-500 mt-1">You&apos;ll use this to log in with your phone number</p>
              </div>
            </div>
          </div>
        )}
          </div>

        {/* Continue Button */}
        <button
          onClick={handleRegistrationSubmit}
          disabled={!canProceedRegistration() || submitting}
          className="w-full mt-6 py-4 bg-red-600 text-white font-semibold rounded-xl hover:bg-red-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
        >
          {submitting ? (
            'Creating account...'
          ) : registrationStep === 2 ? (
            <>
              Complete Registration
              <CheckCircleIcon className="w-5 h-5" />
            </>
          ) : (
            <>
              Continue
              <ArrowRightIcon className="w-5 h-5" />
            </>
          )}
        </button>

        <p className="text-center text-sm text-gray-500 mt-4">
          Already have an account?{' '}
          <button onClick={() => setAuthMode('login')} className="text-red-600 font-medium hover:underline">
            Login
          </button>
        </p>
        </>
      )}
    </div>
  );

  // Render Catalogue
  const renderCatalogue = () => (
    <div>
      {/* Header */}
      <div className="bg-gradient-to-br from-red-600 via-red-700 to-red-800 text-white py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <button 
            onClick={() => {
              setShowCatalogue(false);
              setCurrentStep(2);
            }}
            className="flex items-center gap-2 text-white/80 hover:text-white mb-4 transition-colors"
          >
            <ArrowLeftIcon className="w-4 h-4" />
            Back
          </button>
          
          <h1 className="text-2xl font-bold">
            {deviceCategory === 'consumer' ? 'Consumer Devices' : 'Business Devices'}
          </h1>
          <p className="text-red-100">
            {deviceCategory === 'consumer' 
              ? 'Entry-level smartphones with salary deduction financing'
              : 'Business phones with soft POS & e-TIMS capabilities'
            }
          </p>
          
          {isAuthenticated && user && (
            <p className="text-sm text-red-100 mt-2">
              Logged in as {user.first_name} {user.last_name}
            </p>
          )}
        </div>
      </div>

      {/* Products Section */}
      <section className="py-8 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Filters */}
          <div className="flex flex-col md:flex-row gap-4 mb-6">
            <div className="flex-1 relative">
              <MagnifyingGlassIcon className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="text"
                placeholder="Search devices..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-12 pr-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500 focus:border-transparent text-gray-900 bg-white"
              />
            </div>
            <div className="flex items-center gap-2">
              <FunnelIcon className="w-5 h-5 text-gray-400" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500 focus:border-transparent bg-white"
              >
                <option value="newest">Newest First</option>
                <option value="price-low">Price: Low to High</option>
                <option value="price-high">Price: High to Low</option>
                <option value="name">Name A-Z</option>
              </select>
            </div>
          </div>

          {/* Products Grid */}
          {loading ? (
            <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {[...Array(8)].map((_, i) => (
                <div key={i} className="bg-white rounded-2xl p-4 animate-pulse">
                  <div className="aspect-square bg-gray-200 rounded-xl mb-4" />
                  <div className="h-4 bg-gray-200 rounded mb-2" />
                  <div className="h-4 bg-gray-200 rounded w-2/3" />
                </div>
              ))}
            </div>
          ) : deviceCategory === 'consumer' ? (
            // d.light devices grid for consumer
            sortedDlightDevices.length > 0 ? (
              <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {sortedDlightDevices.map((device) => (
                  <Link
                    key={device.id}
                    href={`/msme/consumer/${device.slug}`}
                    className="bg-white rounded-2xl p-4 shadow-sm hover:shadow-lg transition-all group"
                  >
                    <div className="aspect-square relative mb-4 rounded-xl overflow-hidden bg-gray-100">
                      {device.image ? (
                        <Image
                          src={device.image}
                          alt={device.name}
                          fill
                          className="object-contain p-2 group-hover:scale-105 transition-transform"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <DevicePhoneMobileIcon className="w-16 h-16 text-gray-300" />
                        </div>
                      )}
                      {device.is_featured && (
                        <span className="absolute top-2 left-2 bg-red-600 text-white text-xs px-2 py-1 rounded-full">
                          Featured
                        </span>
                      )}
                    </div>
                    <h3 className="font-semibold text-gray-900 mb-1 line-clamp-2">
                      {device.name}
                    </h3>
                    {device.model_number && (
                      <p className="text-sm text-gray-500 mb-2">{device.model_number}</p>
                    )}
                    <div className="flex items-baseline gap-2">
                      <span className="text-lg font-bold text-red-600">
                        KES {parseInt(device.price).toLocaleString()}
                      </span>
                    </div>
                    <div className="mt-2 text-sm text-gray-600">
                      <span className="text-green-600 font-medium">
                        KES {parseInt(device.calculated_monthly).toLocaleString()}/month
                      </span>
                      <span className="text-gray-400"> × {device.payment_duration} months</span>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="text-center py-16">
                <DevicePhoneMobileIcon className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                <p className="text-gray-500 text-lg">No d.light devices available yet</p>
                <p className="text-gray-400 text-sm mt-2">Check back soon for entry-level smartphones</p>
              </div>
            )
          ) : sortedProducts.length > 0 ? (
            // Enterprise products grid for business
            <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {sortedProducts.map((product) => (
                <ProductCard 
                  key={product.id} 
                  product={product} 
                  type="enterprise"
                  href={`/msme/business/${product.slug}`}
                />
              ))}
            </div>
          ) : (
            <div className="text-center py-16">
              <DevicePhoneMobileIcon className="w-16 h-16 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500 text-lg">No devices available yet</p>
            </div>
          )}
        </div>
      </section>
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-50">
      {!showCatalogue ? (
        <div className="py-12 px-4 sm:px-6 lg:px-8">
          {currentStep === 1 && renderProfileTypeSelection()}
          {currentStep === 2 && renderDeviceCategorySelection()}
          {currentStep === 3 && deviceCategory === 'consumer' && renderRegistration()}
        </div>
      ) : (
        renderCatalogue()
      )}
    </div>
  );
}
