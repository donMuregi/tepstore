'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ShieldCheckIcon,
  ArrowLeftIcon,
  MagnifyingGlassIcon,
  UserPlusIcon,
  PhoneIcon,
  EnvelopeIcon,
  EyeIcon,
  UserGroupIcon,
  NoSymbolIcon,
  CheckCircleIcon,
} from '@heroicons/react/24/outline';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api';

interface Admin {
  id: number;
  username: string;
  email: string;
  phone: string;
  full_name: string;
  status: string;
  cm_count: number;
  total_network_sales: number;
  created_at: string;
}

interface TepUser {
  role: string;
  username: string;
  email: string;
  tep_id: string;
}

export default function AdminsPage() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<TepUser | null>(null);
  const [admins, setAdmins] = useState<Admin[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  useEffect(() => {
    const userData = localStorage.getItem('tepUser');
    const token = localStorage.getItem('tepToken');
    
    if (!token || !userData) {
      router.push('/tep');
      return;
    }

    const user = JSON.parse(userData);
    if (user.role !== 'super_admin') {
      router.push('/tep/dashboard');
      return;
    }
    
    setCurrentUser(user);
    fetchAdmins(token);
  }, [router]);

  const fetchAdmins = async (token: string) => {
    try {
      const res = await fetch(`${API_URL}/tep/users/?role=admin`, {
        headers: { 'Authorization': `Token ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setAdmins(data.results || data);
      }
    } catch (error) {
      console.error('Error fetching admins:', error);
    } finally {
      setLoading(false);
    }
  };

  const toggleStatus = async (adminId: number, currentStatus: string) => {
    const token = localStorage.getItem('tepToken');
    if (!token) return;

    const newStatus = currentStatus === 'active' ? 'suspended' : 'active';
    
    try {
      const res = await fetch(`${API_URL}/tep/users/${adminId}/`, {
        method: 'PATCH',
        headers: {
          'Authorization': `Token ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status: newStatus }),
      });

      if (res.ok) {
        setAdmins(admins.map(a => a.id === adminId ? { ...a, status: newStatus } : a));
      }
    } catch (error) {
      console.error('Error updating admin:', error);
    }
  };

  const filteredAdmins = admins.filter(admin => {
    const matchesSearch = 
      admin.full_name?.toLowerCase().includes(search.toLowerCase()) ||
      admin.username?.toLowerCase().includes(search.toLowerCase()) ||
      admin.email?.toLowerCase().includes(search.toLowerCase()) ||
      admin.phone?.includes(search);
    
    const matchesStatus = statusFilter === 'all' || admin.status === statusFilter;
    
    return matchesSearch && matchesStatus;
  });

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
        return 'bg-green-100 text-green-700';
      case 'pending_kyc':
        return 'bg-yellow-100 text-yellow-700';
      case 'suspended':
        return 'bg-red-100 text-red-700';
      default:
        return 'bg-gray-100 text-gray-700';
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-red-200 border-t-red-600 rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">Loading admins...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Link href="/tep/dashboard" className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
                <ArrowLeftIcon className="w-5 h-5 text-gray-600" />
              </Link>
              <div>
                <h1 className="text-xl font-bold text-gray-900">Admins</h1>
                <p className="text-sm text-gray-500">{admins.length} admins in the network</p>
              </div>
            </div>
            <Link
              href="/tep/onboard-admin"
              className="flex items-center gap-2 bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg font-medium transition-colors"
            >
              <UserPlusIcon className="w-5 h-5" />
              Add Admin
            </Link>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-200">
            <p className="text-2xl font-bold text-gray-900">{admins.length}</p>
            <p className="text-sm text-gray-500">Total Admins</p>
          </div>
          <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-200">
            <p className="text-2xl font-bold text-gray-900">
              {admins.filter(a => a.status === 'active').length}
            </p>
            <p className="text-sm text-gray-500">Active</p>
          </div>
          <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-200">
            <p className="text-2xl font-bold text-gray-900">
              {admins.reduce((sum, a) => sum + (a.cm_count || 0), 0)}
            </p>
            <p className="text-sm text-gray-500">Total CMs</p>
          </div>
          <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-200">
            <p className="text-2xl font-bold text-gray-900">
              KES {admins.reduce((sum, a) => sum + (a.total_network_sales || 0), 0).toLocaleString()}
            </p>
            <p className="text-sm text-gray-500">Network Sales</p>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-200 mb-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1 relative">
              <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="text"
                placeholder="Search by name, username, email, or phone..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg text-gray-900 bg-white focus:ring-2 focus:ring-red-500 focus:border-red-500"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-lg text-gray-900 bg-white focus:ring-2 focus:ring-red-500 focus:border-red-500"
            >
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="pending_kyc">Pending KYC</option>
              <option value="suspended">Suspended</option>
            </select>
          </div>
        </div>

        {/* Admins List */}
        <div className="space-y-4">
          {filteredAdmins.length === 0 ? (
            <div className="bg-white rounded-xl p-12 text-center shadow-sm border border-gray-200">
              <ShieldCheckIcon className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No Admins Found</h3>
              <p className="text-gray-500 mb-4">
                {search || statusFilter !== 'all' ? 'Try a different search term' : 'Start by adding your first admin'}
              </p>
              {!search && statusFilter === 'all' && (
                <Link
                  href="/tep/onboard-admin"
                  className="inline-flex items-center gap-2 bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg font-medium transition-colors"
                >
                  <UserPlusIcon className="w-5 h-5" />
                  Add Admin
                </Link>
              )}
            </div>
          ) : (
            filteredAdmins.map((admin) => (
              <div
                key={admin.id}
                className="bg-white rounded-xl p-6 shadow-sm border border-gray-200 hover:shadow-md transition-shadow"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 bg-gradient-to-br from-red-500 to-rose-600 rounded-full flex items-center justify-center text-white font-bold text-lg">
                      {admin.full_name?.charAt(0) || admin.username?.charAt(0) || 'A'}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold text-gray-900">{admin.full_name || admin.username}</h3>
                      </div>
                      <p className="text-sm text-gray-500 font-mono">{admin.username}</p>
                      <div className="flex flex-wrap gap-4 mt-2 text-sm text-gray-600">
                        <span className="flex items-center gap-1">
                          <PhoneIcon className="w-4 h-4" />
                          {admin.phone || 'No phone'}
                        </span>
                        <span className="flex items-center gap-1">
                          <EnvelopeIcon className="w-4 h-4" />
                          {admin.email || 'No email'}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-6">
                    <div className="text-center">
                      <p className="text-2xl font-bold text-red-600">{admin.cm_count || 0}</p>
                      <p className="text-xs text-gray-500">CMs</p>
                    </div>
                    <div className="flex gap-2">
                      <Link
                        href={`/tep/users/${admin.id}`}
                        className="flex items-center gap-2 px-3 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-colors"
                      >
                        <EyeIcon className="w-4 h-4" />
                        View
                      </Link>
                      {admin.email !== currentUser?.email && (
                        <button
                          onClick={() => toggleStatus(admin.id, admin.status)}
                          className={`flex items-center gap-2 px-3 py-2 rounded-lg transition-colors ${
                            admin.status === 'active'
                              ? 'bg-red-100 hover:bg-red-200 text-red-700'
                              : 'bg-green-100 hover:bg-green-200 text-green-700'
                          }`}
                        >
                          {admin.status === 'active' ? (
                            <>
                              <NoSymbolIcon className="w-4 h-4" />
                              Suspend
                            </>
                          ) : (
                            <>
                              <CheckCircleIcon className="w-4 h-4" />
                              Activate
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
