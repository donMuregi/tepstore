'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeftIcon,
  BuildingOfficeIcon,
  UserIcon,
  BriefcaseIcon,
  CheckIcon,
  ArrowRightIcon,
  MapPinIcon,
  PhoneIcon,
  EnvelopeIcon,
  DocumentTextIcon,
  CheckCircleIcon,
  DevicePhoneMobileIcon,
  CreditCardIcon,
  BanknotesIcon,
} from '@heroicons/react/24/outline';
import { agentsAPI, type Product, type Employer } from '@/lib/api';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api';

type CustomerType = 'employer' | 'employee' | 'self_employed' | '';
type FinancingType = 'checkoff' | 'bnpl' | 'msme' | '';
type FinancingIntent = 'interested' | 'not_interested' | 'undecided' | '';

interface FormData {
  customer_type: CustomerType;
  // Organisation details (for employer)
  organisation_name: string;
  organisation_size: string;
  industry: string;
  // Employment details (for employee)
  employer_id: string;
  employer_name: string;
  // Contact details
  contact_name: string;
  contact_phone: string;
  contact_email: string;
  contact_role: string;
  // Location
  county: string;
  town: string;
  // Device & Financing
  device_id: string;
  financing_type: FinancingType;
  financing_intent_status: FinancingIntent;
  // Additional
  products_of_interest: string;
  notes: string;
}

const initialFormData: FormData = {
  customer_type: '',
  organisation_name: '',
  organisation_size: '',
  industry: '',
  employer_id: '',
  employer_name: '',
  contact_name: '',
  contact_phone: '',
  contact_email: '',
  contact_role: '',
  county: '',
  town: '',
  device_id: '',
  financing_type: '',
  financing_intent_status: '',
  products_of_interest: '',
  notes: '',
};

const customerTypes = [
  {
    id: 'employer' as CustomerType,
    title: 'Employer / Company',
    description: 'Business looking to buy devices for employees',
    icon: BuildingOfficeIcon,
    color: 'blue',
  },
  {
    id: 'employee' as CustomerType,
    title: 'Salaried Employee',
    description: 'Employed individual who wants salary checkoff financing',
    icon: UserIcon,
    color: 'green',
  },
  {
    id: 'self_employed' as CustomerType,
    title: 'Self-Employed / MSME',
    description: 'Business owner or freelancer seeking MSME financing',
    icon: BriefcaseIcon,
    color: 'purple',
  },
];

const financingOptions = [
  {
    id: 'checkoff' as FinancingType,
    title: 'Salary Checkoff',
    description: 'Deducted directly from monthly salary',
    icon: CreditCardIcon,
    forTypes: ['employee'] as CustomerType[],
  },
  {
    id: 'bnpl' as FinancingType,
    title: 'Buy Now Pay Later',
    description: 'Flexible payment plan without salary deduction',
    icon: BanknotesIcon,
    forTypes: ['employee', 'self_employed'] as CustomerType[],
  },
  {
    id: 'msme' as FinancingType,
    title: 'MSME Financing',
    description: 'Business financing for entrepreneurs',
    icon: BriefcaseIcon,
    forTypes: ['self_employed'] as CustomerType[],
  },
];

const financingIntentOptions = [
  { id: 'interested' as FinancingIntent, label: 'Interested', color: 'green' },
  { id: 'undecided' as FinancingIntent, label: 'Undecided', color: 'yellow' },
  { id: 'not_interested' as FinancingIntent, label: 'Not Interested', color: 'red' },
];

const industries = [
  'Technology',
  'Finance & Banking',
  'Healthcare',
  'Education',
  'Manufacturing',
  'Retail & Commerce',
  'Agriculture',
  'Real Estate',
  'Hospitality',
  'Media & Entertainment',
  'NGO / Non-Profit',
  'Government',
  'Other',
];

