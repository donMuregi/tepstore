'use client';

import { useState, useEffect, use } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { productsAPI, financingAPI, Product, ProductVariant, FinancingPlan } from '@/lib/api';
import { CheckIcon, ShieldCheckIcon, CreditCardIcon, ArrowLeftIcon } from '@heroicons/react/24/outline';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api';

interface Employer {
  id: number;
  name: string;
  code: string;
}

interface Bank {
  id: number;
  name: string;
  code: string;
  logo?: string;
  branch?: string;
}

interface TepUser {
  tep_id: string;
  full_name: string;
  affiliate_code: string;
  passport_photo: string | null;
  is_kiosk_mode: boolean;
}

interface Props {
  params: Promise<{ slug: string }>;
}

export default function KioskProductPage({ params }: Props) {
  const { slug } = use(params);
  const router = useRouter();
  const [user, setUser] = useState<TepUser | null>(null);
  const [product, setProduct] = useState<Product | null>(null);
  const [plans, setPlans] = useState<FinancingPlan[]>([]);
  const [employers, setEmployers] = useState<Employer[]>([]);
  const [banks, setBanks] = useState<Bank[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | null>(null);
  const [selectedPlan, setSelectedPlan] = useState<FinancingPlan | null>(null);
  const [showApplicationModal, setShowApplicationModal] = useState(false);
  const [financingType, setFinancingType] = useState<'salary-checkoff' | 'bank'>('salary-checkoff');
  const [applicationStep, setApplicationStep] = useState(1);
  const [applicationData, setApplicationData] = useState({
    full_name: '',
    id_number: '',
    kra_pin: '',
    mobile_number: '',
    employer_id: '',
    bank_id: '',
    phone: '',
    email: '',
    town: '',
    address: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [applicationResult, setApplicationResult] = useState<{
    approved: boolean;
    monthly_payment?: string;
    message?: string;
  } | null>(null);

  useEffect(() => {
    // Check kiosk mode
    const token = localStorage.getItem('tepToken');
    const userData = localStorage.getItem('tepUser');
    
    if (!token || !userData) {
      router.push('/tep');
      return;
    }

    const parsed = JSON.parse(userData);
    
    if (!parsed.is_kiosk_mode) {
      router.push('/tep/dashboard');
      return;
    }

    setUser(parsed);
  }, [router]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [productData, plansData, employersRes, banksRes] = await Promise.all([
          productsAPI.getBySlug(slug),
          financingAPI.getPlans(),
          fetch(`${API_URL}/employers/`).then(r => r.json()),
          fetch(`${API_URL}/banks/`).then(r => r.json()),
        ]);
        setProduct(productData);
        const plansArray = Array.isArray(plansData) ? plansData : (plansData as { results?: FinancingPlan[] }).results || [];
        setPlans(plansArray);
        setEmployers(employersRes);
        setBanks(banksRes);
        if (productData.variants.length > 0) {
          setSelectedVariant(productData.variants[0]);
        }
        if (plansArray.length > 0) {
          setSelectedPlan(plansArray[0]);
        }
      } catch (error) {
        console.error('Error fetching data:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [slug]);

  const formatPrice = (price: string | number) => {
    return new Intl.NumberFormat('en-KE', {
      style: 'currency',
      currency: 'Ksh',
    }).format(typeof price === 'string' ? parseFloat(price) : price);
  };

  const getMonthlyPayment = () => {
    if (!product || !selectedPlan) return 0;
    const price = selectedVariant ? parseFloat(selectedVariant.final_price) : parseFloat(product.current_price);
    const total = price * (1 + parseFloat(selectedPlan.interest_rate) / 100);
    return total / selectedPlan.months;
  };

  const handleApplyForFinancing = () => {
    if (!selectedPlan) {
      alert('Please select a payment plan');
      return;
    }
    setShowApplicationModal(true);
    setApplicationStep(1);
  };

  const handleSubmitApplication = async () => {
    if (!product || !selectedPlan || !user) return;
    
    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('financing_type', financingType);
      formData.append('product_id', product.id.toString());
      if (selectedVariant) formData.append('variant_id', selectedVariant.id.toString());
      formData.append('financing_plan_id', selectedPlan.id.toString());
      formData.append('full_name', applicationData.full_name);
      formData.append('id_number', applicationData.id_number);
      formData.append('kra_pin', applicationData.kra_pin);
      formData.append('mobile_number', applicationData.mobile_number);
      
      // Auto-attribute to kiosk agent - customer is browsing through agent's device
      formData.append('agent_code', user.affiliate_code);
      
      // Handle employer/bank selection based on financing type
      if (financingType === 'salary-checkoff' && applicationData.employer_id) {
        formData.append('employer_id', applicationData.employer_id);
      } else if (financingType === 'bank' && applicationData.bank_id) {
        formData.append('bank_id', applicationData.bank_id);
      }

      const application = await financingAPI.createApplication(formData);
      const bankResponse = await financingAPI.submitToBank(application.application_id);
      
      if (bankResponse.status === 'approved') {
        setApplicationResult({
          approved: true,
          monthly_payment: bankResponse.monthly_payment || undefined,
        });
        setApplicationStep(2);
      } else {
        setApplicationResult({
          approved: false,
          message: 'Unfortunately, your application was not approved at this time.',
        });
        setApplicationStep(2);
      }
    } catch (error) {
      console.error('Application error:', error);
      setApplicationResult({
        approved: false,
        message: 'An error occurred while processing your application.',
      });
      setApplicationStep(2);
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmOrder = async () => {
    setApplicationStep(3);
  };

  const handleCompleteOrder = async () => {
    router.push('/tep/kiosk/success');
  };

  const handleLogout = () => {
    localStorage.removeItem('tepToken');
    localStorage.removeItem('tepUser');
    router.push('/tep');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-red-500 to-rose-600 flex items-center justify-center">
        <div className="text-center text-white">
          <div className="w-16 h-16 border-4 border-white/30 border-t-white rounded-full animate-spin mx-auto mb-4" />
          <p className="text-xl">Loading...</p>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-500 mb-4">Product not found</p>
          <Link href="/tep/kiosk" className="text-red-600 hover:text-red-700 font-medium">
            ← Back to Store
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Kiosk Header */}
      <div className="bg-gradient-to-r from-red-500 to-rose-600 text-white sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold">TEP Digital Store</h1>
              <p className="text-white/80 text-sm">Browse our products</p>
            </div>
            <div className="flex items-center gap-4">
              {user?.passport_photo && (
                <img
                  src={user.passport_photo.startsWith('http') ? user.passport_photo : `${API_URL.replace('/api', '')}${user.passport_photo}`}
                  alt={user.full_name}
                  className="w-12 h-12 rounded-full object-cover border-2 border-white/50"
                />
              )}
              <button
                onClick={handleLogout}
                className="text-white/50 text-xs hover:text-white/80 transition-colors"
              >
                Exit
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Back Button */}
        <Link
          href="/tep/kiosk"
          className="inline-flex items-center gap-2 text-gray-600 hover:text-red-600 mb-6 transition-colors"
        >
          <ArrowLeftIcon className="w-5 h-5" />
          <span>Back to Store</span>
        </Link>

        <div className="grid lg:grid-cols-2 gap-12">
          {/* Product Images */}
          <div className="space-y-4">
            <div className="aspect-square bg-white rounded-2xl overflow-hidden shadow-lg">
              {product.image ? (
                <Image
                  src={product.image}
                  alt={product.name}
                  width={600}
                  height={600}
                  className="w-full h-full object-contain p-8"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-gray-100">
                  <span className="text-gray-400">No image</span>
                </div>
              )}
            </div>
            {product.images && product.images.length > 0 && (
              <div className="grid grid-cols-4 gap-4">
                {product.images.map((img) => (
                  <div key={img.id} className="aspect-square bg-white rounded-lg overflow-hidden">
                    <Image
                      src={img.image}
                      alt={img.alt_text || product.name}
                      width={150}
                      height={150}
                      className="w-full h-full object-contain p-2"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Product Info */}
          <div className="space-y-6">
            {product.brand && (
              <p className="text-red-600 font-medium">{product.brand.name}</p>
            )}
            <h1 className="text-3xl font-bold text-gray-900">{product.name}</h1>
            
            <div className="flex items-baseline gap-4">
              <span className="text-4xl font-bold text-gray-900">
                {formatPrice(selectedVariant?.final_price || product.current_price)}
              </span>
              {product.sale_price && (
                <span className="text-xl text-gray-500 line-through">
                  {formatPrice(product.price)}
                </span>
              )}
            </div>

            {/* Description */}
            <div>
              <h3 className="font-medium text-gray-900 mb-2">Description</h3>
              <p className="text-gray-600">{product.description}</p>
            </div>

            {/* Variants */}
            {product.variants && product.variants.length > 0 && (
              <div className="space-y-3">
                <h3 className="font-medium text-gray-900">Select Variant</h3>
                <div className="grid grid-cols-2 gap-3">
                  {product.variants.map((variant) => (
                    <button
                      key={variant.id}
                      onClick={() => setSelectedVariant(variant)}
                      className={`p-4 rounded-xl border-2 text-left transition-all ${
                        selectedVariant?.id === variant.id
                          ? 'border-red-600 bg-red-50'
                          : 'border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      <p className="font-medium text-gray-900">{variant.name}</p>
                      <p className="text-sm text-gray-600">
                        {formatPrice(variant.final_price)}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Payment Plans */}
            <div className="space-y-3">
              <h3 className="font-medium text-gray-900">Select Financing Type</h3>
              <div className="space-y-3">
                <button
                  onClick={() => setFinancingType('salary-checkoff')}
                  className={`w-full p-4 rounded-xl border-2 text-left transition-all ${
                    financingType === 'salary-checkoff'
                      ? 'border-red-600 bg-red-50'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <p className="font-bold text-gray-900">Salary Check-off</p>
                  <p className="text-sm text-gray-600">Deductions through your employer</p>
                </button>
                <button
                  onClick={() => setFinancingType('bank')}
                  className={`w-full p-4 rounded-xl border-2 text-left transition-all ${
                    financingType === 'bank'
                      ? 'border-red-600 bg-red-50'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <p className="font-bold text-gray-900">Bank Financing</p>
                  <p className="text-sm text-gray-600">Through our partner banks</p>
                </button>
              </div>
            </div>

            {/* Payment Plan Duration */}
            {plans.length > 0 && (
              <div className="space-y-3">
                <h3 className="font-medium text-gray-900">Select Payment Plan</h3>
                <div className="grid grid-cols-2 gap-3">
                  {plans.map((plan) => (
                    <button
                      key={plan.id}
                      onClick={() => setSelectedPlan(plan)}
                      className={`p-4 rounded-xl border-2 text-left transition-all relative ${
                        selectedPlan?.id === plan.id
                          ? 'border-red-600 bg-red-50'
                          : 'border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      <p className="font-bold text-gray-900">{plan.months} Months</p>
                      <p className="text-sm text-gray-600">
                        {parseFloat(plan.interest_rate) === 0 ? 'Interest free' : `${plan.interest_rate}% interest`}
                      </p>
                      {selectedPlan?.id === plan.id && (
                        <CheckIcon className="w-5 h-5 text-red-600 absolute top-2 right-2" />
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Monthly Payment Preview */}
            {selectedPlan && (
              <div className="bg-gradient-to-r from-red-500 to-rose-600 rounded-xl p-6 text-white">
                <p className="text-red-100 mb-1">Your monthly payment</p>
                <p className="text-3xl font-bold">{formatPrice(getMonthlyPayment())}</p>
                <p className="text-red-100 mt-2">
                  for {selectedPlan.months} months
                </p>
              </div>
            )}

            {/* Apply Button */}
            <button
              onClick={handleApplyForFinancing}
              className="w-full py-4 bg-gradient-to-r from-red-500 to-rose-600 text-white font-semibold rounded-xl hover:shadow-lg transition-all"
            >
              Apply for Financing
            </button>

            {/* Features */}
            <div className="grid grid-cols-2 gap-4 pt-6 border-t">
              <div className="text-center">
                <ShieldCheckIcon className="w-6 h-6 mx-auto text-gray-400 mb-2" />
                <p className="text-sm text-gray-600">Warranty Included</p>
              </div>
              <div className="text-center">
                <CreditCardIcon className="w-6 h-6 mx-auto text-gray-400 mb-2" />
                <p className="text-sm text-gray-600">Secure Payment</p>
              </div>
            </div>

            {/* Business Features */}
            {product.specifications && product.specifications.trim().length > 0 && (
              <div className="pt-6 border-t">
                <h3 className="font-medium text-gray-900 mb-3">Business Features</h3>
                <div 
                  className="text-gray-700 whitespace-pre-line"
                  dangerouslySetInnerHTML={{ __html: product.specifications }}
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Application Modal */}
      {showApplicationModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/50" onClick={() => setShowApplicationModal(false)} />
          <div className="relative bg-white rounded-2xl shadow-xl max-w-md w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              {applicationStep === 1 && (
                <>
                  <h2 className="text-2xl font-bold text-gray-900 mb-2">Apply for Financing</h2>
                  <p className="text-gray-600 mb-6">
                    {financingType === 'salary-checkoff' 
                      ? 'Salary Check-off - Deductions through your employer'
                      : 'Bank Financing - Through our partner banks'}
                  </p>

                  {/* Form Fields */}
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Full Name *</label>
                      <input
                        type="text"
                        value={applicationData.full_name}
                        onChange={(e) => setApplicationData({ ...applicationData, full_name: e.target.value })}
                        className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500 bg-white text-gray-900"
                        placeholder="Enter your full name"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Mobile Number *</label>
                      <input
                        type="tel"
                        value={applicationData.mobile_number}
                        onChange={(e) => setApplicationData({ ...applicationData, mobile_number: e.target.value })}
                        className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500 bg-white text-gray-900"
                        placeholder="07XX XXX XXX"
                      />
                      <p className="text-xs text-gray-500 mt-1">We&apos;ll send an OTP to verify your application</p>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">ID Number *</label>
                      <input
                        type="text"
                        value={applicationData.id_number}
                        onChange={(e) => setApplicationData({ ...applicationData, id_number: e.target.value })}
                        className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500 bg-white text-gray-900"
                        placeholder="Enter ID number"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">KRA PIN *</label>
                      <input
                        type="text"
                        value={applicationData.kra_pin}
                        onChange={(e) => setApplicationData({ ...applicationData, kra_pin: e.target.value })}
                        className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500 bg-white text-gray-900"
                        placeholder="Enter KRA PIN"
                      />
                    </div>

                    {/* Employer Selection for Salary Check-off */}
                    {financingType === 'salary-checkoff' && (
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Select Your Employer *
                        </label>
                        <select
                          value={applicationData.employer_id}
                          onChange={(e) => setApplicationData({ ...applicationData, employer_id: e.target.value })}
                          className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500 bg-white text-gray-900"
                        >
                          <option value="">-- Select Employer --</option>
                          {employers.map((emp) => (
                            <option key={emp.id} value={emp.id}>{emp.name}</option>
                          ))}
                        </select>
                      </div>
                    )}

                    {/* Bank Selection for Bank Financing */}
                    {financingType === 'bank' && (
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Select Your Bank *
                        </label>
                        <select
                          value={applicationData.bank_id}
                          onChange={(e) => setApplicationData({ ...applicationData, bank_id: e.target.value })}
                          className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500 bg-white text-gray-900"
                        >
                          <option value="">-- Select Bank --</option>
                          {banks.map((bank) => (
                            <option key={bank.id} value={bank.id}>{bank.name}</option>
                          ))}
                        </select>
                        <p className="text-xs text-gray-500 mt-1">
                          The bank will perform a credit check for your financing
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="mt-6 flex gap-3">
                    <button
                      onClick={() => setShowApplicationModal(false)}
                      className="flex-1 py-3 border border-gray-200 text-gray-700 font-medium rounded-xl hover:bg-gray-50"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleSubmitApplication}
                      disabled={
                        submitting || 
                        !applicationData.full_name ||
                        !applicationData.mobile_number ||
                        !applicationData.id_number ||
                        !applicationData.kra_pin ||
                        (financingType === 'salary-checkoff' && !applicationData.employer_id) ||
                        (financingType === 'bank' && !applicationData.bank_id)
                      }
                      className="flex-1 py-3 bg-red-600 text-white font-medium rounded-xl hover:bg-red-700 disabled:opacity-50"
                    >
                      {submitting ? 'Processing...' : 'Submit Application'}
                    </button>
                  </div>
                </>
              )}

              {applicationStep === 2 && applicationResult && (
                <>
                  {applicationResult.approved ? (
                    <div className="text-center py-8">
                      <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                        <CheckIcon className="w-8 h-8 text-green-600" />
                      </div>
                      <h2 className="text-2xl font-bold text-gray-900 mb-2">Congratulations!</h2>
                      <p className="text-gray-600 mb-6">Your financing application has been approved.</p>
                      
                      <div className="bg-gray-50 rounded-xl p-6 mb-6">
                        <p className="text-gray-600 mb-1">Your monthly payment</p>
                        <p className="text-3xl font-bold text-red-600">
                          {applicationResult.monthly_payment ? formatPrice(applicationResult.monthly_payment) : formatPrice(getMonthlyPayment())}
                        </p>
                        <p className="text-gray-500 mt-1">for {selectedPlan?.months} months</p>
                      </div>

                      <button
                        onClick={handleConfirmOrder}
                        className="w-full py-3 bg-red-600 text-white font-medium rounded-xl hover:bg-red-700"
                      >
                        Confirm & Continue
                      </button>
                    </div>
                  ) : (
                    <div className="text-center py-8">
                      <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                        <span className="text-red-600 text-2xl">✕</span>
                      </div>
                      <h2 className="text-2xl font-bold text-gray-900 mb-2">Application Not Approved</h2>
                      <p className="text-gray-600 mb-6">{applicationResult.message}</p>
                      <button
                        onClick={() => setShowApplicationModal(false)}
                        className="w-full py-3 bg-gray-600 text-white font-medium rounded-xl hover:bg-gray-700"
                      >
                        Close
                      </button>
                    </div>
                  )}
                </>
              )}

              {applicationStep === 3 && (
                <>
                  <h2 className="text-2xl font-bold text-gray-900 mb-6">Delivery Information</h2>
                  
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Phone Number</label>
                      <input
                        type="tel"
                        value={applicationData.phone}
                        onChange={(e) => setApplicationData({ ...applicationData, phone: e.target.value })}
                        className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500 bg-white text-gray-900"
                        placeholder="Enter phone number"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Email Address</label>
                      <input
                        type="email"
                        value={applicationData.email}
                        onChange={(e) => setApplicationData({ ...applicationData, email: e.target.value })}
                        className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500 bg-white text-gray-900"
                        placeholder="Enter email address"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Town/City</label>
                      <input
                        type="text"
                        value={applicationData.town}
                        onChange={(e) => setApplicationData({ ...applicationData, town: e.target.value })}
                        className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500 bg-white text-gray-900"
                        placeholder="Enter town or city"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Delivery Address</label>
                      <textarea
                        value={applicationData.address}
                        onChange={(e) => setApplicationData({ ...applicationData, address: e.target.value })}
                        className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500 bg-white text-gray-900"
                        rows={3}
                        placeholder="Enter detailed address"
                      />
                    </div>
                  </div>

                  <button
                    onClick={handleCompleteOrder}
                    className="w-full mt-6 py-3 bg-green-600 text-white font-medium rounded-xl hover:bg-green-700"
                  >
                    Complete Order
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
