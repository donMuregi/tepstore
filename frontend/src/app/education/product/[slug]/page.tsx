'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter, useParams, useSearchParams } from 'next/navigation';
import { educationAPI, financingAPI, employersAPI, EducationBoard, EducationTablet, FinancingPlan, Employer } from '@/lib/api';
import { useStore } from '@/lib/store-context';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckCircleIcon,
  DeviceTabletIcon,
  TvIcon,
  MagnifyingGlassIcon,
  BanknotesIcon,
  BuildingOfficeIcon,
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

// Bank options
const banks = [
  { id: 'kcb', name: 'KCB Bank' },
  { id: 'equity', name: 'Equity Bank' },
  { id: 'cooperative', name: 'Co-operative Bank' },
  { id: 'absa', name: 'ABSA Bank' },
  { id: 'stanbic', name: 'Stanbic Bank' },
  { id: 'ncba', name: 'NCBA Bank' },
  { id: 'dtb', name: 'DTB Bank' },
  { id: 'family', name: 'Family Bank' },
];

export default function EducationProductPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user, isAuthenticated } = useStore();
  
  const slug = params.slug as string;
  const productType = searchParams.get('type') || 'tablet';

  const [product, setProduct] = useState<EducationTablet | EducationBoard | null>(null);
  const [financingPlans, setFinancingPlans] = useState<FinancingPlan[]>([]);
  const [employers, setEmployers] = useState<Employer[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Financing flow state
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
    schoolName: '',
    agentCode: typeof window !== 'undefined' ? localStorage.getItem('affiliate_code') || '' : '',
  });

  // Telco contract phone slots
  const [phoneSlots, setPhoneSlots] = useState<PhoneSlot[]>([
    { id: 1, phoneNumber: '', network: null, bundle: null, isCollapsed: false },
  ]);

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
        // Fetch the right product type
        if (productType === 'tablet') {
          const response = await educationAPI.getTablets();
          const found = response.results?.find((t: EducationTablet) => t.slug === slug);
          if (found) setProduct(found);
        } else {
          const response = await educationAPI.getBoards();
          const found = response.results?.find((b: EducationBoard) => b.slug === slug);
          if (found) setProduct(found);
        }

        // Fetch financing plans
        const plans = await financingAPI.getPlans();
        setFinancingPlans(plans);
        if (plans.length > 0) setSelectedPlan(plans[0]);

        // Fetch employers
        const employersList = await employersAPI.getAll();
        setEmployers(employersList);
      } catch (error) {
        console.error('Error:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [slug, productType]);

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

    if (financingType === 'bank' && !selectedBank) {
      alert('Please select your bank');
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
      await financingAPI.createApplication({
        education_product_type: productType,
        education_product_id: product.id,
        financing_plan: selectedPlan.id,
        financing_type: financingType,
        employer: selectedEmployer?.id || null,
        bank_name: selectedBank || '',
        customer_first_name: user?.first_name || '',
        customer_last_name: user?.last_name || '',
        customer_email: user?.email || '',
        customer_phone: user?.profile?.phone || '',
        customer_national_id: '',
        school_name: customerDetails.schoolName || '',
        agent_code: customerDetails.agentCode || '',
        notes: `Education ${productType} - ${financingType === 'salary-checkoff' ? 'Salary Check-off' : `Bank Financing (${selectedBank})`}${getFilledSlots().length > 0 ? `\nTelco Contract - ${getFilledSlots().length} phone numbers configured\nPhone slots: ${JSON.stringify(getFilledSlots().map(slot => ({ phone: slot.phoneNumber, network: slot.network, bundle: slot.bundle })))}` : ''}`,
      });

      alert('Application submitted successfully! We will contact you shortly.');
      router.push('/account');
    } catch (error) {
      console.error('Error:', error);
      alert('Failed to submit application. Please try again.');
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
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-orange-600"></div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center">
        <DeviceTabletIcon className="w-16 h-16 text-gray-400 mb-4" />
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Product Not Found</h1>
        <Link href="/education" className="px-6 py-3 bg-orange-600 text-white rounded-xl hover:bg-orange-700">
          Back to Education
        </Link>
      </div>
    );
  }

  const isTablet = productType === 'tablet';
  const tabletProduct = isTablet ? (product as EducationTablet) : null;
  const boardProduct = !isTablet ? (product as EducationBoard) : null;

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Link href="/education" className="inline-flex items-center gap-2 text-gray-600 hover:text-orange-600 mb-6">
          <ArrowLeftIcon className="w-4 h-4" />
          Back to Education Products
        </Link>

        <div className="grid lg:grid-cols-2 gap-8">
          {/* Product Image & Specs */}
          <div className="space-y-6">
            <div className="bg-white rounded-2xl p-8 shadow-sm">
              <div className={`${isTablet ? 'aspect-square' : 'aspect-video'} relative bg-gradient-to-br from-orange-50 to-red-50 rounded-xl overflow-hidden`}>
                {product.image ? (
                  <Image src={product.image} alt={product.name} fill className="object-contain p-8" />
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center">
                    {isTablet ? (
                      <DeviceTabletIcon className="w-32 h-32 text-orange-200" />
                    ) : (
                      <TvIcon className="w-32 h-32 text-orange-200" />
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Specifications */}
            {product.specifications && (
              <div className="bg-white rounded-2xl p-6 shadow-sm">
                <h3 className="font-semibold text-gray-900 mb-4">Specifications</h3>
                <div 
                  className="prose prose-sm max-w-none text-gray-600"
                  dangerouslySetInnerHTML={{ __html: product.specifications }}
                />
              </div>
            )}

            {/* Additional Info */}
            {isTablet && tabletProduct && (
              <div className="bg-white rounded-2xl p-6 shadow-sm">
                <h3 className="font-semibold text-gray-900 mb-4">Features</h3>
                <ul className="space-y-2 text-sm text-gray-600">
                  <li>• Pre-loaded educational content</li>
                  <li>• Parental controls included</li>
                  <li>• Durable design for students</li>
                  <li>• 1 year warranty</li>
                </ul>
              </div>
            )}

            {!isTablet && boardProduct && (
              <div className="bg-white rounded-2xl p-6 shadow-sm">
                <h3 className="font-semibold text-gray-900 mb-4">Includes</h3>
                <ul className="space-y-2 text-sm text-gray-600">
                  <li>• Interactive touchscreen display</li>
                  <li>• Built-in speakers</li>
                  <li>• Educational software suite</li>
                  {boardProduct.installation_included && <li className="text-green-600">• Professional installation</li>}
                  <li>• 2 year warranty</li>
                </ul>
              </div>
            )}
          </div>

          {/* Product Details & Financing */}
          <div className="space-y-6">
            <div className="bg-white rounded-2xl p-6 shadow-sm">
              {isTablet && tabletProduct && (
                <p className="text-sm font-medium text-orange-600 uppercase tracking-wider mb-1">
                  {tabletProduct.brand}
                </p>
              )}
              <h2 className="text-2xl font-bold text-gray-900 mb-2">{product.name}</h2>
              
              <div className="flex items-baseline gap-4 mb-4">
                <span className="text-3xl font-bold text-gray-900">{formatPrice(product.price)}</span>
              </div>

              {isTablet && tabletProduct && (
                <p className="text-gray-600 text-sm mb-4">Screen Size: {tabletProduct.size}</p>
              )}

              {product.description && (
                <p className="text-gray-600 text-sm">{product.description}</p>
              )}
            </div>

            {!showFinancingOptions ? (
              !isAuthenticated ? (
                <div className="space-y-4">
                  <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
                    <p className="text-amber-800 text-sm font-medium">
                      Please login or create an account to apply for education product financing.
                    </p>
                  </div>
                  <div className="flex gap-3">
                    <Link
                      href={`/login?redirect=/education/product/${slug}?type=${productType}`}
                      className="flex-1 py-4 bg-orange-600 text-white font-bold rounded-xl hover:bg-orange-700 transition-colors text-center"
                    >
                      Login
                    </Link>
                    <Link
                      href={`/register?redirect=/education/product/${slug}?type=${productType}`}
                      className="flex-1 py-4 border-2 border-orange-600 text-orange-600 font-bold rounded-xl hover:bg-orange-50 transition-colors text-center"
                    >
                      Create Account
                    </Link>
                  </div>
                </div>
              ) : (
                <button
                  onClick={() => setShowFinancingOptions(true)}
                  className="w-full py-4 px-4 bg-orange-600 text-white font-bold rounded-xl hover:bg-orange-700 transition-colors flex items-center justify-center gap-2 text-sm sm:text-base"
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
                      onClick={() => { setFinancingType('salary-checkoff'); setSelectedBank(''); }}
                      className={`w-full p-4 rounded-xl border-2 text-left transition-all ${
                        financingType === 'salary-checkoff'
                          ? 'border-orange-500 bg-orange-50'
                          : 'border-gray-200 hover:border-orange-300'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <BuildingOfficeIcon className="w-6 h-6 text-orange-600" />
                        <div>
                          <p className="font-semibold text-gray-900">Salary Check-off</p>
                          <p className="text-sm text-gray-500">Deductions through your employer</p>
                        </div>
                      </div>
                    </button>
                    <button
                      onClick={() => { setFinancingType('bank'); setSelectedEmployer(null); }}
                      className={`w-full p-4 rounded-xl border-2 text-left transition-all ${
                        financingType === 'bank'
                          ? 'border-orange-500 bg-orange-50'
                          : 'border-gray-200 hover:border-orange-300'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <BanknotesIcon className="w-6 h-6 text-orange-600" />
                        <div>
                          <p className="font-semibold text-gray-900">Bank Financing</p>
                          <p className="text-sm text-gray-500">Through our partner banks</p>
                        </div>
                      </div>
                    </button>
                  </div>
                </div>

                {/* Employer Selection (Salary Check-off) */}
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
                        className="w-full pl-10 pr-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-orange-500 focus:border-transparent text-gray-900 bg-white"
                      />
                    </div>
                    
                    <div className="max-h-48 overflow-y-auto space-y-2">
                      {filteredEmployers.slice(0, 8).map((employer) => (
                        <button
                          key={employer.id}
                          onClick={() => setSelectedEmployer(employer)}
                          className={`w-full p-3 rounded-xl border-2 text-left transition-all ${
                            selectedEmployer?.id === employer.id
                              ? 'border-orange-500 bg-orange-50'
                              : 'border-gray-200 hover:border-orange-300'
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
                        className="w-full pl-10 pr-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-orange-500 focus:border-transparent text-gray-900 bg-white"
                      />
                    </div>
                    
                    <div className="max-h-48 overflow-y-auto space-y-2">
                      {banks.filter(bank => bank.name.toLowerCase().includes(bankSearch.toLowerCase())).map((bank) => (
                        <button
                          key={bank.id}
                          onClick={() => setSelectedBank(bank.id)}
                          className={`w-full p-3 rounded-xl border-2 text-left transition-all ${
                            selectedBank === bank.id
                              ? 'border-orange-500 bg-orange-50'
                              : 'border-gray-200 hover:border-orange-300'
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
                        const monthlyPayment = calculateMonthlyPayment(product.price, plan);
                        return (
                          <button
                            key={plan.id}
                            onClick={() => setSelectedPlan(plan)}
                            className={`p-4 rounded-xl border-2 transition-all text-left ${
                              selectedPlan?.id === plan.id
                                ? 'border-orange-500 bg-orange-50'
                                : 'border-gray-200 hover:border-orange-300'
                            }`}
                          >
                            <p className="font-semibold text-gray-900 text-sm">{plan.months} Month Plan</p>
                            <p className="text-lg font-bold text-orange-600 mt-1">{formatPrice(monthlyPayment)}/mo</p>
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
                      <PhoneIcon className="w-5 h-5 text-orange-600" />
                      Telco Contract
                      <span className="text-xs font-normal text-gray-400 ml-1">(Optional)</span>
                    </h3>
                    <p className="text-sm text-gray-600 mb-6">
                      Optionally add phone numbers and choose a data & minutes bundle for your education device.
                    </p>

                    <div className="space-y-3">
                      {phoneSlots.map((slot, index) => (
                        <div key={slot.id} className="border border-gray-200 rounded-xl overflow-hidden">
                          {/* Collapsible Header */}
                          <div
                            className={`flex items-center justify-between p-4 cursor-pointer transition-colors ${
                              isSlotComplete(slot) ? 'bg-orange-50' : 'bg-gray-50'
                            }`}
                            onClick={() => toggleSlotCollapse(slot.id)}
                          >
                            <div className="flex items-center gap-3">
                              <span className={`w-6 h-6 rounded-full flex items-center justify-center text-sm font-medium ${
                                isSlotComplete(slot) ? 'bg-orange-500 text-white' : 'bg-gray-200 text-gray-600'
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
                                  className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent text-gray-900 bg-white"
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
                                          ? 'border-orange-500 bg-orange-50 text-orange-700'
                                          : 'border-gray-200 text-gray-600 hover:border-orange-300'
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
                                            ? 'border-orange-500 bg-orange-50'
                                            : 'border-gray-200 hover:border-orange-300'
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
                      className="mt-4 w-full py-3 border-2 border-dashed border-gray-300 rounded-xl text-gray-600 font-medium hover:border-orange-500 hover:text-orange-600 transition-all flex items-center justify-center gap-2"
                    >
                      <PlusIcon className="w-5 h-5" />
                      Add Another Phone Number
                    </button>

                    {getFilledSlots().length > 0 && (
                      <div className="mt-4 pt-4 border-t border-gray-200">
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-gray-600">Numbers configured:</span>
                          <span className="font-semibold text-orange-700">{getFilledSlots().length} of {phoneSlots.length}</span>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Agent Referral Code */}
                {financingType && (
                  <div className="bg-white rounded-2xl p-6 shadow-sm">
                    <h3 className="font-semibold text-gray-900 mb-2">Agent Referral Code</h3>
                    <p className="text-sm text-gray-600 mb-4">
                      Were you referred by a TEP Agent? Enter their code here.
                    </p>
                    <input
                      type="text"
                      value={customerDetails.agentCode}
                      onChange={(e) => setCustomerDetails({ ...customerDetails, agentCode: e.target.value.toUpperCase() })}
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-orange-500 focus:border-transparent bg-white text-gray-900 font-mono"
                      placeholder="e.g. TEP-AG-123456"
                    />
                    {customerDetails.agentCode && (
                      <p className="text-sm text-green-600 mt-2">
                        ✓ Agent code will be applied to your application
                      </p>
                    )}
                  </div>
                )}

                {/* Submit Button */}
                {financingType && (
                  <button
                    onClick={handleApplyForFinancing}
                    disabled={submitting || !canProceed()}
                    className="w-full py-4 bg-orange-600 text-white font-bold rounded-xl hover:bg-orange-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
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
