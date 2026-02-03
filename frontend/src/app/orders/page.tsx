'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useStore } from '@/lib/store-context';
import { ordersAPI, financingAPI, dlightAPI, Order, FinancingApplication, DLightApplication } from '@/lib/api';
import { 
  ArrowLeftIcon, 
  ShoppingBagIcon, 
  TruckIcon, 
  CheckCircleIcon, 
  ClockIcon,
  DevicePhoneMobileIcon,
  BriefcaseIcon,
  AcademicCapIcon,
  PhoneIcon,
} from '@heroicons/react/24/outline';

// Helper function to get full image URL
const getImageUrl = (imagePath: string | null | undefined) => {
  if (!imagePath) return null;
  if (imagePath.startsWith('http')) return imagePath;
  return `${process.env.NEXT_PUBLIC_API_URL?.replace('/api', '')}${imagePath}`;
};

const getStatusColor = (status: string) => {
  switch (status.toLowerCase()) {
    case 'delivered':
    case 'completed':
    case 'approved':
    case 'confirmed':
      return 'bg-green-100 text-green-700';
    case 'shipped':
    case 'in_transit':
    case 'processing':
    case 'bank_review':
      return 'bg-blue-100 text-blue-700';
    case 'pending':
      return 'bg-yellow-100 text-yellow-700';
    case 'cancelled':
    case 'rejected':
      return 'bg-red-100 text-red-700';
    default:
      return 'bg-gray-100 text-gray-700';
  }
};

const getStatusIcon = (status: string) => {
  switch (status.toLowerCase()) {
    case 'delivered':
    case 'completed':
    case 'approved':
    case 'confirmed':
      return <CheckCircleIcon className="w-4 h-4" />;
    case 'shipped':
    case 'in_transit':
      return <TruckIcon className="w-4 h-4" />;
    default:
      return <ClockIcon className="w-4 h-4" />;
  }
};

const formatStatus = (status: string) => {
  return status.charAt(0).toUpperCase() + status.slice(1).replace('_', ' ');
};

// Combined order type
interface CombinedOrder {
  id: string;
  type: 'shop' | 'financing' | 'education' | 'telco' | 'dlight';
  orderType: string;
  deviceName: string;
  deviceImage: string | null;
  status: string;
  amount: string;
  date: string;
  details: Record<string, unknown>;
}

