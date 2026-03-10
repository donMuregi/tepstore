'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useStore } from '@/lib/store-context';
import { cartAPI, ordersAPI, paymentsAPI, CartItem } from '@/lib/api';
import {
  TruckIcon,
  ShieldCheckIcon,
  CreditCardIcon,
  CheckCircleIcon,
  ArrowLeftIcon,
  PhoneIcon,
  ArrowPathIcon,
  XCircleIcon,
} from '@heroicons/react/24/outline';

interface DeliveryForm {
  full_name: string;
  phone_number: string;
  email: string;
  town: string;
  address: string;
  notes: string;
  agent_code: string;
  payment_method: 'mpesa' | 'cash';
  mpesa_phone: string;
}

export default function CheckoutPage() {
  const router = useRouter();
  const { refreshCart, isAuthenticated, user, token } = useStore();
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [orderComplete, setOrderComplete] = useState(false);
  const [orderId, setOrderId] = useState<string | null>(null);
  
  // M-Pesa payment states
  const [awaitingPayment, setAwaitingPayment] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState<'pending' | 'paid' | 'failed' | null>(null);
  const [mpesaReceipt, setMpesaReceipt] = useState<string | null>(null);
  const [stkError, setStkError] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);
  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);
  
  const [form, setForm] = useState<DeliveryForm>({
    full_name: '',
    phone_number: '',
    email: '',
    town: '',
    address: '',
    notes: '',
    agent_code: '',
    payment_method: 'mpesa',
    mpesa_phone: '',
  });

  const [errors, setErrors] = useState<Partial<DeliveryForm>>({});

  useEffect(() => {
    // Require login for checkout
    if (!isAuthenticated) {
      router.push('/login?redirect=/checkout');
      return;
    }

    const fetchCart = async () => {
      try {
        const savedToken = localStorage.getItem('token');
        const data = await cartAPI.get(savedToken || undefined);
        if (!data.items || data.items.length === 0) {
          router.push('/cart');
          return;
        }
        setCartItems(data.items);
        // Pre-fill email if user is logged in
        if (user?.email) {
          setForm(prev => ({ ...prev, email: user.email || '' }));
        }
        // Pre-fill M-Pesa phone from user phone
        if (user?.profile?.phone) {
          setForm(prev => ({ ...prev, mpesa_phone: prev.mpesa_phone || user.profile.phone }));
        }
        // Pre-fill agent code from localStorage (from affiliate link)
        const savedAgentCode = localStorage.getItem('affiliate_code');
        if (savedAgentCode) {
          setForm(prev => ({ ...prev, agent_code: savedAgentCode }));
        }
      } catch (error) {
        console.error('Error fetching cart:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchCart();
  }, [router, user, isAuthenticated]);

  // Cleanup polling on unmount
  useEffect(() => {
    return () => {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
      }
    };
  }, []);

  // Poll for M-Pesa payment status
  const startPolling = useCallback((orderUuid: string) => {
    // Clear any existing interval
    if (pollIntervalRef.current) {
      clearInterval(pollIntervalRef.current);
    }
    
    let attempts = 0;
    const maxAttempts = 60; // Poll for up to 2 minutes (every 2 seconds)
    
    pollIntervalRef.current = setInterval(async () => {
      attempts++;
      
      if (attempts > maxAttempts) {
        // Stop polling after timeout
        if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
        setPaymentStatus('failed');
        setStkError('Payment timed out. You can retry or check your M-Pesa messages.');
        return;
      }
      
      try {
        const status = await paymentsAPI.getStatus(orderUuid);
        
        if (status.payment_status === 'paid') {
          if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
          setPaymentStatus('paid');
          setMpesaReceipt(status.mpesa_receipt_number);
          setAwaitingPayment(false);
          setOrderComplete(true);
        } else if (status.payment_status === 'failed') {
          if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
          setPaymentStatus('failed');
          setStkError('Payment was cancelled or failed. You can retry.');
        }
      } catch (error) {
        console.error('Error polling payment status:', error);
      }
    }, 2000);
  }, []);

  const subtotal = cartItems.reduce(
    (sum, item) => sum + parseFloat(item.total_price),
    0
  );
  const shipping = subtotal > 500 ? 0 : 15;
  const total = subtotal + shipping;

  const validateForm = (): boolean => {
    const newErrors: Partial<DeliveryForm> = {};

    if (!form.full_name.trim()) {
      newErrors.full_name = 'Full name is required';
    }
    if (!form.phone_number.trim()) {
      newErrors.phone_number = 'Phone number is required';
    } else if (!/^[\d+\-\s()]+$/.test(form.phone_number)) {
      newErrors.phone_number = 'Invalid phone number';
    }
    if (!form.email.trim()) {
      newErrors.email = 'Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      newErrors.email = 'Invalid email address';
    }
    if (!form.town.trim()) {
      newErrors.town = 'Town/City is required';
    }
    if (!form.address.trim()) {
      newErrors.address = 'Address is required';
    }
    // M-Pesa phone validation
    if (form.payment_method === 'mpesa') {
      const mpesaNum = form.mpesa_phone || form.phone_number;
      if (!mpesaNum.trim()) {
        newErrors.mpesa_phone = 'M-Pesa phone number is required';
      } else if (!/^[\d+\-\s()]+$/.test(mpesaNum)) {
        newErrors.mpesa_phone = 'Invalid phone number';
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) return;

    setSubmitting(true);
    setStkError(null);
    
    try {
      const mpesaPhone = form.payment_method === 'mpesa' 
        ? (form.mpesa_phone || form.phone_number) 
        : '';
      
      const orderData = {
        full_name: form.full_name,
        email: form.email,
        phone: form.phone_number,
        town: form.town,
        address: form.address,
        agent_code: form.agent_code || '',
        payment_method: form.payment_method,
        mpesa_phone: mpesaPhone,
      };
      
      const order = await ordersAPI.create(orderData, token || undefined);
      const savedToken = localStorage.getItem('token');
      await cartAPI.clear(savedToken || undefined);
      await refreshCart();
      setOrderId(order.order_id);
      
      if (form.payment_method === 'mpesa') {
        // Check if STK Push was initiated
        if (order.stk_push?.success) {
          // STK Push sent — show waiting screen and start polling
          setAwaitingPayment(true);
          setPaymentStatus('pending');
          startPolling(order.order_id);
        } else {
          // STK Push failed — show error but order is created
          setAwaitingPayment(true);
          setPaymentStatus('failed');
          setStkError(order.stk_push?.error || 'Failed to send M-Pesa prompt. You can retry below.');
        }
      } else {
        // Cash on delivery — go straight to confirmation
        setOrderComplete(true);
      }
    } catch (error) {
      console.error('Error creating order:', error);
      alert('Failed to create order. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRetryMpesa = async () => {
    if (!orderId) return;
    setRetrying(true);
    setStkError(null);
    setPaymentStatus('pending');
    
    try {
      const phone = form.mpesa_phone || form.phone_number;
      const result = await paymentsAPI.retryMpesa(orderId, phone);
      
      if (result.stk_push?.success) {
        startPolling(orderId);
      } else {
        setPaymentStatus('failed');
        setStkError(result.stk_push?.error || 'Failed to send M-Pesa prompt. Please try again.');
      }
    } catch (error) {
      console.error('Retry failed:', error);
      setStkError('Failed to retry payment. Please try again.');
      setPaymentStatus('failed');
    } finally {
      setRetrying(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 py-8">
        <div className="max-w-4xl mx-auto px-4">
          <div className="animate-pulse space-y-6">
            <div className="h-8 bg-gray-200 rounded w-1/4" />
            <div className="grid md:grid-cols-2 gap-8">
              <div className="space-y-4">
                {[1, 2, 3, 4, 5].map(i => (
                  <div key={i}>
                    <div className="h-4 bg-gray-200 rounded w-1/4 mb-2" />
                    <div className="h-12 bg-gray-200 rounded" />
                  </div>
                ))}
              </div>
              <div className="bg-white rounded-2xl p-6">
                <div className="h-6 bg-gray-200 rounded w-1/2 mb-6" />
                <div className="space-y-4">
                  {[1, 2, 3].map(i => (
                    <div key={i} className="flex gap-4">
                      <div className="w-16 h-16 bg-gray-200 rounded" />
                      <div className="flex-1 space-y-2">
                        <div className="h-4 bg-gray-200 rounded w-3/4" />
                        <div className="h-4 bg-gray-200 rounded w-1/2" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (awaitingPayment) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center py-16">
        <div className="max-w-lg mx-auto px-4 text-center">
          <div className="bg-white rounded-3xl p-8 shadow-sm">
            {paymentStatus === 'pending' && (
              <>
                {/* Animated phone icon */}
                <div className="relative w-24 h-24 mx-auto mb-6">
                  <div className="absolute inset-0 bg-green-100 rounded-full animate-ping opacity-30" />
                  <div className="relative w-24 h-24 bg-green-100 rounded-full flex items-center justify-center">
                    <PhoneIcon className="w-12 h-12 text-green-600 animate-bounce" />
                  </div>
                </div>
                <h1 className="text-2xl font-bold text-gray-900 mb-3">Check Your Phone</h1>
                <p className="text-gray-600 mb-2">
                  We&apos;ve sent an M-Pesa payment request to
                </p>
                <p className="text-lg font-bold text-green-700 mb-4">
                  {form.mpesa_phone || form.phone_number}
                </p>
                <p className="text-gray-500 text-sm mb-6">
                  Enter your M-Pesa PIN to complete the payment of{' '}
                  <span className="font-semibold text-gray-900">Ksh {total.toLocaleString()}</span>
                </p>
                
                {/* Loading indicator */}
                <div className="flex items-center justify-center gap-3 text-gray-500 mb-8">
                  <div className="w-5 h-5 border-2 border-green-500 border-t-transparent rounded-full animate-spin" />
                  <span className="text-sm">Waiting for payment confirmation...</span>
                </div>
                
                <div className="bg-green-50 rounded-xl p-4 border border-green-200 text-left">
                  <p className="text-green-800 text-sm font-medium mb-2">💡 Tips</p>
                  <ul className="text-green-700 text-sm space-y-1">
                    <li>• Check your phone for the M-Pesa prompt</li>
                    <li>• Enter your M-Pesa PIN to pay</li>
                    <li>• Do not close this page</li>
                  </ul>
                </div>
              </>
            )}

            {paymentStatus === 'failed' && (
              <>
                <XCircleIcon className="w-20 h-20 text-red-400 mx-auto mb-6" />
                <h1 className="text-2xl font-bold text-gray-900 mb-3">Payment Not Completed</h1>
                <p className="text-gray-600 mb-6">
                  {stkError || 'The M-Pesa payment was not completed.'}
                </p>
                
                {orderId && (
                  <p className="text-sm text-gray-500 mb-6">
                    Order <span className="font-bold text-blue-600">{orderId}</span> has been saved.
                  </p>
                )}

                <div className="space-y-3">
                  <button
                    onClick={handleRetryMpesa}
                    disabled={retrying}
                    className="w-full bg-green-600 text-white py-4 rounded-xl font-semibold hover:bg-green-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {retrying ? (
                      <>
                        <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        Sending...
                      </>
                    ) : (
                      <>
                        <ArrowPathIcon className="w-5 h-5" />
                        Retry M-Pesa Payment
                      </>
                    )}
                  </button>
                  
                  <button
                    onClick={() => {
                      setAwaitingPayment(false);
                      setOrderComplete(true);
                    }}
                    className="w-full border border-gray-200 text-gray-700 py-4 rounded-xl font-semibold hover:bg-gray-50 transition-colors"
                  >
                    Continue Without Payment
                  </button>
                  <p className="text-xs text-gray-400">
                    You can pay later via M-Pesa from your order details page.
                  </p>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (orderComplete) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center py-16">
        <div className="max-w-lg mx-auto px-4 text-center">
          <div className="bg-white rounded-3xl p-8 shadow-sm">
            <CheckCircleIcon className="w-20 h-20 text-green-500 mx-auto mb-6" />
            <h1 className="text-3xl font-bold text-gray-900 mb-4">Order Confirmed!</h1>
            <p className="text-gray-600 mb-4">
              Thank you for your order. We&apos;ve sent a confirmation email to{' '}
              <span className="font-semibold">{form.email}</span>
            </p>
            {orderId && (
              <p className="text-lg text-gray-900 mb-4">
                Order Number: <span className="font-bold text-blue-600">{orderId}</span>
              </p>
            )}
            
            {/* M-Pesa Payment Receipt */}
            {paymentStatus === 'paid' && mpesaReceipt && (
              <div className="bg-green-50 rounded-xl p-4 mb-4 border border-green-200">
                <p className="text-green-800 font-medium flex items-center justify-center gap-2">
                  <CheckCircleIcon className="w-5 h-5" />
                  Paid via M-Pesa
                </p>
                <p className="text-green-700 text-sm mt-1">
                  Receipt: <span className="font-mono font-bold">{mpesaReceipt}</span>
                </p>
              </div>
            )}
            
            {/* Pending M-Pesa payment notice */}
            {form.payment_method === 'mpesa' && paymentStatus !== 'paid' && (
              <div className="bg-yellow-50 rounded-xl p-4 mb-4 border border-yellow-200">
                <p className="text-yellow-800 font-medium">Payment Pending</p>
                <p className="text-yellow-700 text-sm mt-1">
                  Your order is saved. You can complete M-Pesa payment from your order details page.
                </p>
              </div>
            )}
            
            {/* Cash on delivery notice */}
            {form.payment_method === 'cash' && (
              <div className="bg-blue-50 rounded-xl p-4 mb-4 border border-blue-200">
                <p className="text-blue-800 font-medium">Pay on Delivery</p>
                <p className="text-blue-700 text-sm mt-1">
                  Pay with M-Pesa or cash when your order arrives.
                </p>
              </div>
            )}
            
            <div className="bg-gray-50 rounded-xl p-6 mb-8 text-left">
              <h3 className="font-semibold text-gray-900 mb-3">Delivery Details</h3>
              <p className="text-gray-600">{form.full_name}</p>
              <p className="text-gray-600">{form.address}</p>
              <p className="text-gray-600">{form.town}</p>
              <p className="text-gray-600">{form.phone_number}</p>
            </div>

            <div className="space-y-3">
              <Link
                href="/orders"
                className="block w-full bg-blue-600 text-white py-4 rounded-xl font-semibold hover:bg-blue-700 transition-colors"
              >
                View Order Status
              </Link>
              <Link
                href="/shop"
                className="block w-full border border-gray-200 text-gray-700 py-4 rounded-xl font-semibold hover:bg-gray-50 transition-colors"
              >
                Continue Shopping
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <Link 
            href="/cart" 
            className="text-gray-600 hover:text-blue-600 transition-colors"
          >
            <ArrowLeftIcon className="w-6 h-6" />
          </Link>
          <h1 className="text-3xl font-bold text-gray-900">Checkout</h1>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="grid lg:grid-cols-3 gap-8">
            {/* Delivery Form */}
            <div className="lg:col-span-2 space-y-6">
              <div className="bg-white rounded-2xl p-6 shadow-sm">
                <h2 className="text-xl font-bold text-gray-900 mb-6 flex items-center gap-2">
                  <TruckIcon className="w-6 h-6 text-blue-600" />
                  Delivery Information
                </h2>

                <div className="grid sm:grid-cols-2 gap-4">
                  {/* Full Name */}
                  <div className="sm:col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      value={form.full_name}
                      onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                      className={`w-full px-4 py-3 rounded-xl border bg-white text-gray-900 ${
                        errors.full_name ? 'border-red-500' : 'border-gray-200'
                      } focus:ring-2 focus:ring-blue-500 focus:border-transparent`}
                      placeholder="Enter your full name"
                    />
                    {errors.full_name && (
                      <p className="text-red-500 text-sm mt-1">{errors.full_name}</p>
                    )}
                  </div>

                  {/* Phone */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Phone Number *
                    </label>
                    <input
                      type="tel"
                      value={form.phone_number}
                      onChange={(e) => setForm({ ...form, phone_number: e.target.value })}
                      className={`w-full px-4 py-3 rounded-xl border bg-white text-gray-900 ${
                        errors.phone_number ? 'border-red-500' : 'border-gray-200'
                      } focus:ring-2 focus:ring-blue-500 focus:border-transparent`}
                      placeholder="+254 7XX XXX XXX"
                    />
                    {errors.phone_number && (
                      <p className="text-red-500 text-sm mt-1">{errors.phone_number}</p>
                    )}
                  </div>

                  {/* Email */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Email Address *
                    </label>
                    <input
                      type="email"
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      className={`w-full px-4 py-3 rounded-xl border bg-white text-gray-900 ${
                        errors.email ? 'border-red-500' : 'border-gray-200'
                      } focus:ring-2 focus:ring-blue-500 focus:border-transparent`}
                      placeholder="your@email.com"
                    />
                    {errors.email && (
                      <p className="text-red-500 text-sm mt-1">{errors.email}</p>
                    )}
                  </div>

                  {/* Town */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Town / City *
                    </label>
                    <input
                      type="text"
                      value={form.town}
                      onChange={(e) => setForm({ ...form, town: e.target.value })}
                      className={`w-full px-4 py-3 rounded-xl border bg-white text-gray-900 ${
                        errors.town ? 'border-red-500' : 'border-gray-200'
                      } focus:ring-2 focus:ring-blue-500 focus:border-transparent`}
                      placeholder="Nairobi"
                    />
                    {errors.town && (
                      <p className="text-red-500 text-sm mt-1">{errors.town}</p>
                    )}
                  </div>

                  {/* Address */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Delivery Address *
                    </label>
                    <input
                      type="text"
                      value={form.address}
                      onChange={(e) => setForm({ ...form, address: e.target.value })}
                      className={`w-full px-4 py-3 rounded-xl border bg-white text-gray-900 ${
                        errors.address ? 'border-red-500' : 'border-gray-200'
                      } focus:ring-2 focus:ring-blue-500 focus:border-transparent`}
                      placeholder="Street address, building, etc."
                    />
                    {errors.address && (
                      <p className="text-red-500 text-sm mt-1">{errors.address}</p>
                    )}
                  </div>

                  {/* Notes */}
                  <div className="sm:col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Delivery Notes (Optional)
                    </label>
                    <textarea
                      value={form.notes}
                      onChange={(e) => setForm({ ...form, notes: e.target.value })}
                      rows={3}
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white text-gray-900"
                      placeholder="Any special instructions for delivery"
                    />
                  </div>
                </div>
              </div>

              {/* Payment Method Selection */}
              <div className="bg-white rounded-2xl p-6 shadow-sm">
                <h2 className="text-xl font-bold text-gray-900 mb-6 flex items-center gap-2">
                  <CreditCardIcon className="w-6 h-6 text-blue-600" />
                  Payment Method
                </h2>
                
                <div className="space-y-3">
                  {/* M-Pesa Option */}
                  <label
                    className={`flex items-start gap-4 p-4 rounded-xl border-2 cursor-pointer transition-all ${
                      form.payment_method === 'mpesa'
                        ? 'border-green-500 bg-green-50'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <input
                      type="radio"
                      name="payment_method"
                      value="mpesa"
                      checked={form.payment_method === 'mpesa'}
                      onChange={() => setForm({ ...form, payment_method: 'mpesa' })}
                      className="mt-1 w-4 h-4 text-green-600 focus:ring-green-500"
                    />
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-gray-900">M-Pesa</span>
                        <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full font-medium">
                          Recommended
                        </span>
                      </div>
                      <p className="text-sm text-gray-500 mt-1">
                        Pay instantly via M-Pesa STK Push. You&apos;ll receive a prompt on your phone.
                      </p>
                      
                      {/* M-Pesa Phone Input */}
                      {form.payment_method === 'mpesa' && (
                        <div className="mt-4">
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            M-Pesa Phone Number *
                          </label>
                          <div className="relative">
                            <PhoneIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                            <input
                              type="tel"
                              value={form.mpesa_phone}
                              onChange={(e) => setForm({ ...form, mpesa_phone: e.target.value })}
                              className={`w-full pl-10 pr-4 py-3 rounded-xl border bg-white text-gray-900 ${
                                errors.mpesa_phone ? 'border-red-500' : 'border-gray-200'
                              } focus:ring-2 focus:ring-green-500 focus:border-transparent`}
                              placeholder="0712 345 678"
                            />
                          </div>
                          {errors.mpesa_phone && (
                            <p className="text-red-500 text-sm mt-1">{errors.mpesa_phone}</p>
                          )}
                          <p className="text-xs text-gray-400 mt-1">
                            The Safaricom number registered for M-Pesa
                          </p>
                          
                          {/* Use delivery phone checkbox */}
                          {form.phone_number && form.mpesa_phone !== form.phone_number && (
                            <button
                              type="button"
                              onClick={() => setForm({ ...form, mpesa_phone: form.phone_number })}
                              className="text-xs text-green-600 hover:text-green-700 mt-2 underline"
                            >
                              Use delivery phone number ({form.phone_number})
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </label>

                  {/* Cash on Delivery Option */}
                  <label
                    className={`flex items-start gap-4 p-4 rounded-xl border-2 cursor-pointer transition-all ${
                      form.payment_method === 'cash'
                        ? 'border-blue-500 bg-blue-50'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <input
                      type="radio"
                      name="payment_method"
                      value="cash"
                      checked={form.payment_method === 'cash'}
                      onChange={() => setForm({ ...form, payment_method: 'cash' })}
                      className="mt-1 w-4 h-4 text-blue-600 focus:ring-blue-500"
                    />
                    <div>
                      <span className="font-semibold text-gray-900">Pay on Delivery</span>
                      <p className="text-sm text-gray-500 mt-1">
                        Pay with M-Pesa or cash when your order arrives.
                      </p>
                    </div>
                  </label>
                </div>
              </div>

              {/* Agent Referral Code */}
              <div className="bg-white rounded-2xl p-6 shadow-sm">
                <h2 className="text-lg font-bold text-gray-900 mb-4">Agent Referral Code</h2>
                <p className="text-sm text-gray-600 mb-4">
                  Were you referred by a TEP Agent? Enter their code here.
                </p>
                <input
                  type="text"
                  value={form.agent_code}
                  onChange={(e) => setForm({ ...form, agent_code: e.target.value.toUpperCase() })}
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white text-gray-900 font-mono"
                  placeholder="e.g. TEP-AG-123456"
                />
                {form.agent_code && (
                  <p className="text-sm text-green-600 mt-2 flex items-center gap-1">
                    <ShieldCheckIcon className="w-4 h-4" />
                    Agent code will be applied to your order
                  </p>
                )}
              </div>
            </div>

            {/* Order Summary */}
            <div className="lg:col-span-1">
              <div className="bg-white rounded-2xl p-6 shadow-sm sticky top-24">
                <h2 className="text-xl font-bold text-gray-900 mb-6">Order Summary</h2>
                
                {/* Items */}
                <div className="space-y-4 mb-6 max-h-64 overflow-y-auto">
                  {cartItems.map(item => (
                    <div key={item.id} className="flex gap-4">
                      <div className="relative w-16 h-16 bg-gray-100 rounded-lg overflow-hidden flex-shrink-0">
                        {item.product?.image ? (
                          <Image
                            src={item.product.image.startsWith('http') ? item.product.image : `${process.env.NEXT_PUBLIC_API_URL?.replace('/api', '')}${item.product.image}`}
                            alt={item.product.name}
                            fill
                            className="object-contain p-2"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-gray-400 text-xs">
                            No img
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-gray-900 line-clamp-1">
                          {item.product?.name || item.item_name || 'Unknown Item'}
                        </p>
                        <p className="text-sm text-gray-500">Qty: {item.quantity}</p>
                        <p className="text-sm font-semibold text-gray-900">
                          Ksh {parseFloat(item.total_price).toLocaleString()}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Totals */}
                <div className="space-y-3 border-t border-gray-200 pt-4 mb-6">
                  <div className="flex justify-between text-gray-600">
                    <span>Subtotal</span>
                    <span>Ksh {subtotal.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-gray-600">
                    <span>Shipping</span>
                    <span>{shipping === 0 ? 'Free' : `Ksh ${shipping}`}</span>
                  </div>
                  <div className="flex justify-between text-lg font-bold text-gray-900 pt-2 border-t">
                    <span>Total</span>
                    <span>Ksh {total.toLocaleString()}</span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className={`w-full text-white py-4 rounded-xl font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 ${
                    form.payment_method === 'mpesa' 
                      ? 'bg-green-600 hover:bg-green-700' 
                      : 'bg-blue-600 hover:bg-blue-700'
                  }`}
                >
                  {submitting ? (
                    <>
                      <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      Processing...
                    </>
                  ) : form.payment_method === 'mpesa' ? (
                    <>
                      <PhoneIcon className="w-5 h-5" />
                      Pay Ksh {total.toLocaleString()} with M-Pesa
                    </>
                  ) : (
                    'Place Order'
                  )}
                </button>

                <p className="text-xs text-gray-500 text-center mt-4">
                  By placing your order, you agree to our Terms of Service and Privacy Policy.
                </p>
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
