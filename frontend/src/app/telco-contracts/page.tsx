'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { enterpriseAPI, EnterpriseBundle, employersAPI, Employer } from '@/lib/api';
import { useStore } from '@/lib/store-context';
import { 
  WifiIcon, 
  PhoneIcon, 
  ShieldCheckIcon,
  BuildingOffice2Icon,
  WrenchScrewdriverIcon,
  ArrowRightIcon,
  ArrowLeftIcon,
  UserIcon,
  BuildingOfficeIcon,
  TruckIcon,
  HomeModernIcon,
  BuildingStorefrontIcon,
  ComputerDesktopIcon,
  CheckCircleIcon,
  MagnifyingGlassIcon,
} from '@heroicons/react/24/outline';

// Profile types for telco contracts
const profileTypes = [
  { id: 'enterprise', name: 'Enterprise', description: 'Large organization with 50+ employees', icon: BuildingOfficeIcon },
  { id: 'sme', name: 'SME / Startup', description: 'Small to medium business (1-50 employees)', icon: BuildingStorefrontIcon },
  { id: 'fleet', name: 'Fleet / Logistics', description: 'Delivery riders, drivers, field teams', icon: TruckIcon },
  { id: 'hospitality', name: 'Hospitality', description: 'Hotels, restaurants, lodges', icon: HomeModernIcon },
  { id: 'individual', name: 'Individual', description: 'Personal device with data bundle', icon: UserIcon },
  { id: 'other', name: 'Other', description: 'NGO, Government, Institution', icon: ComputerDesktopIcon },
];

