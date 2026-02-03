'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircleIcon } from '@heroicons/react/24/outline';

export default function KioskSuccessPage() {
  const router = useRouter();

  useEffect(() => {
    // Verify kiosk mode
    const userData = localStorage.getItem('tepUser');
    if (!userData) {
      router.push('/tep');
      return;
    }

    const parsed = JSON.parse(userData);
    if (!parsed.is_kiosk_mode) {
      router.push('/tep/dashboard');
    }
  }, [router]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-red-500 to-rose-600 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-8 text-center">
        <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
          <CheckCircleIcon className="w-12 h-12 text-green-600" />
        </div>
        
        <h1 className="text-3xl font-bold text-gray-900 mb-4">
          Order Successful!
        </h1>
        
        <p className="text-gray-600 mb-8">
          Thank you for your order. Our team will process your financing application and contact you shortly with delivery details.
        </p>

        <div className="bg-gray-50 rounded-xl p-4 mb-8">
          <p className="text-sm text-gray-500">What happens next?</p>
          <ul className="text-left text-sm text-gray-700 mt-3 space-y-2">
            <li className="flex items-start gap-2">
              <span className="text-green-600 mt-1">✓</span>
              <span>You will receive an SMS confirmation</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-green-600 mt-1">✓</span>
              <span>Our team will verify your details</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-green-600 mt-1">✓</span>
              <span>Device will be delivered within 2-5 business days</span>
            </li>
          </ul>
        </div>

        <button
          onClick={() => router.push('/tep/kiosk')}
          className="w-full py-4 bg-gradient-to-r from-red-500 to-rose-600 text-white font-semibold rounded-xl hover:from-red-600 hover:to-rose-700 transition-all"
        >
          Continue Browsing
        </button>
      </div>
    </div>
  );
}
