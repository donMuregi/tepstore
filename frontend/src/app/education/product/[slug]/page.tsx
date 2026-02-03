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
} from '@heroicons/react/24/outline';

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
        notes: `Education ${productType} - ${financingType === 'salary-checkoff' ? 'Salary Check-off' : `Bank Financing (${selectedBank})`}`,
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
                  className="w-full py-4 bg-orange-600 text-white font-bold rounded-xl hover:bg-orange-700 transition-colors flex items-center justify-center gap-2"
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
                    <div className="grid grid-cols-2 gap-3">
                      {banks.map((bank) => (
                        <button
                          key={bank.id}
                          onClick={() => setSelectedBank(bank.id)}
                          className={`p-3 rounded-xl border-2 text-left transition-all ${
                            selectedBank === bank.id
                              ? 'border-orange-500 bg-orange-50'
                              : 'border-gray-200 hover:border-orange-300'
                          }`}
                        >
                          <p className="font-medium text-gray-900 text-sm">{bank.name}</p>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Financing Plans */}
                {financingType && (
                  <div className="bg-white rounded-2xl p-6 shadow-sm">
                    <h3 className="font-semibold text-gray-900 mb-4">Select Payment Plan</h3>
                    <div className="space-y-3">
                      {financingPlans.map((plan) => {
                        const monthlyPayment = calculateMonthlyPayment(product.price, plan);
                        return (
                          <button
                            key={plan.id}
                            onClick={() => setSelectedPlan(plan)}
                            className={`w-full p-4 rounded-xl border-2 transition-all ${
                              selectedPlan?.id === plan.id
                                ? 'border-orange-500 bg-orange-50'
                                : 'border-gray-200 hover:border-orange-300'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <div className="text-left">
                                <p className="font-semibold text-gray-900">{plan.months} Month Plan</p>
                              </div>
                              <div className="text-right">
                                <p className="text-xl font-bold text-orange-600">{formatPrice(monthlyPayment)}/mo</p>
                                <p className="text-xs text-gray-500">{plan.interest_rate}% interest</p>
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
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
