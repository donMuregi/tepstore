'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  UsersIcon,
  ArrowLeftIcon,
  MagnifyingGlassIcon,
  UserPlusIcon,
  ChartBarIcon,
  PhoneIcon,
  EnvelopeIcon,
  EyeIcon,
  UserGroupIcon,
} from '@heroicons/react/24/outline';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api';

interface TeamLeader {
  id: number;
  username: string;
  email: string;
  phone: string;
  full_name: string;
  status: string;
  agent_count: number;
  total_sales: number;
  created_at: string;
}

interface TepUser {
  role: string;
  username: string;
}

export default function TeamLeadersPage() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<TepUser | null>(null);
  const [teamLeaders, setTeamLeaders] = useState<TeamLeader[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    const userData = localStorage.getItem('tepUser');
    const token = localStorage.getItem('tepToken');
    
    if (!token || !userData) {
      router.push('/tep');
      return;
    }

    const user = JSON.parse(userData);
    if (!['super_admin', 'admin', 'community_manager'].includes(user.role)) {
      router.push('/tep/dashboard');
      return;
    }
    
    setCurrentUser(user);
    fetchTeamLeaders(token);
  }, [router]);

  const fetchTeamLeaders = async (token: string) => {
    try {
      const res = await fetch(`${API_URL}/tep/users/?role=team_leader`, {
        headers: { 'Authorization': `Token ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setTeamLeaders(data.results || data);
      }
    } catch (error) {
      console.error('Error fetching team leaders:', error);
    } finally {
      setLoading(false);
    }
  };

  const filteredTeamLeaders = teamLeaders.filter(tl =>
    tl.full_name?.toLowerCase().includes(search.toLowerCase()) ||
    tl.username?.toLowerCase().includes(search.toLowerCase()) ||
    tl.email?.toLowerCase().includes(search.toLowerCase()) ||
    tl.phone?.includes(search)
  );

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
        return 'bg-red-100 text-red-700';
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
          <p className="text-gray-600">Loading team leaders...</p>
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
                <h1 className="text-xl font-bold text-gray-900">Team Leaders</h1>
                <p className="text-sm text-gray-500">{teamLeaders.length} team leaders in your network</p>
              </div>
            </div>
            {currentUser?.role === 'community_manager' && (
              <Link
                href="/tep/onboard-tl"
                className="flex items-center gap-2 bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg font-medium transition-colors"
              >
                <UserPlusIcon className="w-5 h-5" />
                Add Team Leader
              </Link>
            )}
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-200">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center">
                <UsersIcon className="w-5 h-5 text-red-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">{teamLeaders.length}</p>
                <p className="text-sm text-gray-500">Total TLs</p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-200">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center">
                <ChartBarIcon className="w-5 h-5 text-red-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">
                  {teamLeaders.filter(t => t.status === 'active').length}
                </p>
                <p className="text-sm text-gray-500">Active</p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-200">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center">
                <UserGroupIcon className="w-5 h-5 text-red-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">
                  {teamLeaders.reduce((sum, t) => sum + (t.agent_count || 0), 0)}
                </p>
                <p className="text-sm text-gray-500">Total Agents</p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-200">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center">
                <ChartBarIcon className="w-5 h-5 text-red-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">
                  KES {teamLeaders.reduce((sum, t) => sum + (t.total_sales || 0), 0).toLocaleString()}
                </p>
                <p className="text-sm text-gray-500">Total Sales</p>
              </div>
            </div>
          </div>
        </div>

        {/* Search */}
        <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-200 mb-6">
          <div className="relative">
            <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              placeholder="Search by name, username, email, or phone..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-red-500"
            />
          </div>
        </div>

        {/* Team Leaders List */}
        <div className="space-y-4">
          {filteredTeamLeaders.length === 0 ? (
            <div className="bg-white rounded-xl p-12 text-center shadow-sm border border-gray-200">
              <UsersIcon className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No Team Leaders Found</h3>
              <p className="text-gray-500 mb-4">
                {search ? 'Try a different search term' : 'Start by adding your first team leader'}
              </p>
              {currentUser?.role === 'community_manager' && !search && (
                <Link
                  href="/tep/onboard-tl"
                  className="inline-flex items-center gap-2 bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg font-medium transition-colors"
                >
                  <UserPlusIcon className="w-5 h-5" />
                  Add Team Leader
                </Link>
              )}
            </div>
          ) : (
            filteredTeamLeaders.map((tl) => (
              <div
                key={tl.id}
                className="bg-white rounded-xl p-6 shadow-sm border border-gray-200 hover:shadow-md transition-shadow"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 bg-gradient-to-br from-red-500 to-rose-600 rounded-full flex items-center justify-center text-white font-bold text-lg">
                      {tl.full_name?.charAt(0) || tl.username?.charAt(0) || 'T'}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold text-gray-900">{tl.full_name || tl.username}</h3>
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${getStatusColor(tl.status)}`}>
                          {tl.status?.replace('_', ' ')}
                        </span>
                      </div>
                      <p className="text-sm text-gray-500 font-mono">{tl.username}</p>
                      <div className="flex flex-wrap gap-4 mt-2 text-sm text-gray-600">
                        <span className="flex items-center gap-1">
                          <PhoneIcon className="w-4 h-4" />
                          {tl.phone || 'No phone'}
                        </span>
                        <span className="flex items-center gap-1">
                          <EnvelopeIcon className="w-4 h-4" />
                          {tl.email || 'No email'}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-6">
                    <div className="text-center">
                      <p className="text-2xl font-bold text-red-600">{tl.agent_count || 0}</p>
                      <p className="text-xs text-gray-500">Agents</p>
                    </div>
                    <div className="text-center">
                      <p className="text-xl font-bold text-gray-900">KES {(tl.total_sales || 0).toLocaleString()}</p>
                      <p className="text-xs text-gray-500">Total Sales</p>
                    </div>
                    <Link
                      href={`/tep/users/${tl.id}`}
                      className="flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-colors"
                    >
                      <EyeIcon className="w-5 h-5" />
                      View
                    </Link>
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