const organisationSizes = [
  { value: 'micro', label: '1-10 employees' },
  { value: 'small', label: '11-50 employees' },
  { value: 'medium', label: '51-250 employees' },
  { value: 'large', label: '251-500 employees' },
  { value: 'enterprise', label: '500+ employees' },
];

const kenyanCounties = [
  'Baringo', 'Bomet', 'Bungoma', 'Busia', 'Elgeyo-Marakwet', 'Embu', 'Garissa',
  'Homa Bay', 'Isiolo', 'Kajiado', 'Kakamega', 'Kericho', 'Kiambu', 'Kilifi',
  'Kirinyaga', 'Kisii', 'Kisumu', 'Kitui', 'Kwale', 'Laikipia', 'Lamu', 'Machakos',
  'Makueni', 'Mandera', 'Marsabit', 'Meru', 'Migori', 'Mombasa', 'Murang\'a',
  'Nairobi', 'Nakuru', 'Nandi', 'Narok', 'Nyamira', 'Nyandarua', 'Nyeri',
  'Samburu', 'Siaya', 'Taita-Taveta', 'Tana River', 'Tharaka-Nithi', 'Trans-Nzoia',
  'Turkana', 'Uasin Gishu', 'Vihiga', 'Wajir', 'West Pokot'
];

const productCategories = [
  'Smartphones',
  'Laptops',
  'Tablets',
  'Smart TVs',
  'Home Appliances',
  'Office Equipment',
  'Education Tablets',
  'd.light Solar Products',
  'Enterprise Bundles',
];

