'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter, useParams } from 'next/navigation';
import { productsAPI, financingAPI, employersAPI, banksAPI, Product, FinancingPlan, Employer, Bank, FinancingApplication } from '@/lib/api';
import { useStore } from '@/lib/store-context';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckCircleIcon,
  BriefcaseIcon,
  MagnifyingGlassIcon,
  PhoneIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  PlusIcon,
  TrashIcon,
} from '@heroicons/react/24/outline';

// Network options
const networks = [
  { id: 'safaricom', name: 'Safaricom', color: 'bg-green-500' },
  { id: 'airtel', name: 'Airtel', color: 'bg-red-500' },
  { id: 'faiba', name: 'Faiba', color: 'bg-purple-500' },
];

// Bundle options per network
const bundleOptions = [
  { id: 'bundle1', name: '400 Minutes + 20GB', minutes: 400, data: '20GB' },
  { id: 'bundle2', name: '200 Minutes + 10GB', minutes: 200, data: '10GB' },
  { id: 'bundle3', name: '600 Minutes + 30GB', minutes: 600, data: '30GB' },
];

interface PhoneSlot {
  id: number;
  phoneNumber: string;
  network: string | null;
  bundle: string | null;
  isCollapsed: boolean;
}

export default function BusinessProductPage() {
  const params = useParams();
  const router = useRouter();
  const { user, isAuthenticated } = useStore();
  const slug = params.slug as string;

  const [product, setProduct] = useState<Product | null>(null);
  const [financingPlans, setFinancingPlans] = useState<FinancingPlan[]>([]);
  const [employers, setEmployers] = useState<Employer[]>([]);
  const [banks, setBanks] = useState<Bank[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [showFinancingOptions, setShowFinancingOptions] = useState(false);
  const [financingType, setFinancingType] = useState('');
  const [selectedEmployer, setSelectedEmployer] = useState<Employer | null>(null);
  const [selectedBank, setSelectedBank] = useState('');
  const [employerSearch, setEmployerSearch] = useState('');
  const [bankSearch, setBankSearch] = useState('');
  const [selectedPlan, setSelectedPlan] = useState<FinancingPlan | null>(null);
  
  const [customerDetails, setCustomerDetails] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    nationalId: '',
    companyName: '',
    agentCode: typeof window !== 'undefined' ? localStorage.getItem('affiliate_code') || '' : '',
  });

  // Telco contract phone slots
  const [phoneSlots, setPhoneSlots] = useState<PhoneSlot[]>([
    { id: 1, phoneNumber: '', network: null, bundle: null, isCollapsed: false },
  ]);

  // Application submission result state
  const [submittedApplication, setSubmittedApplication] = useState<FinancingApplication | null>(null);

  const updatePhoneSlot = (slotId: number, field: keyof PhoneSlot, value: string | null | boolean) => {
    setPhoneSlots(slots =>
      slots.map(slot => {
        if (slot.id === slotId) {
          if (field === 'network') {
            return { ...slot, network: value as string | null, bundle: null };
          }
          if (field === 'isCollapsed') {
            return { ...slot, isCollapsed: value as boolean };
          }
          return { ...slot, [field]: value as string | null };
        }
        return slot;
      })
    );
  };

  const toggleSlotCollapse = (slotId: number) => {
    setPhoneSlots(slots =>
      slots.map(slot =>
        slot.id === slotId ? { ...slot, isCollapsed: !slot.isCollapsed } : slot
      )
    );
  };

  const addPhoneSlot = () => {
    const newId = phoneSlots.length > 0 ? Math.max(...phoneSlots.map(s => s.id)) + 1 : 1;
    setPhoneSlots([...phoneSlots, { id: newId, phoneNumber: '', network: null, bundle: null, isCollapsed: false }]);
  };

  const removePhoneSlot = (slotId: number) => {
    if (phoneSlots.length > 1) {
      setPhoneSlots(slots => slots.filter(slot => slot.id !== slotId));
    }
  };

  const isSlotComplete = (slot: PhoneSlot) => {
    return slot.phoneNumber && slot.network && slot.bundle;
  };

  const getNetworkName = (networkId: string | null) => {
    return networks.find(n => n.id === networkId)?.name || '';
  };

  const getBundleName = (bundleId: string | null) => {
    return bundleOptions.find(b => b.id === bundleId)?.name || '';
  };

  const getFilledSlots = () => {
    return phoneSlots.filter(slot => slot.phoneNumber && slot.network && slot.bundle);
  };

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const response = await productsAPI.getByType('enterprise');
        const foundProduct = response.results?.find((p: Product) => p.slug === slug);
        if (foundProduct) setProduct(foundProduct);

        const plans = await financingAPI.getPlans();
        setFinancingPlans(plans);
        if (plans.length > 0) setSelectedPlan(plans[0]);

        const employersList = await employersAPI.getAll();
        setEmployers(employersList);

        const banksList = await banksAPI.getAll();
        setBanks(banksList);
      } catch (error) {
        console.error('Error:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [slug]);

  const filteredEmployers = employers.filter(emp =>
    emp.name.toLowerCase().includes(employerSearch.toLowerCase())
  );

  const calculateMonthlyPayment = (price: string, plan: FinancingPlan) => {
    const priceNum = parseFloat(price);
    const interestRate = parseFloat(plan.interest_rate) / 100;
    const totalAmount = priceNum * (1 + interestRate);
    return totalAmount / plan.months;
  };

  const formatPrice = (price: number | string) => {
    const num = typeof price === 'string' ? parseFloat(price) : price;
    return new Intl.NumberFormat('en-KE', {
      style: 'currency',
      currency: 'KES',
      minimumFractionDigits: 0,
    }).format(num);
  };

  const handleApplyForFinancing = async () => {
    if (!selectedPlan || !product) {
      alert('Please select a financing plan');
      return;
    }

    if (financingType === 'salary-checkoff' && !selectedEmployer) {
      alert('Please select your employer');
      return;
    }

    if (!isAuthenticated) {
      if (!customerDetails.firstName || !customerDetails.lastName || !customerDetails.phone || !customerDetails.nationalId) {
        alert('Please fill in all required fields');
        return;
      }
    }

    setSubmitting(true);
    try {
      const application = await financingAPI.createApplication({
        product: product.id,
        financing_plan: selectedPlan.id,
        financing_type: financingType,
        employer: selectedEmployer?.id || null,
        bank_name: selectedBank || '',
        customer_first_name: user?.first_name || customerDetails.firstName || '',
        customer_last_name: user?.last_name || customerDetails.lastName || '',
        customer_email: user?.email || customerDetails.email || '',
        customer_phone: user?.profile?.phone || customerDetails.phone || '',
        customer_national_id: customerDetails.nationalId || '',
        company_name: customerDetails.companyName || '',
        agent_code: customerDetails.agentCode || '',
        notes: `Business device - ${financingType === 'salary-checkoff' ? 'Salary Check-off' : `Bank Financing (${selectedBank})`}${getFilledSlots().length > 0 ? `\nTelco Contract - ${getFilledSlots().length} phone numbers configured\nPhone slots: ${JSON.stringify(getFilledSlots().map(slot => ({ phone: slot.phoneNumber, network: slot.network, bundle: slot.bundle })))}` : ''}`,
      }) as FinancingApplication;

      setSubmittedApplication(application);
    } catch (error) {
      console.error('Error:', error);
      alert('Failed to submit. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const canProceed = () => {
    if (!selectedPlan) return false;
    if (financingType === 'salary-checkoff' && !selectedEmployer) return false;
    if (financingType === 'bank' && !selectedBank) return false;
    return true;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-red-600"></div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center">
        <BriefcaseIcon className="w-16 h-16 text-gray-400 mb-4" />
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Product Not Found</h1>
        <Link href="/msme" className="px-6 py-3 bg-red-600 text-white rounded-xl hover:bg-red-700">
          Back to MSME
        </Link>
      </div>
    );
  }

  // ============ APPLICATION STATUS SCREEN ============
  if (submittedApplication) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="max-w-2xl mx-auto px-4 py-16">
          <div className="bg-white rounded-2xl shadow-sm p-8 text-center">
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircleIcon className="w-8 h-8 text-green-600" />
            </div>
            <h2 className="text-2xl font-bold text-gray-900 mb-2">Application Submitted!</h2>
            <p className="text-gray-600 mb-6">
              Your financing application has been received. Our team will review it and contact you shortly.
            </p>
            <div className="bg-green-50 border border-green-200 rounded-xl p-4 mb-6">
              <p className="text-sm text-green-800">
                <strong>Application ID:</strong> {submittedApplication.application_id}
              </p>
              <p className="text-sm text-green-800 mt-1">
                <strong>Product:</strong> {product.name}
              </p>
              <p className="text-sm text-green-800 mt-1">
                <strong>Status:</strong> {submittedApplication.status === 'pending' ? 'Pending Review' : submittedApplication.status}
              </p>
            </div>
            <p className="text-sm text-gray-500 mb-6">
              You can track your application status from your account dashboard.
            </p>
            <div className="flex gap-3 justify-center">
              <Link href="/account" className="px-6 py-3 bg-red-600 text-white rounded-xl hover:bg-red-700 font-medium">
                Go to My Account
              </Link>
              <Link href="/msme" className="px-6 py-3 bg-gray-100 text-gray-700 rounded-xl hover:bg-gray-200 font-medium">
                Browse More Products
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Link href="/msme" className="inline-flex items-center gap-2 text-gray-600 hover:text-red-600 mb-6">
          <ArrowLeftIcon className="w-4 h-4" />
          Back to Business Devices
        </Link>

        <div className="grid lg:grid-cols-2 gap-8">
          {/* Product Image */}
          <div className="bg-white rounded-2xl p-8 shadow-sm">
            <div className="aspect-square relative bg-gray-50 rounded-xl overflow-hidden">
              {product.image ? (
                <Image src={product.image} alt={product.name} fill className="object-contain p-8" />
              ) : (
                <div className="absolute inset-0 flex items-center justify-center">
                  <BriefcaseIcon className="w-32 h-32 text-gray-300" />
                </div>
              )}
            </div>

            {/* Business Features */}
            <div className="mt-6 p-4 bg-gray-50 rounded-xl">
              <h3 className="font-semibold text-gray-900 mb-3">Business Features</h3>
              <ul className="space-y-2 text-sm text-gray-600">
                <li>• Soft POS - Accept card payments</li>
                <li>• e-TIMS Ready - KRA compliant invoicing</li>
                <li>• Inventory management</li>
                <li>• Enterprise security</li>
              </ul>
            </div>
          </div>

          {/* Product Details */}
          <div className="space-y-6">
            <div className="bg-white rounded-2xl p-6 shadow-sm">
              {product.brand && (
                <p className="text-sm font-medium text-red-600 uppercase tracking-wider mb-1">
                  {product.brand.name}
                </p>
              )}
              <h2 className="text-2xl font-bold text-gray-900 mb-2">{product.name}</h2>
              
              <div className="flex items-baseline gap-4 mb-4">
                <span className="text-3xl font-bold text-gray-900">{formatPrice(product.current_price)}</span>
                {product.sale_price && (
                  <span className="text-lg text-gray-500 line-through">{formatPrice(product.price)}</span>
                )}
              </div>

              {product.short_description && (
                <p className="text-gray-600 text-sm">{product.short_description}</p>
              )}
            </div>

            {!showFinancingOptions ? (
              !isAuthenticated ? (
                <div className="space-y-4">
                  <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
                    <p className="text-amber-800 text-sm font-medium">
                      Please login or create an account to apply for business device financing.
                    </p>
                  </div>
                  <div className="flex gap-3">
                    <Link
                      href={`/login?redirect=/msme/business/${slug}`}
                      className="flex-1 py-4 bg-red-600 text-white font-bold rounded-xl hover:bg-red-700 transition-colors text-center"
                    >
                      Login
                    </Link>
                    <Link
                      href={`/register?redirect=/msme/business/${slug}`}
                      className="flex-1 py-4 border-2 border-red-600 text-red-600 font-bold rounded-xl hover:bg-red-50 transition-colors text-center"
                    >
                      Create Account
                    </Link>
                  </div>
                </div>
              ) : (
                <button
                  onClick={() => setShowFinancingOptions(true)}
                  className="w-full py-4 px-4 bg-red-600 text-white font-bold rounded-xl hover:bg-red-700 transition-colors flex items-center justify-center gap-2 text-sm sm:text-base"
                >
                  Apply for Financing
                  <ArrowRightIcon className="w-5 h-5 shrink-0" />
                </button>
              )
            ) : (
              <>
                {/* Financing Type */}
                <div className="bg-white rounded-2xl p-6 shadow-sm">
                  <h3 className="font-semibold text-gray-900 mb-4">Select Financing Type</h3>
                  <div className="space-y-3">
                    <button
                      onClick={() => setFinancingType('salary-checkoff')}
                      className={`w-full p-4 rounded-xl border-2 text-left ${
                        financingType === 'salary-checkoff'
                          ? 'border-red-500 bg-red-50'
                          : 'border-gray-200 hover:border-red-300'
                      }`}
                    >
                      <p className="font-semibold text-gray-900">Salary Check-off</p>
                      <p className="text-sm text-gray-500">Deductions through your employer</p>
                    </button>
                    <button
                      onClick={() => setFinancingType('bank')}
                      className={`w-full p-4 rounded-xl border-2 text-left ${
                        financingType === 'bank'
                          ? 'border-red-500 bg-red-50'
                          : 'border-gray-200 hover:border-red-300'
                      }`}
                    >
                      <p className="font-semibold text-gray-900">Bank Financing</p>
                      <p className="text-sm text-gray-500">Through our partner banks</p>
                    </button>
                  </div>
                </div>

                {/* Employer Selection */}
                {financingType === 'salary-checkoff' && (
                  <div className="bg-white rounded-2xl p-6 shadow-sm">
                    <h3 className="font-semibold text-gray-900 mb-4">Select Your Employer</h3>
                    <div className="relative mb-3">
                      <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                      <input
                        type="text"
                        placeholder="Search employer..."
                        value={employerSearch}
                        onChange={(e) => setEmployerSearch(e.target.value)}
                        className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500 text-gray-900 bg-white"
                      />
                    </div>
                    
                    <div className="max-h-40 overflow-y-auto space-y-2">
                      {filteredEmployers.slice(0, 8).map((employer) => (
                        <button
                          key={employer.id}
                          onClick={() => setSelectedEmployer(employer)}
                          className={`w-full p-3 rounded-xl border-2 text-left ${
                            selectedEmployer?.id === employer.id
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

                {/* Bank Selection */}
                {financingType === 'bank' && (
                  <div className="bg-white rounded-2xl p-6 shadow-sm">
                    <h3 className="font-semibold text-gray-900 mb-4">Select Your Bank</h3>
                    <div className="relative mb-3">
                      <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                      <input
                        type="text"
                        placeholder="Search bank..."
                        value={bankSearch}
                        onChange={(e) => setBankSearch(e.target.value)}
                        className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500 text-gray-900 bg-white"
                      />
                    </div>
                    
                    <div className="max-h-48 overflow-y-auto space-y-2">
                      {banks.length === 0 ? (
                        <p className="text-sm text-gray-400 text-center py-4">Loading banks...</p>
                      ) : banks
                        .filter(bank => bank.name.toLowerCase().includes(bankSearch.toLowerCase()))
                        .map((bank) => (
                          <button
                            key={bank.id}
                            onClick={() => setSelectedBank(bank.code)}
                            className={`w-full p-3 rounded-xl border-2 text-left transition-all ${
                              selectedBank === bank.code
                                ? 'border-red-500 bg-red-50'
                                : 'border-gray-200 hover:border-red-300'
                            }`}
                          >
                            <p className="font-medium text-gray-900">{bank.name}</p>
                          </button>
                        ))}
                    </div>
                  </div>
                )}

                {/* Financing Plans */}
                {financingType && (
                  <div className="bg-white rounded-2xl p-6 shadow-sm">
                    <h3 className="font-semibold text-gray-900 mb-4">Select Payment Plan</h3>
                    <div className="grid grid-cols-2 gap-3">
                      {financingPlans.map((plan) => {
                        const monthlyPayment = calculateMonthlyPayment(product.current_price, plan);
                        return (
                          <button
                            key={plan.id}
                            onClick={() => setSelectedPlan(plan)}
                            className={`p-4 rounded-xl border-2 transition-all text-left ${
                              selectedPlan?.id === plan.id
                                ? 'border-red-500 bg-red-50'
                                : 'border-gray-200 hover:border-red-300'
                            }`}
                          >
                            <p className="font-semibold text-gray-900 text-sm">{plan.months} Month Plan</p>
                            <p className="text-lg font-bold text-red-600 mt-1">{formatPrice(monthlyPayment)}/mo</p>
                            <p className="text-xs text-gray-500">{plan.interest_rate}% interest</p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Telco Contract Selection (Optional) */}
                {financingType && (
                  <div className="bg-white rounded-2xl p-6 shadow-sm">
                    <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                      <PhoneIcon className="w-5 h-5 text-red-600" />
                      Telco Contract
                      <span className="text-xs font-normal text-gray-400 ml-1">(Optional)</span>
                    </h3>
                    <p className="text-sm text-gray-600 mb-6">
                      Optionally add phone numbers and choose a data & minutes bundle for your business device.
                    </p>

                    <div className="space-y-3">
                      {phoneSlots.map((slot, index) => (
                        <div key={slot.id} className="border border-gray-200 rounded-xl overflow-hidden">
                          {/* Collapsible Header */}
                          <div
                            className={`flex items-center justify-between p-4 cursor-pointer transition-colors ${
                              isSlotComplete(slot) ? 'bg-red-50' : 'bg-gray-50'
                            }`}
                            onClick={() => toggleSlotCollapse(slot.id)}
                          >
                            <div className="flex items-center gap-3">
                              <span className={`w-6 h-6 rounded-full flex items-center justify-center text-sm font-medium ${
                                isSlotComplete(slot) ? 'bg-red-500 text-white' : 'bg-gray-200 text-gray-600'
                              }`}>
                                {isSlotComplete(slot) ? <CheckCircleIcon className="w-4 h-4" /> : index + 1}
                              </span>
                              <div>
                                {isSlotComplete(slot) ? (
                                  <div className="text-sm">
                                    <span className="font-medium text-gray-900">{slot.phoneNumber}</span>
                                    <span className="text-gray-500"> • {getNetworkName(slot.network)} • {getBundleName(slot.bundle)}</span>
                                  </div>
                                ) : (
                                  <span className="text-gray-500 text-sm">Phone {index + 1}</span>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              {phoneSlots.length > 1 && (
                                <button
                                  onClick={(e) => { e.stopPropagation(); removePhoneSlot(slot.id); }}
                                  className="p-1 text-gray-400 hover:text-red-500"
                                >
                                  <TrashIcon className="w-4 h-4" />
                                </button>
                              )}
                              {slot.isCollapsed ? (
                                <ChevronDownIcon className="w-5 h-5 text-gray-400" />
                              ) : (
                                <ChevronUpIcon className="w-5 h-5 text-gray-400" />
                              )}
                            </div>
                          </div>

                          {/* Expanded Content */}
                          {!slot.isCollapsed && (
                            <div className="p-4 bg-white space-y-4">
                              {/* Phone Number Input */}
                              <div>
                                <label className="text-sm font-medium text-gray-700 mb-1 block">Phone Number</label>
                                <input
                                  type="tel"
                                  placeholder="e.g. 0712 345 678"
                                  value={slot.phoneNumber}
                                  onChange={(e) => updatePhoneSlot(slot.id, 'phoneNumber', e.target.value)}
                                  className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent text-gray-900 bg-white"
                                />
                              </div>

                              {/* Network Selection */}
                              <div>
                                <label className="text-sm font-medium text-gray-700 mb-2 block">Select Network</label>
                                <div className="grid grid-cols-3 gap-2">
                                  {networks.map((network) => (
                                    <button
                                      key={network.id}
                                      onClick={() => updatePhoneSlot(slot.id, 'network', network.id)}
                                      className={`p-2 rounded-lg border-2 text-center text-sm font-medium transition-all ${
                                        slot.network === network.id
                                          ? 'border-red-500 bg-red-50 text-red-700'
                                          : 'border-gray-200 text-gray-600 hover:border-red-300'
                                      }`}
                                    >
                                      {network.name}
                                    </button>
                                  ))}
                                </div>
                              </div>

                              {/* Bundle Selection */}
                              {slot.network && (
                                <div>
                                  <label className="text-sm font-medium text-gray-700 mb-2 block">Select Bundle</label>
                                  <div className="space-y-2">
                                    {bundleOptions.map((bundleOpt) => (
                                      <button
                                        key={bundleOpt.id}
                                        onClick={() => updatePhoneSlot(slot.id, 'bundle', bundleOpt.id)}
                                        className={`w-full p-3 rounded-lg border-2 text-left transition-all ${
                                          slot.bundle === bundleOpt.id
                                            ? 'border-red-500 bg-red-50'
                                            : 'border-gray-200 hover:border-red-300'
                                        }`}
                                      >
                                        <p className="font-medium text-gray-900">{bundleOpt.name}</p>
                                        <p className="text-xs text-gray-500">{bundleOpt.minutes} minutes • {bundleOpt.data} data</p>
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>

                    <button
                      onClick={addPhoneSlot}
                      className="mt-4 w-full py-3 border-2 border-dashed border-gray-300 rounded-xl text-gray-600 font-medium hover:border-red-500 hover:text-red-600 transition-all flex items-center justify-center gap-2"
                    >
                      <PlusIcon className="w-5 h-5" />
                      Add Another Phone Number
                    </button>

                    {getFilledSlots().length > 0 && (
                      <div className="mt-4 pt-4 border-t border-gray-200">
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-gray-600">Numbers configured:</span>
                          <span className="font-semibold text-red-700">{getFilledSlots().length} of {phoneSlots.length}</span>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Agent Code - visible for all users */}
                {financingType && (
                  <div className="bg-white rounded-2xl p-6 shadow-sm">
                    <h3 className="font-semibold text-gray-900 mb-4">Agent Referral</h3>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Agent Code (Optional)</label>
                      <input
                        type="text"
                        value={customerDetails.agentCode}
                        onChange={(e) => setCustomerDetails({...customerDetails, agentCode: e.target.value.toUpperCase()})}
                        placeholder="Enter agent code if referred (e.g., TEP-ABC123)"
                        className="w-full px-3 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500 text-gray-900 bg-white placeholder-gray-400"
                      />
                      <p className="text-xs text-gray-500 mt-1">
                        If a TEP agent referred you, enter their code here
                      </p>
                    </div>
                  </div>
                )}

                {/* Submit */}
                {financingType && (
                  <button
                    onClick={handleApplyForFinancing}
                    disabled={submitting || !canProceed()}
                    className="w-full py-4 bg-red-600 text-white font-bold rounded-xl hover:bg-red-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
                  >
                    {submitting ? 'Submitting...' : (
                      <>
                        <CheckCircleIcon className="w-5 h-5" />
                        Submit Application
                      </>
                    )}
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