export default function OrdersPage() {
  const router = useRouter();
  const { isAuthenticated, token } = useStore();
  const [orders, setOrders] = useState<CombinedOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'all' | 'shop' | 'financing' | 'education' | 'telco' | 'dlight'>('all');

  // Handle tab from URL query parameter
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tab = params.get('tab');
    if (tab === 'shop' || tab === 'msme' || tab === 'education' || tab === 'telco' || tab === 'dlight') {
      setActiveTab(tab === 'msme' ? 'financing' : tab as typeof activeTab);
    }
  }, []);

  useEffect(() => {
    if (!isAuthenticated) {
      router.push('/login?redirect=/orders');
      return;
    }

    const fetchAllOrders = async () => {
      try {
        const combinedOrders: CombinedOrder[] = [];

        if (token) {
          // Fetch regular shop orders
          try {
            const shopOrders = await ordersAPI.getAll(token);
            (shopOrders.results || []).forEach((order: Order) => {
              combinedOrders.push({
                id: order.order_id,
                type: 'shop',
                orderType: 'Shop Order',
                deviceName: order.items?.[0]?.product?.name || 'Multiple Items',
                deviceImage: order.items?.[0]?.product?.image || null,
                status: order.status,
                amount: order.total,
                date: order.created_at,
                details: order as unknown as Record<string, unknown>,
              });
            });
          } catch (e) {
            console.error('Error fetching shop orders:', e);
          }

          // Fetch MSME financing applications
          try {
            const msmeApps = await financingAPI.getMSMEApplications(token);
            msmeApps.forEach((app: FinancingApplication) => {
              combinedOrders.push({
                id: app.application_id,
                type: 'financing',
                orderType: 'MSME Financing',
                deviceName: app.product?.name || 'Business Device',
                deviceImage: app.product?.image || null,
                status: app.status,
                amount: app.product?.current_price || '0',
                date: app.created_at,
                details: app as unknown as Record<string, unknown>,
              });
            });
          } catch (e) {
            console.error('Error fetching MSME applications:', e);
          }

          // Fetch Education financing applications
          try {
            const educationApps = await financingAPI.getEducationApplications(token);
            educationApps.forEach((app: FinancingApplication) => {
              const eduDetails = app.education_product_details;
              combinedOrders.push({
                id: app.application_id,
                type: 'education',
                orderType: 'Education Financing',
                deviceName: eduDetails?.name || app.product?.name || 'Education Product',
                deviceImage: eduDetails?.image || app.product?.image || null,
                status: app.status,
                amount: eduDetails?.price || app.product?.current_price || '0',
                date: app.created_at,
                details: app as unknown as Record<string, unknown>,
              });
            });
          } catch (e) {
            console.error('Error fetching education applications:', e);
          }

          // Fetch Telco contract applications
          try {
            const telcoApps = await financingAPI.getTelcoApplications(token);
            telcoApps.forEach((app: FinancingApplication) => {
              combinedOrders.push({
                id: app.application_id,
                type: 'telco',
                orderType: 'Telco Contract',
                deviceName: app.product?.name || 'Telco Bundle',
                deviceImage: app.product?.image || null,
                status: app.status,
                amount: app.product?.current_price || '0',
                date: app.created_at,
                details: app as unknown as Record<string, unknown>,
              });
            });
          } catch (e) {
            console.error('Error fetching telco applications:', e);
          }

          // Fetch D.light applications
          try {
            const dlightApps = await dlightAPI.getMyApplications(token);
            dlightApps.forEach((app: DLightApplication) => {
              combinedOrders.push({
                id: app.application_id,
                type: 'dlight',
                orderType: 'D.light Financing',
                deviceName: app.device?.name || 'D.light Device',
                deviceImage: app.device?.image || null,
                status: app.status,
                amount: app.device?.price || '0',
                date: app.created_at,
                details: app as unknown as Record<string, unknown>,
              });
            });
          } catch (e) {
            console.error('Error fetching D.light applications:', e);
          }
        }

        // Sort by date (newest first)
        combinedOrders.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
        setOrders(combinedOrders);
      } catch (error) {
        console.error('Error fetching orders:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchAllOrders();
  }, [isAuthenticated, token, router]);

  const filteredOrders = activeTab === 'all'
    ? orders 
    : orders.filter(o => o.type === activeTab);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="animate-pulse space-y-4">
            <div className="h-6 bg-gray-200 rounded w-32" />
            <div className="h-8 bg-gray-200 rounded w-48" />
            <div className="space-y-4">
              {[1, 2].map(i => (
                <div key={i} className="bg-white rounded-2xl p-6">
                  <div className="h-4 bg-gray-200 rounded w-1/4 mb-4" />
                  <div className="h-20 bg-gray-200 rounded" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Link
          href="/account"
          className="inline-flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-6"
        >
          <ArrowLeftIcon className="w-4 h-4" />
          Back to Account
        </Link>

        <h1 className="text-2xl font-bold text-gray-900 mb-6">My Orders & Applications</h1>

        {/* Tabs */}
        <div className="flex gap-2 mb-6 overflow-x-auto pb-2">
          {[
            { key: 'all', label: 'All' },
            { key: 'shop', label: 'Shop' },
            { key: 'financing', label: 'MSME' },
            { key: 'education', label: 'Education' },
            { key: 'telco', label: 'Telco' },
            { key: 'dlight', label: 'D.light' },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key as typeof activeTab)}
              className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${
                activeTab === tab.key
                  ? 'bg-red-600 text-white'
                  : 'bg-white text-gray-600 hover:bg-gray-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {filteredOrders.length === 0 ? (
          <div className="bg-white rounded-2xl shadow-sm p-8 text-center">
            <ShoppingBagIcon className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <h2 className="text-xl font-medium text-gray-900 mb-2">No orders yet</h2>
            <p className="text-gray-500 mb-6">When you place an order or apply for financing, it will appear here.</p>
            <Link
              href="/shop"
              className="inline-flex items-center gap-2 px-6 py-3 bg-red-600 text-white font-medium rounded-xl hover:bg-red-700 transition-colors"
            >
              Start Shopping
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredOrders.map((order) => (
              <div key={`${order.type}-${order.id}`} className="bg-white rounded-2xl shadow-sm overflow-hidden">
                {/* Order Header */}
                <div className="bg-gray-50 px-6 py-4 border-b border-gray-100">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <div>
                        <p className="text-xs text-gray-500 uppercase tracking-wider">{order.orderType}</p>
                        <p className="font-semibold text-gray-900 text-sm">{order.id.substring(0, 8)}...</p>
                      </div>
                      <div className="hidden sm:block border-l border-gray-200 pl-4">
                        <p className="text-sm text-gray-500">Date</p>
                        <p className="font-medium text-gray-900">
                          {new Date(order.date).toLocaleDateString('en-KE', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric'
                          })}
                        </p>
                      </div>
                    </div>
                    <div className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium ${getStatusColor(order.status)}`}>
                      {getStatusIcon(order.status)}
                      {formatStatus(order.status)}
                    </div>
                  </div>
                </div>

                {/* Order Content */}
                <div className="p-6">
                  <div className="flex gap-4">
                    <div className="w-16 h-16 bg-gray-100 rounded-lg overflow-hidden flex-shrink-0 flex items-center justify-center">
                      {order.deviceImage ? (
                        <Image
                          src={getImageUrl(order.deviceImage) || '/placeholder.png'}
                          alt={order.deviceName}
                          width={64}
                          height={64}
                          className="w-full h-full object-cover"
                        />
                      ) : order.type === 'dlight' ? (
                        <DevicePhoneMobileIcon className="w-8 h-8 text-gray-400" />
                      ) : order.type === 'financing' ? (
                        <BriefcaseIcon className="w-8 h-8 text-gray-400" />
                      ) : order.type === 'education' ? (
                        <AcademicCapIcon className="w-8 h-8 text-gray-400" />
                      ) : order.type === 'telco' ? (
                        <PhoneIcon className="w-8 h-8 text-gray-400" />
                      ) : (
                        <ShoppingBagIcon className="w-8 h-8 text-gray-400" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-gray-900 truncate">{order.deviceName}</p>
                      <p className="text-sm text-gray-500">{order.orderType}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold text-gray-900">
                        Ksh {parseFloat(order.amount).toLocaleString()}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