export default function LeadOnboardingPage() {
  const router = useRouter();
  const [currentStep, setCurrentStep] = useState(1);
  const [formData, setFormData] = useState<FormData>(initialFormData);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [createdLeadId, setCreatedLeadId] = useState('');
  const [selectedProducts, setSelectedProducts] = useState<string[]>([]);
  
  // New states for products and employers
  const [products, setProducts] = useState<Product[]>([]);
  const [approvedEmployers, setApprovedEmployers] = useState<Employer[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [loadingEmployers, setLoadingEmployers] = useState(false);
  const [selectedDevice, setSelectedDevice] = useState<Product | null>(null);
  
  const token = typeof window !== 'undefined' ? localStorage.getItem('agentToken') : null;
  
  useEffect(() => {
    if (!token) {
      router.push('/agents');
    } else {
      // Load products and employers
      loadProducts();
      loadApprovedEmployers();
    }
  }, [token, router]);
  
  const loadProducts = async () => {
    if (!token) return;
    setLoadingProducts(true);
    try {
      const data = await agentsAPI.getProducts(token);
      if (data.success) {
        setProducts(data.results || []);
      }
    } catch (err) {
      console.error('Error loading products:', err);
    } finally {
      setLoadingProducts(false);
    }
  };
  
  const loadApprovedEmployers = async () => {
    if (!token) return;
    setLoadingEmployers(true);
    try {
      const data = await agentsAPI.getApprovedEmployers(token);
      if (data.success) {
        setApprovedEmployers(data.results || []);
      }
    } catch (err) {
      console.error('Error loading employers:', err);
    } finally {
      setLoadingEmployers(false);
    }
  };
  
  // Calculate total steps based on customer type
  const getTotalSteps = () => {
    if (formData.customer_type === 'employer') return 4;
    if (formData.customer_type === 'employee' || formData.customer_type === 'self_employed') return 5;
    return 3;
  };
  
  const totalSteps = getTotalSteps();
  
  const updateFormData = (field: keyof FormData, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    setError('');
    
    // Handle device selection
    if (field === 'device_id' && value) {
      const device = products.find(p => p.id.toString() === value);
      setSelectedDevice(device || null);
    } else if (field === 'device_id' && !value) {
      setSelectedDevice(null);
    }
    
    // Handle employer selection
    if (field === 'employer_id' && value) {
      const employer = approvedEmployers.find(e => e.id.toString() === value);
      if (employer) {
        setFormData(prev => ({ ...prev, employer_id: value, employer_name: employer.name }));
      }
    }
    
    // Reset financing type when customer type changes
    if (field === 'customer_type') {
      setFormData(prev => ({ 
        ...prev, 
        customer_type: value as CustomerType,
        financing_type: '',
        financing_intent_status: '',
        employer_id: '',
        employer_name: ''
      }));
    }
  };
  
  const toggleProduct = (product: string) => {
    setSelectedProducts(prev => 
      prev.includes(product) 
        ? prev.filter(p => p !== product)
        : [...prev, product]
    );
  };
  
  const validateStep = (): boolean => {
    if (currentStep === 1) {
      if (!formData.customer_type) {
        setError('Please select a customer type');
        return false;
      }
    } else if (currentStep === 2) {
      if (formData.customer_type === 'employer') {
        if (!formData.organisation_name.trim()) {
          setError('Organisation name is required');
          return false;
        }
        if (!formData.industry) {
          setError('Please select an industry');
          return false;
        }
      } else if (formData.customer_type === 'employee') {
        if (!formData.employer_id) {
          setError('Please select an employer');
          return false;
        }
      }
    } else if (currentStep === 3 && (formData.customer_type === 'employee' || formData.customer_type === 'self_employed')) {
      // Device & Financing step for employees and self-employed
      if (!formData.financing_type) {
        setError('Please select a financing type');
        return false;
      }
      if (!formData.financing_intent_status) {
        setError('Please indicate financing intent');
        return false;
      }
    } else if ((formData.customer_type === 'employer' && currentStep === 3) ||
               (formData.customer_type !== 'employer' && currentStep === 4)) {
      // Contact details step
      if (!formData.contact_name.trim()) {
        setError('Contact name is required');
        return false;
      }
      if (!formData.contact_phone.trim()) {
        setError('Phone number is required');
        return false;
      }
      const phoneRegex = /^(?:\+254|0)[17]\d{8}$/;
      if (!phoneRegex.test(formData.contact_phone.replace(/\s/g, ''))) {
        setError('Please enter a valid Kenyan phone number');
        return false;
      }
    }
    return true;
  };
  
  const nextStep = () => {
    if (validateStep()) {
      setCurrentStep(prev => Math.min(prev + 1, totalSteps));
    }
  };
  
  const prevStep = () => {
    setCurrentStep(prev => Math.max(prev - 1, 1));
    setError('');
  };
  
  const handleSubmit = async () => {
    if (!validateStep()) return;
    if (!token) return;
    
    setLoading(true);
    setError('');
    
    try {
      const submitData = {
        customer_type: formData.customer_type,
        organisation_name: formData.customer_type === 'employer' 
          ? formData.organisation_name 
          : formData.customer_type === 'employee' 
            ? formData.employer_name 
            : '',
        organisation_size: formData.customer_type === 'employer' ? formData.organisation_size : '',
        industry: formData.customer_type === 'employer' ? formData.industry : '',
        contact_name: formData.contact_name,
        contact_phone: formData.contact_phone,
        contact_email: formData.contact_email,
        contact_role: formData.contact_role,
        county: formData.county,
        town: formData.town,
        products_of_interest: selectedProducts.join(', '),
        notes: formData.notes,
        // New fields
        device: formData.device_id ? parseInt(formData.device_id) : null,
        employer: formData.employer_id ? parseInt(formData.employer_id) : null,
        financing_type: formData.financing_type || null,
        financing_intent_status: formData.financing_intent_status || null,
      };
      
      const res = await fetch(`${API_URL}/agents/leads/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Token ${token}`,
        },
        body: JSON.stringify(submitData),
      });
      
      const data = await res.json();
      
      if (res.ok) {
        setCreatedLeadId(data.lead_id || data.id);
        setSuccess(true);
      } else {
        setError(data.detail || data.error || 'Failed to create lead. Please try again.');
      }
    } catch {
      setError('Network error. Please check your connection and try again.');
    } finally {
      setLoading(false);
    }
  };
  
  if (success) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl p-8 max-w-md w-full text-center shadow-lg">
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <CheckCircleIcon className="w-8 h-8 text-green-600" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Lead Created!</h2>
          <p className="text-gray-500 mb-6">
            Your lead has been successfully submitted and is now being tracked.
          </p>
          
          <div className="bg-gray-50 rounded-xl p-4 mb-6">
            <p className="text-sm text-gray-500 mb-1">Lead ID</p>
            <p className="text-xl font-mono font-bold text-gray-900">{createdLeadId}</p>
          </div>
          
          {selectedDevice && (
            <div className="bg-blue-50 rounded-xl p-4 mb-6 text-left">
              <p className="text-sm text-blue-600 font-medium mb-1">Device Interest</p>
              <p className="text-gray-900">{selectedDevice.name}</p>
              <p className="text-sm text-gray-500">KES {parseFloat(selectedDevice.current_price).toLocaleString()}</p>
            </div>
          )}
          
          <div className="grid grid-cols-2 gap-4">
            <Link
              href="/agents/portal"
              className="py-3 bg-gray-100 text-gray-700 font-medium rounded-xl hover:bg-gray-200 transition-colors"
            >
              View Dashboard
            </Link>
            <button
              onClick={() => {
                setFormData(initialFormData);
                setSelectedProducts([]);
                setSelectedDevice(null);
                setCurrentStep(1);
                setSuccess(false);
              }}
              className="py-3 bg-red-600 text-white font-medium rounded-xl hover:bg-red-700 transition-colors"
            >
              Add Another
            </button>
          </div>
        </div>
      </div>
    );
  }
  
  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm sticky top-0 z-50">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center gap-4">
            <Link
              href="/agents/portal"
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <ArrowLeftIcon className="w-5 h-5 text-gray-600" />
            </Link>
            <div>
              <h1 className="text-lg font-bold text-gray-900">New Lead</h1>
              <p className="text-sm text-gray-500">Step {currentStep} of {totalSteps}</p>
            </div>
          </div>
        </div>
        
        {/* Progress Bar */}
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 pb-4">
          <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
            <div 
              className="h-full bg-red-600 rounded-full transition-all duration-300"
              style={{ width: `${(currentStep / totalSteps) * 100}%` }}
            />
          </div>
        </div>
      </header>
      
      <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Error Message */}
        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl text-red-700">
            {error}
          </div>
        )}
        
        {/* Step 1: Customer Type */}
        {currentStep === 1 && (
          <div className="space-y-6">
            <div className="text-center mb-8">
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Customer Type</h2>
              <p className="text-gray-500">What type of customer are you onboarding?</p>
            </div>
            
            <div className="space-y-4">
              {customerTypes.map((type) => (
                <button
                  key={type.id}
                  type="button"
                  onClick={() => updateFormData('customer_type', type.id)}
                  className={`w-full p-6 rounded-2xl border-2 text-left transition-all ${
                    formData.customer_type === type.id
                      ? 'border-red-600 bg-red-50'
                      : 'border-gray-200 bg-white hover:border-gray-300'
                  }`}
                >
                  <div className="flex items-center gap-4">
                    <div className={`w-14 h-14 rounded-xl flex items-center justify-center ${
                      formData.customer_type === type.id
                        ? 'bg-red-600 text-white'
                        : `bg-${type.color}-100 text-${type.color}-600`
                    }`}>
                      <type.icon className="w-7 h-7" />
                    </div>
                    <div className="flex-1">
                      <h3 className="font-semibold text-gray-900 mb-1">{type.title}</h3>
                      <p className="text-sm text-gray-500">{type.description}</p>
                    </div>
                    {formData.customer_type === type.id && (
                      <div className="w-6 h-6 bg-red-600 rounded-full flex items-center justify-center">
                        <CheckIcon className="w-4 h-4 text-white" />
                      </div>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
        
        {/* Step 2: Organisation/Employment Details (for employer or employee) */}
        {currentStep === 2 && formData.customer_type === 'employer' && (
          <div className="space-y-6">
            <div className="text-center mb-8">
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Organisation Details</h2>
              <p className="text-gray-500">Tell us about the company</p>
            </div>
            
            <div className="bg-white rounded-2xl p-6 shadow-sm space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Organisation Name *
                </label>
                <input
                  type="text"
                  value={formData.organisation_name}
                  onChange={(e) => updateFormData('organisation_name', e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-red-500 focus:border-transparent"
                  placeholder="e.g., ABC Company Ltd"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Industry *
                </label>
                <select
                  value={formData.industry}
                  onChange={(e) => updateFormData('industry', e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-red-500 focus:border-transparent"
                >
                  <option value="">Select industry</option>
                  {industries.map((industry) => (
                    <option key={industry} value={industry}>{industry}</option>
                  ))}
                </select>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Organisation Size
                </label>
                <select
                  value={formData.organisation_size}
                  onChange={(e) => updateFormData('organisation_size', e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-red-500 focus:border-transparent"
                >
                  <option value="">Select size</option>
                  {organisationSizes.map((size) => (
                    <option key={size.value} value={size.value}>{size.label}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        )}
        
        {/* Step 2: Employment Details (for employee) */}
        {currentStep === 2 && formData.customer_type === 'employee' && (
          <div className="space-y-6">
            <div className="text-center mb-8">
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Employment Details</h2>
              <p className="text-gray-500">Select the customer's employer</p>
            </div>
            
            <div className="bg-white rounded-2xl p-6 shadow-sm space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Employer *
                </label>
                {loadingEmployers ? (
                  <div className="flex items-center justify-center py-4">
                    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-red-600"></div>
                  </div>
                ) : approvedEmployers.length > 0 ? (
                  <select
                    value={formData.employer_id}
                    onChange={(e) => updateFormData('employer_id', e.target.value)}
                    className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-red-500 focus:border-transparent"
                  >
                    <option value="">Select employer</option>
                    {approvedEmployers.map((employer) => (
                      <option key={employer.id} value={employer.id}>
                        {employer.name} {employer.code ? `(${employer.code})` : ''}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="bg-yellow-50 rounded-xl p-4">
                    <p className="text-sm text-yellow-700">
                      No approved employers available for checkoff financing.
                    </p>
                  </div>
                )}
              </div>
              
              <div className="bg-green-50 rounded-xl p-4">
                <p className="text-sm text-green-700">
                  <strong>Note:</strong> Only employers with approved checkoff agreements are shown. 
                  If the employer is not listed, they may need to register with TepStore first.
                </p>
              </div>
            </div>
          </div>
        )}
        
        {/* Step 2: Self-Employed Details */}
        {currentStep === 2 && formData.customer_type === 'self_employed' && (
          <div className="space-y-6">
            <div className="text-center mb-8">
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Business Details</h2>
              <p className="text-gray-500">Tell us about the business</p>
            </div>
            
            <div className="bg-white rounded-2xl p-6 shadow-sm space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Business Name
                </label>
                <input
                  type="text"
                  value={formData.organisation_name}
                  onChange={(e) => updateFormData('organisation_name', e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-red-500 focus:border-transparent"
                  placeholder="e.g., John's Electronics Shop"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Industry
                </label>
                <select
                  value={formData.industry}
                  onChange={(e) => updateFormData('industry', e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-red-500 focus:border-transparent"
                >
                  <option value="">Select industry</option>
                  {industries.map((industry) => (
                    <option key={industry} value={industry}>{industry}</option>
                  ))}
                </select>
              </div>
              
              <div className="bg-purple-50 rounded-xl p-4">
                <p className="text-sm text-purple-700">
                  <strong>MSME Financing:</strong> Self-employed customers can access special financing 
                  options designed for small and medium enterprises.
                </p>
              </div>
            </div>
          </div>
        )}
        
        {/* Step 3: Device & Financing (for employee and self-employed) */}
        {currentStep === 3 && (formData.customer_type === 'employee' || formData.customer_type === 'self_employed') && (
          <div className="space-y-6">
            <div className="text-center mb-8">
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Device & Financing</h2>
              <p className="text-gray-500">What device is the customer interested in?</p>
            </div>
            
            <div className="bg-white rounded-2xl p-6 shadow-sm space-y-6">
              {/* Device Selection */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  <span className="flex items-center gap-2">
                    <DevicePhoneMobileIcon className="w-4 h-4" />
                    Device Interest
                  </span>
                </label>
                {loadingProducts ? (
                  <div className="flex items-center justify-center py-4">
                    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-red-600"></div>
                  </div>
                ) : products.length > 0 ? (
                  <select
                    value={formData.device_id}
                    onChange={(e) => updateFormData('device_id', e.target.value)}
                    className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-red-500 focus:border-transparent"
                  >
                    <option value="">Select a device (optional)</option>
                    {products.map((product) => (
                      <option key={product.id} value={product.id}>
                        {product.name} - KES {parseFloat(product.current_price).toLocaleString()}
                      </option>
                    ))}
                  </select>
                ) : (
                  <p className="text-sm text-gray-500">No products available</p>
                )}
                
                {selectedDevice && (
                  <div className="mt-3 p-4 bg-blue-50 rounded-xl">
                    <div className="flex items-center gap-4">
                      {selectedDevice.image && (
                        <img 
                          src={selectedDevice.image} 
                          alt={selectedDevice.name}
                          className="w-16 h-16 object-contain rounded-lg bg-white"
                        />
                      )}
                      <div>
                        <p className="font-medium text-gray-900">{selectedDevice.name}</p>
                        <p className="text-lg font-bold text-red-600">
                          KES {parseFloat(selectedDevice.current_price).toLocaleString()}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
              
              {/* Financing Type */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-3">
                  Financing Type *
                </label>
                <div className="space-y-3">
                  {financingOptions
                    .filter(opt => opt.forTypes.includes(formData.customer_type))
                    .map((option) => (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => updateFormData('financing_type', option.id)}
                        className={`w-full p-4 rounded-xl border-2 text-left transition-all ${
                          formData.financing_type === option.id
                            ? 'border-red-600 bg-red-50'
                            : 'border-gray-200 bg-white hover:border-gray-300'
                        }`}
                      >
                        <div className="flex items-center gap-4">
                          <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                            formData.financing_type === option.id
                              ? 'bg-red-600 text-white'
                              : 'bg-gray-100 text-gray-600'
                          }`}>
                            <option.icon className="w-5 h-5" />
                          </div>
                          <div className="flex-1">
                            <h4 className="font-medium text-gray-900">{option.title}</h4>
                            <p className="text-sm text-gray-500">{option.description}</p>
                          </div>
                          {formData.financing_type === option.id && (
                            <CheckIcon className="w-5 h-5 text-red-600" />
                          )}
                        </div>
                      </button>
                    ))}
                </div>
              </div>
              
              {/* Financing Intent */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-3">
                  Customer's Financing Intent *
                </label>
                <div className="flex flex-wrap gap-2">
                  {financingIntentOptions.map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => updateFormData('financing_intent_status', option.id)}
                      className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors ${
                        formData.financing_intent_status === option.id
                          ? option.color === 'green' ? 'bg-green-600 text-white' :
                            option.color === 'yellow' ? 'bg-yellow-500 text-white' :
                            'bg-red-600 text-white'
                          : option.color === 'green' ? 'bg-green-50 text-green-700 hover:bg-green-100' :
                            option.color === 'yellow' ? 'bg-yellow-50 text-yellow-700 hover:bg-yellow-100' :
                            'bg-red-50 text-red-700 hover:bg-red-100'
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
        
        {/* Contact Details Step */}
        {((formData.customer_type === 'employer' && currentStep === 3) ||
          ((formData.customer_type === 'employee' || formData.customer_type === 'self_employed') && currentStep === 4)) && (
          <div className="space-y-6">
            <div className="text-center mb-8">
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Contact Details</h2>
              <p className="text-gray-500">
                {formData.customer_type === 'employer' 
                  ? 'Who is the primary contact person?' 
                  : 'Customer\'s contact information'}
              </p>
            </div>
            
            <div className="bg-white rounded-2xl p-6 shadow-sm space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  <span className="flex items-center gap-2">
                    <UserIcon className="w-4 h-4" />
                    Full Name *
                  </span>
                </label>
                <input
                  type="text"
                  value={formData.contact_name}
                  onChange={(e) => updateFormData('contact_name', e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-red-500 focus:border-transparent"
                  placeholder="e.g., John Kamau"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  <span className="flex items-center gap-2">
                    <PhoneIcon className="w-4 h-4" />
                    Phone Number *
                  </span>
                </label>
                <input
                  type="tel"
                  value={formData.contact_phone}
                  onChange={(e) => updateFormData('contact_phone', e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-red-500 focus:border-transparent"
                  placeholder="e.g., 0712345678"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  <span className="flex items-center gap-2">
                    <EnvelopeIcon className="w-4 h-4" />
                    Email Address
                  </span>
                </label>
                <input
                  type="email"
                  value={formData.contact_email}
                  onChange={(e) => updateFormData('contact_email', e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-red-500 focus:border-transparent"
                  placeholder="e.g., john@example.com"
                />
              </div>
              
              {formData.customer_type === 'employer' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Role / Position
                  </label>
                  <input
                    type="text"
                    value={formData.contact_role}
                    onChange={(e) => updateFormData('contact_role', e.target.value)}
                    className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-red-500 focus:border-transparent"
                    placeholder="e.g., HR Manager"
                  />
                </div>
              )}
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    <span className="flex items-center gap-2">
                      <MapPinIcon className="w-4 h-4" />
                      County
                    </span>
                  </label>
                  <select
                    value={formData.county}
                    onChange={(e) => updateFormData('county', e.target.value)}
                    className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-red-500 focus:border-transparent"
                  >
                    <option value="">Select county</option>
                    {kenyanCounties.map((county) => (
                      <option key={county} value={county}>{county}</option>
                    ))}
                  </select>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Town / Area
                  </label>
                  <input
                    type="text"
                    value={formData.town}
                    onChange={(e) => updateFormData('town', e.target.value)}
                    className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-red-500 focus:border-transparent"
                    placeholder="e.g., Westlands"
                  />
                </div>
              </div>
            </div>
          </div>
        )}
        
        {/* Final Step: Products & Notes */}
        {currentStep === totalSteps && (
          <div className="space-y-6">
            <div className="text-center mb-8">
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Additional Details</h2>
              <p className="text-gray-500">What products are they interested in?</p>
            </div>
            
            <div className="bg-white rounded-2xl p-6 shadow-sm space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-3">
                  Products of Interest
                </label>
                <div className="flex flex-wrap gap-2">
                  {productCategories.map((product) => (
                    <button
                      key={product}
                      type="button"
                      onClick={() => toggleProduct(product)}
                      className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors ${
                        selectedProducts.includes(product)
                          ? 'bg-red-600 text-white'
                          : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                      }`}
                    >
                      {product}
                    </button>
                  ))}
                </div>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  <span className="flex items-center gap-2">
                    <DocumentTextIcon className="w-4 h-4" />
                    Notes
                  </span>
                </label>
                <textarea
                  value={formData.notes}
                  onChange={(e) => updateFormData('notes', e.target.value)}
                  rows={4}
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-red-500 focus:border-transparent resize-none"
                  placeholder="Any additional information about this lead..."
                />
              </div>
            </div>
            
            {/* Summary Card */}
            <div className="bg-gray-50 rounded-2xl p-6">
              <h3 className="font-semibold text-gray-900 mb-4">Summary</h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-500">Customer Type</span>
                  <span className="font-medium text-gray-900 capitalize">
                    {formData.customer_type.replace('_', ' ')}
                  </span>
                </div>
                {formData.organisation_name && (
                  <div className="flex justify-between">
                    <span className="text-gray-500">Organisation</span>
                    <span className="font-medium text-gray-900">{formData.organisation_name}</span>
                  </div>
                )}
                {formData.employer_name && (
                  <div className="flex justify-between">
                    <span className="text-gray-500">Employer</span>
                    <span className="font-medium text-gray-900">{formData.employer_name}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-gray-500">Contact</span>
                  <span className="font-medium text-gray-900">{formData.contact_name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Phone</span>
                  <span className="font-medium text-gray-900">{formData.contact_phone}</span>
                </div>
                {selectedDevice && (
                  <div className="flex justify-between">
                    <span className="text-gray-500">Device</span>
                    <span className="font-medium text-gray-900">{selectedDevice.name}</span>
                  </div>
                )}
                {formData.financing_type && (
                  <div className="flex justify-between">
                    <span className="text-gray-500">Financing</span>
                    <span className="font-medium text-blue-600 capitalize">
                      {formData.financing_type.replace('_', ' ')}
                    </span>
                  </div>
                )}
                {formData.financing_intent_status && (
                  <div className="flex justify-between">
                    <span className="text-gray-500">Intent</span>
                    <span className={`font-medium capitalize ${
                      formData.financing_intent_status === 'interested' ? 'text-green-600' :
                      formData.financing_intent_status === 'not_interested' ? 'text-red-600' :
                      'text-yellow-600'
                    }`}>
                      {formData.financing_intent_status.replace('_', ' ')}
                    </span>
                  </div>
                )}
                {selectedProducts.length > 0 && (
                  <div className="flex justify-between">
                    <span className="text-gray-500">Products</span>
                    <span className="font-medium text-gray-900 text-right max-w-[60%]">
                      {selectedProducts.join(', ')}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
        
        {/* Navigation Buttons */}
        <div className="flex items-center justify-between mt-8 pt-6 border-t border-gray-200">
          {currentStep > 1 ? (
            <button
              type="button"
              onClick={prevStep}
              className="flex items-center gap-2 px-6 py-3 text-gray-600 font-medium hover:text-gray-900 transition-colors"
            >
              <ArrowLeftIcon className="w-5 h-5" />
              Back
            </button>
          ) : (
            <Link
              href="/agents/portal"
              className="flex items-center gap-2 px-6 py-3 text-gray-600 font-medium hover:text-gray-900 transition-colors"
            >
              <ArrowLeftIcon className="w-5 h-5" />
              Cancel
            </Link>
          )}
          
          {currentStep < totalSteps ? (
            <button
              type="button"
              onClick={nextStep}
              className="flex items-center gap-2 px-6 py-3 bg-red-600 text-white font-medium rounded-xl hover:bg-red-700 transition-colors"
            >
              Continue
              <ArrowRightIcon className="w-5 h-5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSubmit}
              disabled={loading}
              className="flex items-center gap-2 px-8 py-3 bg-red-600 text-white font-medium rounded-xl hover:bg-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? (
                <>
                  <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                  Submitting...
                </>
              ) : (
                <>
                  <CheckIcon className="w-5 h-5" />
                  Submit Lead
                </>
              )}
            </button>
          )}
        </div>
      </main>
    </div>
  );
}
