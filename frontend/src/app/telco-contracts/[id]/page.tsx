'use client';

import { useState, useEffect, use } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { enterpriseAPI, financingAPI, employersAPI, EnterpriseBundle, FinancingPlan, Employer } from '@/lib/api';
import { useStore } from '@/lib/store-context';
import { useRouter } from 'next/navigation';
import { 
  WifiIcon, 
  PhoneIcon, 
  ShieldCheckIcon,
  BuildingOffice2Icon,
  CheckCircleIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  PlusIcon,
  TrashIcon,
  MagnifyingGlassIcon,
} from '@heroicons/react/24/outline';

interface Props {
  params: Promise<{ id: string }>;
}

// Network options
const networks = [
  { id: 'safaricom', name: 'Safaricom', color: 'bg-green-500' },
  { id: 'airtel', name: 'Airtel', color: 'bg-red-500' },
  { id: 'faiba', name: 'Faiba', color: 'bg-purple-500' },
];

// Bundle options per network (demo data)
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

export default function TelcoBundlePage({ params }: Props) {
  const { id } = use(params);
  const router = useRouter();
  const { user, isAuthenticated } = useStore();
  
  const [bundle, setBundle] = useState<EnterpriseBundle | null>(null);
  const [financingPlans, setFinancingPlans] = useState<FinancingPlan[]>([]);
  const [employers, setEmployers] = useState<Employer[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [phoneSlots, setPhoneSlots] = useState<PhoneSlot[]>([
    { id: 1, phoneNumber: '', network: null, bundle: null, isCollapsed: true },
    { id: 2, phoneNumber: '', network: null, bundle: null, isCollapsed: true },
    { id: 3, phoneNumber: '', network: null, bundle: null, isCollapsed: true },
    { id: 4, phoneNumber: '', network: null, bundle: null, isCollapsed: true },
    { id: 5, phoneNumber: '', network: null, bundle: null, isCollapsed: true },
  ]);
  
  // Financing state
  const [showFinancingOptions, setShowFinancingOptions] = useState(false);
  const [financingType, setFinancingType] = useState('');
  const [selectedEmployer, setSelectedEmployer] = useState<Employer | null>(null);
  const [selectedBank, setSelectedBank] = useState('');
  const [employerSearch, setEmployerSearch] = useState('');
  const [selectedPlan, setSelectedPlan] = useState<FinancingPlan | null>(null);
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [formSuccess, setFormSuccess] = useState(false);
  
  const [customerDetails, setCustomerDetails] = useState(() => {
    // Check localStorage for saved agent code from affiliate link
    const savedAgentCode = typeof window !== 'undefined' ? localStorage.getItem('affiliate_code') || '' : '';
    return {
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      nationalId: '',
      companyName: '',
      agentCode: savedAgentCode,
    };
  });

  useEffect(() => {
    const fetchData = async () => {
      try {
        const response = await enterpriseAPI.getBundles();
        const foundBundle = response.results.find((b: EnterpriseBundle) => b.id === parseInt(id));
        if (foundBundle) {
          setBundle(foundBundle);
        }
        
        const plans = await financingAPI.getPlans();
        setFinancingPlans(plans);
        if (plans.length > 0) setSelectedPlan(plans[0]);
        
        const employersList = await employersAPI.getAll();
        setEmployers(employersList);
      } catch (error) {
        console.error('Error fetching data:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [id]);

  const filteredEmployers = employers.filter(emp =>
    emp.name.toLowerCase().includes(employerSearch.toLowerCase())
  );

  const formatPrice = (price: string) => {
    return new Intl.NumberFormat('en-KE', {
      style: 'currency',
      currency: 'KES',
      minimumFractionDigits: 0,
    }).format(parseFloat(price));
  };

  const calculateMonthlyPayment = (price: string, plan: FinancingPlan) => {
    const priceNum = parseFloat(price);
    const interestRate = parseFloat(plan.interest_rate) / 100;
    const totalAmount = priceNum * (1 + interestRate);
    return totalAmount / plan.months;
  };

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
    if (phoneSlots.length > 5) {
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

  const canProceed = () => {
    if (getFilledSlots().length === 0) return false;
    if (!financingType) return false;
    if (financingType === 'salary-checkoff' && !selectedEmployer) return false;
    if (financingType === 'bank' && !selectedBank) return false;
    return true;
  };

  const handleApplyForFinancing = async () => {
    if (!canProceed() || !bundle) {
      alert('Please complete all required fields');
      return;
    }

    setFormSubmitting(true);
    try {
      // Submit financing application with telco category
      await financingAPI.createApplication({
        product_id: bundle.product.id,
        financing_plan: selectedPlan?.id || null,
        financing_type: financingType,
        financing_category: 'telco',  // Mark as telco contract
        employer: selectedEmployer?.id || null,
        bank_name: selectedBank || '',
        customer_first_name: user?.first_name || '',
        customer_last_name: user?.last_name || '',
        customer_email: user?.email || '',
        customer_phone: user?.profile?.phone || '',
        customer_national_id: '',
        company_name: customerDetails.companyName,
        agent_code: customerDetails.agentCode || '',
        notes: `Telco Contract - ${bundle.name} - ${getFilledSlots().length} phone numbers configured\nPhone slots: ${JSON.stringify(getFilledSlots().map(slot => ({
          phone: slot.phoneNumber,
          network: slot.network,
          bundle: slot.bundle
        })))}`,
      });

      setFormSuccess(true);
      setTimeout(() => {
        router.push('/account');
      }, 2000);
    } catch (error) {
      console.error('Submission error:', error);
      alert('Failed to submit. Please try again.');
    } finally {
      setFormSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-gray-50 min-h-screen py-8">
        <div className="max-w-7xl mx-auto px-4">
          <div className="grid lg:grid-cols-2 gap-12">
            <div className="aspect-square bg-gray-200 rounded-3xl animate-pulse" />
            <div className="space-y-4">
              <div className="h-8 bg-gray-200 rounded w-3/4" />
              <div className="h-6 bg-gray-200 rounded w-1/2" />
              <div className="h-10 bg-gray-200 rounded w-1/3" />
              <div className="h-32 bg-gray-200 rounded" />
              <div className="h-14 bg-gray-200 rounded" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!bundle) {
    return (
      <div className="bg-gray-50 min-h-screen flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-500 text-xl mb-4">Bundle not found</p>
          <Link href="/telco-contracts" className="text-emerald-600 hover:text-emerald-700 font-medium">
            Back to Telco Contracts
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-gray-50 min-h-screen">
      {/* Back Button */}
      <div className="max-w-7xl mx-auto px-4 py-4">
        <Link 
          href="/telco-contracts" 
          className="inline-flex items-center gap-2 text-gray-600 hover:text-emerald-600 transition-colors"
        >
          <ArrowLeftIcon className="w-5 h-5" />
          <span>Back to Telco Contracts</span>
        </Link>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
        <div className="grid lg:grid-cols-2 gap-12">
          {/* Product Image */}
          <div className="bg-white rounded-3xl p-8 shadow-sm">
            <div className="aspect-square bg-gradient-to-br from-emerald-50 to-teal-50 rounded-2xl flex items-center justify-center p-8">
              {bundle.product.image ? (
                <Image
                  src={bundle.product.image}
                  alt={bundle.product.name}
                  width={500}
                  height={500}
                  className="w-full h-full object-contain"
                />
              ) : (
                <BuildingOffice2Icon className="w-48 h-48 text-emerald-200" />
              )}
            </div>
          </div>

          {/* Bundle Details */}
          <div className="space-y-6">
            <div>
              <h1 className="text-4xl font-bold text-gray-900 mb-2">{bundle.name}</h1>
              <p className="text-xl text-gray-600">{bundle.product.name}</p>
              <p className="text-2xl font-bold text-emerald-600 mt-2">{formatPrice(bundle.price_per_device)}/device</p>
            </div>

            {/* Phone Number Slots Section */}
            <div className="bg-white rounded-2xl p-6 shadow-sm">
              <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                <PhoneIcon className="w-5 h-5 text-emerald-600" />
                Enter Phone Numbers for Data & Minutes
              </h3>
              <p className="text-sm text-gray-600 mb-6">
                Add phone numbers where you want us to load your data and minutes bundles.
              </p>

              <div className="space-y-3">
                {phoneSlots.map((slot, index) => (
                  <div key={slot.id} className="border border-gray-200 rounded-xl overflow-hidden">
                    {/* Collapsible Header */}
                    <div 
                      className={`flex items-center justify-between p-4 cursor-pointer transition-colors ${
                        isSlotComplete(slot) ? 'bg-emerald-50' : 'bg-gray-50'
                      }`}
                      onClick={() => toggleSlotCollapse(slot.id)}
                    >
                      <div className="flex items-center gap-3">
                        <span className={`w-6 h-6 rounded-full flex items-center justify-center text-sm font-medium ${
                          isSlotComplete(slot) ? 'bg-emerald-500 text-white' : 'bg-gray-200 text-gray-600'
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
                        {phoneSlots.length > 5 && (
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
                            className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent text-gray-900 bg-white"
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
                                    ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                                    : 'border-gray-200 text-gray-600 hover:border-emerald-300'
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
                                      ? 'border-emerald-500 bg-emerald-50'
                                      : 'border-gray-200 hover:border-emerald-300'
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
                className="mt-4 w-full py-3 border-2 border-dashed border-gray-300 rounded-xl text-gray-600 font-medium hover:border-emerald-500 hover:text-emerald-600 transition-all flex items-center justify-center gap-2"
              >
                <PlusIcon className="w-5 h-5" />
                Add Another Phone Number
              </button>

              {/* Summary */}
              <div className="mt-6 pt-4 border-t border-gray-200">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-600">Numbers configured:</span>
                  <span className="font-semibold text-emerald-700">{getFilledSlots().length} of {phoneSlots.length}</span>
                </div>
              </div>
            </div>

            {/* Apply for Financing Button or Financing Options */}
            {!showFinancingOptions ? (
              !isAuthenticated ? (
                <div className="space-y-4">
                  <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
                    <p className="text-amber-800 text-sm font-medium">
                      Please login or create an account to apply for telco contract financing.
                    </p>
                  </div>
                  <div className="flex gap-3">
                    <Link
                      href={`/login?redirect=/telco-contracts/${id}`}
                      className="flex-1 py-4 bg-emerald-600 text-white font-bold rounded-xl hover:bg-emerald-700 transition-colors text-center"
                    >
                      Login
                    </Link>
                    <Link
                      href={`/register?redirect=/telco-contracts/${id}`}
                      className="flex-1 py-4 border-2 border-emerald-600 text-emerald-600 font-bold rounded-xl hover:bg-emerald-50 transition-colors text-center"
                    >
                      Create Account
                    </Link>
                  </div>
                </div>
              ) : (
                <button
                  onClick={() => setShowFinancingOptions(true)}
                  disabled={getFilledSlots().length === 0}
                  className="w-full py-4 bg-emerald-600 text-white font-bold rounded-xl hover:bg-emerald-700 transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Apply for Financing
                  <ArrowRightIcon className="w-5 h-5" />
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
                          ? 'border-emerald-500 bg-emerald-50'
                          : 'border-gray-200 hover:border-emerald-300'
                      }`}
                    >
                      <p className="font-semibold text-gray-900">Salary Check-off</p>
                      <p className="text-sm text-gray-500">Deductions through your employer</p>
                    </button>
                    <button
                      onClick={() => setFinancingType('bank')}
                      className={`w-full p-4 rounded-xl border-2 text-left ${
                        financingType === 'bank'
                          ? 'border-emerald-500 bg-emerald-50'
                          : 'border-gray-200 hover:border-emerald-300'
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
                        className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-emerald-500 text-gray-900 bg-white"
                      />
                    </div>
                    
                    <div className="max-h-40 overflow-y-auto space-y-2">
                      {filteredEmployers.slice(0, 8).map((employer) => (
                        <button
                          key={employer.id}
                          onClick={() => setSelectedEmployer(employer)}
                          className={`w-full p-3 rounded-xl border-2 text-left ${
                            selectedEmployer?.id === employer.id
                              ? 'border-emerald-500 bg-emerald-50'
                              : 'border-gray-200 hover:border-emerald-300'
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
                    <div className="grid grid-cols-2 gap-3">
                      {[
                        { id: 'kcb', name: 'KCB Bank' },
                        { id: 'equity', name: 'Equity Bank' },
                        { id: 'cooperative', name: 'Co-operative Bank' },
                        { id: 'absa', name: 'ABSA Bank' },
                        { id: 'stanbic', name: 'Stanbic Bank' },
                        { id: 'ncba', name: 'NCBA Bank' },
                        { id: 'dtb', name: 'DTB Bank' },
                        { id: 'family', name: 'Family Bank' },
                      ].map((bank) => (
                        <button
                          key={bank.id}
                          onClick={() => setSelectedBank(bank.id)}
                          className={`p-3 rounded-xl border-2 text-left transition-all ${
                            selectedBank === bank.id
                              ? 'border-emerald-500 bg-emerald-50'
                              : 'border-gray-200 hover:border-emerald-300'
                          }`}
                        >
                          <p className="font-medium text-gray-900 text-sm">{bank.name}</p>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Agent Code - visible for logged in users */}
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
                        className="w-full px-3 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-emerald-500 text-gray-900 bg-white placeholder-gray-400"
                      />
                      <p className="text-xs text-gray-500 mt-1">
                        If a TEP agent referred you, enter their code here
                      </p>
                    </div>
                  </div>
                )}

                {/* Submit Button */}
                {formSuccess ? (
                  <div className="bg-emerald-100 text-emerald-800 py-4 rounded-xl text-center font-semibold">
                    <CheckCircleIcon className="w-6 h-6 inline-block mr-2" />
                    Application submitted successfully! Redirecting...
                  </div>
                ) : (
                  <button
                    onClick={handleApplyForFinancing}
                    disabled={formSubmitting || !canProceed()}
                    className="w-full bg-emerald-600 text-white py-4 rounded-xl font-semibold text-lg hover:bg-emerald-700 transition-all shadow-lg hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {formSubmitting ? 'Submitting...' : 'Submit Application'}
                  </button>
                )}
              </>
            )}

            <div className="flex items-center gap-2 text-sm text-gray-500">
              <ShieldCheckIcon className="w-5 h-5" />
              <span>Minimum order: {bundle.minimum_quantity} devices • Choose your preferred network</span>
            </div>
          </div>
        </div>

        {/* Additional Info */}
        <div className="mt-16 grid md:grid-cols-3 gap-8">
          <div className="bg-white rounded-2xl p-6 shadow-sm">
            <h3 className="font-semibold text-gray-900 mb-2">Multiple Networks</h3>
            <p className="text-gray-600 text-sm">
              Choose between Safaricom, Airtel, or Faiba for each phone number. Mix and match as needed.
            </p>
          </div>
          <div className="bg-white rounded-2xl p-6 shadow-sm">
            <h3 className="font-semibold text-gray-900 mb-2">Flexible Bundles</h3>
            <p className="text-gray-600 text-sm">
              Select from various data and minutes bundles to match your usage patterns.
            </p>
          </div>
          <div className="bg-white rounded-2xl p-6 shadow-sm">
            <h3 className="font-semibold text-gray-900 mb-2">Dedicated Support</h3>
            <p className="text-gray-600 text-sm">
              24/7 technical support with dedicated account manager for all customers.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