// Device quantity ranges
const quantityRanges = [
  { id: '1-5', name: '1-5 devices', description: 'Small team or personal use' },
  { id: '6-20', name: '6-20 devices', description: 'Growing team' },
  { id: '21-50', name: '21-50 devices', description: 'Medium deployment' },
  { id: '51-100', name: '51-100 devices', description: 'Large deployment' },
  { id: '100+', name: '100+ devices', description: 'Enterprise scale' },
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

export default function TelcoContractsPage() {
  const { user, isAuthenticated, register, login } = useStore();
  
  // Profiling state
  const [currentStep, setCurrentStep] = useState(1);
  const [profileType, setProfileType] = useState<string | null>(null);
  const [quantityRange, setQuantityRange] = useState<string | null>(null);
  const [showCatalogue, setShowCatalogue] = useState(false);
  
  // Registration state (for individual only)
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
  const [submitting, setSubmitting] = useState(false);
  const [employers, setEmployers] = useState<Employer[]>([]);
  const [employerSearch, setEmployerSearch] = useState('');
  
  // Data state
  const [bundles, setBundles] = useState<EnterpriseBundle[]>([]);
  const [loading, setLoading] = useState(false);

  // Load employers for registration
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

  // Load bundles when showing catalogue
  useEffect(() => {
    if (showCatalogue) {
      const fetchBundles = async () => {
        setLoading(true);
        try {
          const response = await enterpriseAPI.getBundles();
          setBundles(response.results);
        } catch (error) {
          console.error('Error fetching bundles:', error);
        } finally {
          setLoading(false);
        }
      };
      fetchBundles();
    }
  }, [showCatalogue]);

  // Filter employers by search
  const filteredEmployers = employers.filter(emp =>
    emp.name.toLowerCase().includes(employerSearch.toLowerCase())
  );

  const formatPrice = (price: string) => {
    return new Intl.NumberFormat('en-KE', {
      style: 'currency',
      currency: 'Ksh',
    }).format(parseFloat(price));
  };

  // Handle profile type selection
  const handleProfileTypeSelect = (type: string) => {
    setProfileType(type);
    // For individual, check if authenticated
    if (type === 'individual') {
      if (isAuthenticated) {
        // Skip registration, auto-select quantity and go to catalogue
        setQuantityRange('1-5');
        setShowCatalogue(true);
      } else {
        // Go to registration
        setCurrentStep(3);
      }
    } else {
      // For all other types, go to quantity selection
      setCurrentStep(2);
    }
  };

  // Handle quantity selection
  const handleQuantitySelect = (quantity: string) => {
    setQuantityRange(quantity);
    setShowCatalogue(true);
  };

  // Handle registration form submit
  const handleRegistrationSubmit = async () => {
    setErrorMessage('');
    
    if (registrationStep < 2) {
      setRegistrationStep(registrationStep + 1);
      return;
    }

    // Final submit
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
        user_type: 'individual',
      });
      
      // After successful registration, go straight to catalogue
      setQuantityRange('1-5');
      setShowCatalogue(true);
    } catch (error: unknown) {
      console.error('Registration error:', error);
      let message = 'Registration failed. Please try again.';
      if (error instanceof Error) {
        message = error.message;
      } else if (typeof error === 'object' && error !== null) {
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

  // Handle login submit
  const handleLoginSubmit = async () => {
    setErrorMessage('');
    setSubmitting(true);
    try {
      await login(loginData.phone.replace(/\s/g, ''), loginData.password);
      // After successful login, go straight to catalogue
      setQuantityRange('1-5');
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

  // Can proceed to next registration step?
  const canProceedRegistration = () => {
    switch (registrationStep) {
      case 1:
        if (!formData.employmentStatus) return false;
        if (formData.employmentStatus === 'employed' && !formData.employerId) return false;
        return true;
      case 2:
        return formData.phoneNumber.replace(/\s/g, '').length >= 10 && 
               formData.nationalId.length >= 6 && 
               formData.firstName.length > 0 && 
               formData.lastName.length > 0 &&
               formData.password.length >= 6;
      default:
        return false;
    }
  };

  // Step 1: Profile Type Selection
  const renderProfileTypeSelection = () => (
    <div className="min-h-screen bg-gray-50 py-16">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <h1 className="text-3xl lg:text-4xl font-bold text-gray-900 mb-4">
            Welcome to Telco Contracts
          </h1>
          <p className="text-lg text-gray-600">
            Tell us about your organization so we can show you the best options
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          {profileTypes.map((type) => (
            <button
              key={type.id}
              onClick={() => handleProfileTypeSelect(type.id)}
              className="group bg-white rounded-2xl p-6 border-2 border-gray-100 hover:border-red-500 hover:shadow-lg transition-all text-left"
            >
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 bg-gray-100 rounded-xl flex items-center justify-center group-hover:bg-red-50 transition-colors">
                  <type.icon className="w-6 h-6 text-gray-600 group-hover:text-red-600 transition-colors" />
                </div>
                <div className="flex-1">
                  <h3 className="text-lg font-semibold text-gray-900 mb-1">{type.name}</h3>
                  <p className="text-gray-500 text-sm">{type.description}</p>
                </div>
                <ArrowRightIcon className="w-5 h-5 text-gray-300 group-hover:text-red-600 transition-colors mt-1" />
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  // Step 2: Quantity Selection
  const renderQuantitySelection = () => (
    <div className="min-h-screen bg-gray-50 py-16">
      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8">
        <button 
          onClick={() => setCurrentStep(1)}
          className="flex items-center gap-2 text-gray-600 hover:text-red-600 mb-8 transition-colors"
        >
          <ArrowLeftIcon className="w-4 h-4" />
          Back
        </button>

        <div className="text-center mb-12">
          <h1 className="text-3xl lg:text-4xl font-bold text-gray-900 mb-4">
            How many devices do you need?
          </h1>
          <p className="text-gray-600">
            This helps us recommend the right bundles and pricing
          </p>
        </div>

        <div className="space-y-3">
          {quantityRanges.map((range) => (
            <button
              key={range.id}
              onClick={() => handleQuantitySelect(range.id)}
              className="w-full bg-white rounded-2xl p-5 border-2 border-gray-100 hover:border-red-500 hover:shadow-lg transition-all text-left"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-semibold text-gray-900">{range.name}</h3>
                  <p className="text-gray-500 text-sm">{range.description}</p>
                </div>
                <ArrowRightIcon className="w-5 h-5 text-gray-300" />
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  // Main Catalogue View
  const renderCatalogue = () => (
    <div className="bg-gray-50 min-h-screen">
      {/* Compact Header with Profile Info */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <button 
              onClick={() => {
                setShowCatalogue(false);
                setCurrentStep(2);
              }}
              className="flex items-center gap-2 text-gray-600 hover:text-red-600 transition-colors"
            >
              <ArrowLeftIcon className="w-4 h-4" />
              Back
            </button>
            <div className="text-sm text-gray-500">
              <span className="font-medium text-gray-900 capitalize">{profileType?.replace('-', ' ')}</span>
              {profileType !== 'individual' && (
                <>
                  {' · '}
                  <span>{quantityRange} devices</span>
                </>
              )}
              {profileType === 'individual' && isAuthenticated && user && (
                <>
                  {' · '}
                  <span>Logged in as {user.first_name}</span>
                </>
              )}
              {' · '}
              <span>{quantityRange} devices</span>
            </div>
          </div>
        </div>
      </div>

      {/* Hero Section - Three Column Layout */}
      <section className="min-h-[500px]">
        <div className="grid lg:grid-cols-3 min-h-[500px]">
          {/* Column 1 - Telco Contracts Info */}
          <div className="bg-gradient-to-br from-red-600 to-red-700 text-white p-8 lg:p-12 flex flex-col justify-center">
            <h1 className="text-2xl lg:text-3xl font-bold mb-4">
              Telco Contracts for Your Business
            </h1>
            <p className="text-red-100 mb-6">
              Get the latest devices with data and voice bundles included.
            </p>

            <div className="grid grid-cols-3 gap-2 mb-6">
              <div className="bg-white/20 backdrop-blur-sm rounded-xl p-3 text-center">
                <WifiIcon className="w-5 h-5 mx-auto mb-1" />
                <p className="text-sm font-medium">Data</p>
              </div>
              <div className="bg-white/20 backdrop-blur-sm rounded-xl p-3 text-center">
                <PhoneIcon className="w-5 h-5 mx-auto mb-1" />
                <p className="text-sm font-medium">Voice</p>
              </div>
              <div className="bg-white/20 backdrop-blur-sm rounded-xl p-3 text-center">
                <ShieldCheckIcon className="w-5 h-5 mx-auto mb-1" />
                <p className="text-sm font-medium">MDM</p>
              </div>
            </div>

            <Link
              href="#bundles"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-white text-red-700 font-semibold rounded-xl hover:bg-red-50 transition-all w-fit text-sm"
            >
              Browse Bundles
              <ArrowRightIcon className="w-4 h-4" />
            </Link>
          </div>

          {/* Column 2 - Build Your Solution CTA */}
          <div className="bg-gradient-to-br from-indigo-600 to-indigo-700 text-white p-8 lg:p-12 flex flex-col justify-center relative overflow-hidden">
            <div className="relative">
              <h2 className="text-2xl lg:text-3xl font-bold mb-4">
                Build a Solution Just for You
              </h2>
              
              <p className="text-indigo-100 mb-4">
                Running a <span className="font-semibold text-white">hotel</span>? Managing <span className="font-semibold text-white">riders</span>?
              </p>
              
              <p className="text-indigo-200 text-sm mb-6">
                Choose your devices, pick your networks, select your bundles.
              </p>

              <Link
                href="/telco-contracts/build"
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-white text-indigo-700 font-bold rounded-xl hover:bg-indigo-50 transition-all shadow-lg text-sm"
              >
                <WrenchScrewdriverIcon className="w-4 h-4" />
                Build Your Solution
              </Link>

              <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-indigo-200">
                <span className="flex items-center gap-1">· Any device</span>
                <span className="flex items-center gap-1">· Any network</span>
              </div>
            </div>
          </div>

          {/* Column 3 - Get Personalized Help */}
          <div className="bg-gradient-to-br from-red-500 to-indigo-600 text-white p-8 lg:p-12 flex flex-col justify-center relative overflow-hidden">
            <div className="relative">
              <h2 className="text-2xl lg:text-3xl font-bold mb-4">
                Not Sure What You Need?
              </h2>
              
              <p className="text-red-100 mb-4">
                Tell us about your business and we'll recommend the perfect solution.
              </p>
              
              <p className="text-red-200 text-sm mb-6">
                Quick questionnaire · Personalized recommendation · No commitment
              </p>

              <Link
                href="/telco-contracts/consult"
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-white text-red-600 font-bold rounded-xl hover:bg-red-50 transition-all shadow-lg text-sm"
              >
                Get Recommendations
                <ArrowRightIcon className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Bundles Section */}
      <section id="bundles" className="py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-gray-900 mb-4">Available Telco Bundles</h2>
            <p className="text-lg text-gray-600">
              Choose the perfect bundle with your preferred network and data plan.
            </p>
          </div>

          {loading ? (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="bg-white rounded-2xl p-6 animate-pulse border border-gray-100">
                  <div className="aspect-square bg-gray-100 rounded-xl mb-4" />
                  <div className="h-6 bg-gray-100 rounded mb-2" />
                  <div className="h-4 bg-gray-100 rounded w-2/3 mb-4" />
                  <div className="h-10 bg-gray-100 rounded-xl" />
                </div>
              ))}
            </div>
          ) : bundles.length > 0 ? (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
              {bundles.map((bundle) => (
                <div key={bundle.id} className="bg-white rounded-2xl border border-gray-200 overflow-hidden hover:shadow-lg transition-all">
                  {/* Product Image */}
                  <div className="aspect-square bg-gray-50 p-8">
                    {bundle.product.image ? (
                      <Image
                        src={bundle.product.image}
                        alt={bundle.product.name}
                        width={300}
                        height={300}
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <BuildingOffice2Icon className="w-24 h-24 text-gray-300" />
                      </div>
                    )}
                  </div>

                  {/* Bundle Info */}
                  <div className="p-6">
                    <h3 className="text-xl font-bold text-gray-900 mb-2">{bundle.name}</h3>
                    <p className="text-gray-600 mb-4">{bundle.product.name}</p>

                    {/* Price */}
                    <div className="flex items-baseline gap-2 mb-4">
                      <span className="text-2xl font-bold text-gray-900">
                        {formatPrice(bundle.price_per_device)}
                      </span>
                      <span className="text-gray-500">/device/month</span>
                    </div>

                    {/* Action */}
                    <Link
                      href={`/telco-contracts/${bundle.id}`}
                      className="block w-full py-3 bg-red-600 text-white text-center font-medium rounded-xl hover:bg-red-700 transition-all"
                    >
                      View Product
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-16 bg-gray-50 rounded-2xl">
              <p className="text-gray-500 text-lg">No bundles available at the moment</p>
              <p className="text-gray-400 mt-2">Please contact sales for custom solutions</p>
            </div>
          )}
        </div>
      </section>

      {/* Benefits Section */}
      <section className="py-16 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-3xl font-bold text-center mb-12">Why Choose Telco Contracts?</h2>
          <div className="grid md:grid-cols-4 gap-8">
            {[
              { title: 'Cost Effective', desc: 'Predictable monthly costs with no upfront capital expenditure' },
              { title: 'Always Updated', desc: 'Get the latest devices without worrying about depreciation' },
              { title: 'Full Support', desc: '24/7 technical support and device management included' },
              { title: 'Flexible Terms', desc: 'Scale up or down based on your business needs' },
            ].map((benefit) => (
              <div key={benefit.title} className="text-center">
                <div className="w-12 h-12 bg-red-100 rounded-xl flex items-center justify-center mx-auto mb-4">
                  <span className="w-2 h-2 bg-red-600 rounded-full" />
                </div>
                <h3 className="font-semibold text-gray-900 mb-2">{benefit.title}</h3>
                <p className="text-gray-600 text-sm">{benefit.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-16 bg-gradient-to-br from-indigo-900 to-red-900 text-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl font-bold mb-4">Build a Solution Just for Your Business</h2>
          <p className="text-lg text-indigo-200 mb-4">
            Whether you're running a hotel, a fleet of delivery riders, a restaurant chain, or a growing startup — 
            we'll help you build the perfect telco package.
          </p>
          <p className="text-md text-indigo-300 mb-8">
            Choose your devices, pick your networks, select your bundles. It's that simple.
          </p>
          <Link
            href="/telco-contracts/build"
            className="inline-flex items-center gap-2 px-8 py-4 bg-white text-indigo-900 font-semibold rounded-xl hover:bg-indigo-50 transition-all"
          >
            Build Your Custom Solution
          </Link>
        </div>
      </section>
    </div>
  );

  // Step 3: Registration (for Individual only)
  const renderRegistration = () => (
    <div className="min-h-screen bg-gray-50 py-16">
      <div className="max-w-xl mx-auto px-4 sm:px-6 lg:px-8">
        <button 
          onClick={() => {
            if (authMode === 'login') {
              setAuthMode('register');
              setErrorMessage('');
            } else if (registrationStep > 1) {
              setRegistrationStep(registrationStep - 1);
            } else {
              setCurrentStep(1);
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
          <p className="text-gray-600 mb-4">Access individual telco contracts</p>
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

              {/* Step 2: Contact & Personal Details */}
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
    </div>
  );

  // Render based on current step
  if (showCatalogue) {
    return renderCatalogue();
  }

  if (currentStep === 1) {
    return renderProfileTypeSelection();
  }

  if (currentStep === 2) {
    return renderQuantitySelection();
  }

  if (currentStep === 3) {
    return renderRegistration();
  }

  return renderProfileTypeSelection();
}
