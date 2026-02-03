'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useStore } from '@/lib/store-context';
import { dlightAPI, financingAPI } from '@/lib/api';
import {
  UserCircleIcon,
  EnvelopeIcon,
  ShoppingBagIcon,
  CogIcon,
  ArrowRightOnRectangleIcon,
  ChevronRightIcon,
  DevicePhoneMobileIcon,
  BuildingOfficeIcon,
  SunIcon,
  AcademicCapIcon,
  PhoneIcon,
} from '@heroicons/react/24/outline';

export default function AccountPage() {
  const router = useRouter();
  const { user, isAuthenticated, authLoading, logout, token } = useStore();
  const [orderCounts, setOrderCounts] = useState({
    shop: 0,
    msme: 0,
    education: 0,
    telco: 0,
    dlight: 0,
  });
  const [loadingCounts, setLoadingCounts] = useState(true);

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.push('/login?redirect=/account');
    }
  }, [authLoading, isAuthenticated, router]);

  // Fetch order counts
  useEffect(() => {
    const fetchOrderCounts = async () => {
      if (!token) return;
      
      try {
        setLoadingCounts(true);
        
        // Fetch all order types in parallel
        const [shopOrders, msmeApps, educationApps, telcoApps, dlightApps] = await Promise.all([
          fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api'}/orders/`, {
            headers: { 'Authorization': `Token ${token}` }
          }).then(r => r.ok ? r.json() : { results: [] }).catch(() => ({ results: [] })),
          financingAPI.getMSMEApplications(token).catch(() => []),
          financingAPI.getEducationApplications(token).catch(() => []),
          financingAPI.getTelcoApplications(token).catch(() => []),
          dlightAPI.getMyApplications(token).catch(() => []),
        ]);
        
        // Shop orders may be paginated
        const shopOrdersList = shopOrders.results || shopOrders || [];
        
        setOrderCounts({
          shop: Array.isArray(shopOrdersList) ? shopOrdersList.length : 0,
          msme: Array.isArray(msmeApps) ? msmeApps.length : 0,
          education: Array.isArray(educationApps) ? educationApps.length : 0,
          telco: Array.isArray(telcoApps) ? telcoApps.length : 0,
          dlight: Array.isArray(dlightApps) ? dlightApps.length : 0,
        });
      } catch (error) {
        console.error('Error fetching order counts:', error);
      } finally {
        setLoadingCounts(false);
      }
    };

    if (isAuthenticated && token) {
      fetchOrderCounts();
    }
  }, [isAuthenticated, token]);

  const handleLogout = async () => {
    await logout();
    router.push('/');
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  const totalOrders = orderCounts.shop + orderCounts.msme + orderCounts.education + orderCounts.telco + orderCounts.dlight;

  const menuItems = [
    {
      title: 'Shop Orders',
      description: 'Track your product purchases',
      icon: ShoppingBagIcon,
      href: '/orders?tab=shop',
      color: 'bg-blue-100 text-blue-600',
      count: orderCounts.shop,
    },
    {
      title: 'MSME Financing',
      description: 'Track your business device applications',
      icon: BuildingOfficeIcon,
      href: '/orders?tab=msme',
      color: 'bg-green-100 text-green-600',
      count: orderCounts.msme,
    },
    {
      title: 'Education',
      description: 'Track your education product applications',
      icon: AcademicCapIcon,
      href: '/orders?tab=education',
      color: 'bg-purple-100 text-purple-600',
      count: orderCounts.education,
    },
    {
      title: 'Telco Contracts',
      description: 'Track your telco contract applications',
      icon: PhoneIcon,
      href: '/orders?tab=telco',
      color: 'bg-emerald-100 text-emerald-600',
      count: orderCounts.telco,
    },
    {
      title: 'D.light',
      description: 'Track your D.light device applications',
      icon: SunIcon,
      href: '/orders?tab=dlight',
      color: 'bg-yellow-100 text-yellow-600',
      count: orderCounts.dlight,
    },
    {
      title: 'Account Settings',
      description: 'Update your profile and preferences',
      icon: CogIcon,
      href: '/account/settings',
      color: 'bg-gray-100 text-gray-600',
    },
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-gradient-to-br from-blue-600 to-indigo-600 text-white py-12">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-6">
            <div className="w-20 h-20 bg-white/20 rounded-full flex items-center justify-center">
              <UserCircleIcon className="w-12 h-12" />
            </div>
            <div>
              <h1 className="text-2xl font-bold">
                {user?.first_name ? `${user.first_name} ${user.last_name || ''}` : user?.username}
              </h1>
              <p className="text-blue-100 flex items-center gap-2 mt-1">
                <EnvelopeIcon className="w-4 h-4" />
                {user?.email}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Quick Stats */}
        <div className="grid grid-cols-5 gap-3 mb-8">
          <div className="bg-white rounded-2xl p-3 shadow-sm text-center">
            <div className="text-xl font-bold text-gray-900">
              {loadingCounts ? '...' : orderCounts.shop}
            </div>
            <div className="text-xs text-gray-500">Shop</div>
          </div>
          <div className="bg-white rounded-2xl p-3 shadow-sm text-center">
            <div className="text-xl font-bold text-gray-900">
              {loadingCounts ? '...' : orderCounts.msme}
            </div>
            <div className="text-xs text-gray-500">MSME</div>
          </div>
          <div className="bg-white rounded-2xl p-3 shadow-sm text-center">
            <div className="text-xl font-bold text-gray-900">
              {loadingCounts ? '...' : orderCounts.education}
            </div>
            <div className="text-xs text-gray-500">Education</div>
          </div>
          <div className="bg-white rounded-2xl p-3 shadow-sm text-center">
            <div className="text-xl font-bold text-gray-900">
              {loadingCounts ? '...' : orderCounts.telco}
            </div>
            <div className="text-xs text-gray-500">Telco</div>
          </div>
          <div className="bg-white rounded-2xl p-3 shadow-sm text-center">
            <div className="text-xl font-bold text-gray-900">
              {loadingCounts ? '...' : orderCounts.dlight}
            </div>
            <div className="text-xs text-gray-500">D.light</div>
          </div>
        </div>

        {/* Menu Items */}
        <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
          {menuItems.map((item, index) => (
            <Link
              key={item.title}
              href={item.href}
              className={`flex items-center gap-4 p-4 hover:bg-gray-50 transition-colors ${
                index < menuItems.length - 1 ? 'border-b border-gray-100' : ''
              }`}
            >
              <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${item.color}`}>
                <item.icon className="w-6 h-6" />
              </div>
              <div className="flex-1">
                <h3 className="font-medium text-gray-900">{item.title}</h3>
                <p className="text-sm text-gray-500">{item.description}</p>
              </div>
              {item.count !== undefined && item.count > 0 && (
                <span className="bg-red-500 text-white text-xs font-medium px-2 py-1 rounded-full">
                  {item.count}
                </span>
              )}
              <ChevronRightIcon className="w-5 h-5 text-gray-400" />
            </Link>
          ))}
        </div>

        {/* Logout Button */}
        <button
          onClick={handleLogout}
          className="w-full mt-6 flex items-center justify-center gap-2 p-4 bg-white rounded-2xl shadow-sm text-red-600 hover:bg-red-50 transition-colors font-medium"
        >
          <ArrowRightOnRectangleIcon className="w-5 h-5" />
          Log Out
        </button>

        {/* Footer Links */}
        <div className="mt-8 text-center text-sm text-gray-500">
          <Link href="/help" className="hover:text-gray-700">Help Center</Link>
          <span className="mx-2">•</span>
          <Link href="/privacy" className="hover:text-gray-700">Privacy Policy</Link>
          <span className="mx-2">•</span>
          <Link href="/terms" className="hover:text-gray-700">Terms of Service</Link>
        </div>
      </div>
    </div>
  );
}
