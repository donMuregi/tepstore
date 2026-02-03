'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter, useParams } from 'next/navigation';
import { dlightAPI, employersAPI, DLightDevice, Employer } from '@/lib/api';
import { useStore } from '@/lib/store-context';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckCircleIcon,
  DevicePhoneMobileIcon,
  MagnifyingGlassIcon,
} from '@heroicons/react/24/outline';

export default function DLightProductPage() {
  const params = useParams();
  const router = useRouter();
  const { user, isAuthenticated, token } = useStore();
  const slug = params.slug as string;

  const [device, setDevice] = useState<DLightDevice | null>(null);
  const [employers, setEmployers] = useState<Employer[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [showFinancingOptions, setShowFinancingOptions] = useState(false);
  const [financingType, setFinancingType] = useState('');
  const [selectedEmployer, setSelectedEmployer] = useState<Employer | null>(null);
  const [employerSearch, setEmployerSearch] = useState('');

  const [customerDetails, setCustomerDetails] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    nationalId: '',
    agentCode: typeof window !== 'undefined' ? localStorage.getItem('affiliate_code') || '' : '',
  });

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const deviceData = await dlightAPI.getBySlug(slug);
        setDevice(deviceData);

        const employersList = await employersAPI.getAll();
        setEmployers(employersList);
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

  const formatPrice = (price: number | string) => {
    const num = typeof price === 'string' ? parseFloat(price) : price;
    return new Intl.NumberFormat('en-KE', {
      style: 'currency',
      currency: 'KES',
      minimumFractionDigits: 0,
    }).format(num);
  };

  const handleApplyForFinancing = async () => {
    if (!device) {
      alert('Device not found');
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
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api'}/dlight-applications/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(isAuthenticated && token ? {
            'Authorization': `Token ${token}`
          } : {})
        },
        body: JSON.stringify({
          device_id: device.id,
          customer_first_name: customerDetails.firstName || user?.first_name,
          customer_last_name: customerDetails.lastName || user?.last_name,
          customer_email: customerDetails.email || user?.email,
          customer_phone: customerDetails.phone,
          customer_national_id: customerDetails.nationalId,
          agent_code: customerDetails.agentCode || '',
          financing_type: financingType,
          employer_id: selectedEmployer?.id || null,
          notes: `Consumer device - ${financingType === 'salary-checkoff' ? 'Salary Check-off' : 'D.light Financing'}`,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to submit application');
      }

      alert('Application submitted! We will contact you shortly.');
      router.push(isAuthenticated ? '/account' : '/');
    } catch (error) {
      console.error('Error:', error);
      alert('Failed to submit. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const canProceed = () => {
    if (!financingType) return false;
    if (financingType === 'salary-checkoff' && !selectedEmployer) return false;
    if (!isAuthenticated) {
      return customerDetails.firstName && customerDetails.lastName && customerDetails.phone && customerDetails.nationalId;
    }
    return true;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-red-600"></div>
      </div>
    );
  }

  if (!device) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center">
        <DevicePhoneMobileIcon className="w-16 h-16 text-gray-400 mb-4" />
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Device Not Found</h1>
        <Link href="/msme" className="px-6 py-3 bg-red-600 text-white rounded-xl hover:bg-red-700">
          Back to Consumer Devices
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Link href="/msme" className="inline-flex items-center gap-2 text-gray-600 hover:text-red-600 mb-6">
          <ArrowLeftIcon className="w-4 h-4" />
          Back to Consumer Devices
        </Link>

        <div className="grid lg:grid-cols-2 gap-8">
          {/* Product Image */}
          <div className="bg-white rounded-2xl p-8 shadow-sm">
            <div className="aspect-square relative bg-gray-50 rounded-xl overflow-hidden">
              {device.image ? (
                <Image src={device.image} alt={device.name} fill className="object-contain p-8" />
              ) : (
                <div className="absolute inset-0 flex items-center justify-center">
                  <DevicePhoneMobileIcon className="w-32 h-32 text-gray-300" />
                </div>
              )}
            </div>

            {/* Specifications */}
            {device.specifications && (
              <div className="mt-6 p-4 bg-gray-50 rounded-xl">
                <h3 className="font-semibold text-gray-900 mb-3">Specifications</h3>
                <div 
                  className="text-sm text-gray-600 prose prose-sm max-w-none"
                  dangerouslySetInnerHTML={{ __html: device.specifications }}
                />
              </div>
            )}
          </div>

          {/* Product Details */}
          <div className="space-y-6">
            <div className="bg-white rounded-2xl p-6 shadow-sm">
              <h2 className="text-2xl font-bold text-gray-900 mb-2">{device.name}</h2>
              {device.model_number && (
                <p className="text-sm text-gray-500 mb-2">Model: {device.model_number}</p>
              )}
              
              <div className="flex items-baseline gap-4 mb-4">
                <span className="text-3xl font-bold text-gray-900">{formatPrice(device.price)}</span>
              </div>

              {device.description && (
                <p className="text-gray-600 text-sm">{device.description}</p>
              )}
            </div>

            {!showFinancingOptions ? (
              <button
                onClick={() => setShowFinancingOptions(true)}
                className="w-full py-4 bg-red-600 text-white font-bold rounded-xl hover:bg-red-700 transition-colors flex items-center justify-center gap-2"
              >
                Apply for Financing
                <ArrowRightIcon className="w-5 h-5" />
              </button>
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
                      onClick={() => setFinancingType('dlight')}
                      className={`w-full p-4 rounded-xl border-2 text-left ${
                        financingType === 'dlight'
                          ? 'border-red-500 bg-red-50'
                          : 'border-gray-200 hover:border-red-300'
                      }`}
                    >
                      <p className="font-semibold text-gray-900">D.light Financing</p>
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

                {/* D.light Financing Info */}
                {financingType === 'dlight' && (
                  <div className="bg-white rounded-2xl p-6 shadow-sm">
                    <h3 className="font-semibold text-gray-900 mb-4">Payment Plan</h3>
                    <div className="p-4 bg-gray-50 rounded-xl">
                      <div className="flex justify-between items-center mb-2">
                        <span className="text-gray-600">Monthly Payment</span>
                        <span className="text-xl font-bold text-red-600">{formatPrice(device.calculated_monthly)}/mo</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-gray-600">Duration</span>
                        <span className="font-medium text-gray-900">{device.payment_duration} months</span>
                      </div>
                    </div>
                    <p className="text-sm text-gray-500 mt-3">
                      Pay via M-PESA in small installments. Once fully paid, the device is yours.
                    </p>
                  </div>
                )}

                {/* Customer Details (non-authenticated) */}
                {!isAuthenticated && financingType && (
                  <div className="bg-white rounded-2xl p-6 shadow-sm">
                    <h3 className="font-semibold text-gray-900 mb-4">Your Details</h3>
                    <div className="space-y-4">
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">First Name *</label>
                          <input
                            type="text"
                            value={customerDetails.firstName}
                            onChange={(e) => setCustomerDetails({...customerDetails, firstName: e.target.value})}
                            className="w-full px-3 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500 text-gray-900 bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Last Name *</label>
                          <input
                            type="text"
                            value={customerDetails.lastName}
                            onChange={(e) => setCustomerDetails({...customerDetails, lastName: e.target.value})}
                            className="w-full px-3 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500 text-gray-900 bg-white"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Phone *</label>
                        <input
                          type="tel"
                          value={customerDetails.phone}
                          onChange={(e) => setCustomerDetails({...customerDetails, phone: e.target.value})}
                          className="w-full px-3 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500 text-gray-900 bg-white"
                          placeholder="0712 345 678"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">National ID *</label>
                        <input
                          type="text"
                          value={customerDetails.nationalId}
                          onChange={(e) => setCustomerDetails({...customerDetails, nationalId: e.target.value})}
                          className="w-full px-3 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500 text-gray-900 bg-white"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Agent Code */}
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
