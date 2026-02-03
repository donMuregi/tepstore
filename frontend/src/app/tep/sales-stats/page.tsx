'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeftIcon,
  ChartBarIcon,
  CursorArrowRaysIcon,
  ShoppingCartIcon,
  CheckCircleIcon,
  ClockIcon,
  CurrencyDollarIcon,
  LinkIcon,
} from '@heroicons/react/24/outline';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api';

interface SalesStats {
  affiliate_code: string;
  affiliate_clicks: number;
  affiliate_conversions: number;
  total_sales: number;
  total_value: number;
  completed_sales: number;
  pending_sales: number;
}

export default function SalesStatsPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<SalesStats | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const token = localStorage.getItem('tepToken');
    if (!token) {
      router.push('/tep');
      return;
    }
    fetchStats(token);
  }, [router]);

  const fetchStats = async (token: string) => {
    try {
      const res = await fetch(`${API_URL}/tep/sales-stats/`, {
        headers: { 'Authorization': `Token ${token}` },
      });
      
      const data = await res.json();
      if (res.ok && data.success) {
        setStats(data.stats);
      } else {
        setError(data.error || 'Failed to load stats');
      }
    } catch (err) {
      console.error('Error fetching stats:', err);
      setError('Connection error');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-red-500"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-red-600 mb-4">{error}</p>
          <Link href="/tep/dashboard" className="text-red-600 hover:underline">
            Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const conversionRate = stats && stats.affiliate_clicks > 0 
    ? ((stats.total_sales / stats.affiliate_clicks) * 100).toFixed(1)
    : '0';

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-gradient-to-r from-red-500 to-rose-600 text-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <Link 
            href="/tep/dashboard" 
            className="inline-flex items-center text-white/80 hover:text-white mb-4 transition-colors"
          >
            <ArrowLeftIcon className="h-5 w-5 mr-2" />
            Back to Dashboard
          </Link>
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-white/20 rounded-full flex items-center justify-center">
              <ChartBarIcon className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold">Sales Statistics</h1>
              <p className="text-white/80">Track your affiliate performance</p>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Affiliate Link Card */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 mb-8">
          <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <LinkIcon className="w-5 h-5 text-red-600" />
            Your Affiliate Link
          </h2>
          <div className="bg-gray-50 rounded-xl p-4 mb-4">
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={`https://tepstore.africa/?ref=${stats?.affiliate_code || ''}`}
                className="flex-1 px-4 py-3 bg-white border border-gray-200 rounded-lg text-gray-900"
              />
              <button
                onClick={() => {
                  navigator.clipboard.writeText(`https://tepstore.africa/?ref=${stats?.affiliate_code || ''}`);
                  alert('Link copied!');
                }}
                className="px-6 py-3 bg-gradient-to-r from-red-500 to-rose-600 text-white rounded-lg font-medium hover:from-red-600 hover:to-rose-700 transition-colors"
              >
                Copy
              </button>
            </div>
          </div>
          <p className="text-sm text-gray-600">
            Share this link with customers. When they purchase using your link or enter your code <span className="font-mono font-medium text-gray-900">{stats?.affiliate_code}</span> at checkout, the sale is attributed to you.
          </p>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-8">
          <StatCard
            icon={CursorArrowRaysIcon}
            label="Link Clicks"
            value={stats?.affiliate_clicks || 0}
            color="blue"
          />
          <StatCard
            icon={ShoppingCartIcon}
            label="Conversions"
            value={stats?.total_sales || 0}
            color="purple"
          />
          <StatCard
            icon={ChartBarIcon}
            label="Conversion Rate"
            value={`${conversionRate}%`}
            color="orange"
          />
          <StatCard
            icon={CheckCircleIcon}
            label="Total Sales"
            value={stats?.total_sales || 0}
            color="red"
          />
          <StatCard
            icon={ClockIcon}
            label="Pending"
            value={stats?.pending_sales || 0}
            color="gray"
          />
          <StatCard
            icon={CurrencyDollarIcon}
            label="Total Value"
            value={`KES ${(stats?.total_value || 0).toLocaleString()}`}
            color="green"
          />
        </div>

        {/* Info Section */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">How It Works</h2>
          <div className="space-y-4">
            <div className="flex gap-4">
              <div className="w-8 h-8 bg-red-100 text-red-600 rounded-full flex items-center justify-center font-bold text-sm">1</div>
              <div>
                <h3 className="font-medium text-gray-900">Share Your Link</h3>
                <p className="text-sm text-gray-600">Share your affiliate link with potential customers via WhatsApp, social media, or in person.</p>
              </div>
            </div>
            <div className="flex gap-4">
              <div className="w-8 h-8 bg-red-100 text-red-600 rounded-full flex items-center justify-center font-bold text-sm">2</div>
              <div>
                <h3 className="font-medium text-gray-900">Customer Shops</h3>
                <p className="text-sm text-gray-600">When customers visit using your link, they're automatically tracked. They can also enter your code at checkout.</p>
              </div>
            </div>
            <div className="flex gap-4">
              <div className="w-8 h-8 bg-red-100 text-red-600 rounded-full flex items-center justify-center font-bold text-sm">3</div>
              <div>
                <h3 className="font-medium text-gray-900">Earn Commission</h3>
                <p className="text-sm text-gray-600">When the order is completed, you earn commission on the sale!</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ 
  icon: Icon, 
  label, 
  value,
  color 
}: { 
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string | number;
  color: 'blue' | 'purple' | 'orange' | 'red' | 'green' | 'gray';
}) {
  const colors = {
    blue: 'bg-blue-50 text-blue-600',
    purple: 'bg-purple-50 text-purple-600',
    orange: 'bg-orange-50 text-orange-600',
    red: 'bg-red-50 text-red-600',
    green: 'bg-green-50 text-green-600',
    gray: 'bg-gray-50 text-gray-600',
  };

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4">
      <div className={`w-10 h-10 rounded-lg ${colors[color]} flex items-center justify-center mb-3`}>
        <Icon className="w-5 h-5" />
      </div>
      <p className="text-2xl font-bold text-gray-900">{value}</p>
      <p className="text-sm text-gray-500">{label}</p>
    </div>
  );
}
