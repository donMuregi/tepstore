'use client';

import { useState, useEffect, use } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeftIcon,
  UserCircleIcon,
  PhoneIcon,
  EnvelopeIcon,
  MapPinIcon,
  IdentificationIcon,
  CalendarDaysIcon,
  BuildingOfficeIcon,
  UserGroupIcon,
  ChartBarIcon,
  DocumentCheckIcon,
  NoSymbolIcon,
  CheckCircleIcon,
  ClockIcon,
} from '@heroicons/react/24/outline';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api';

interface TepUserDetail {
  id: number;
  tep_id: string;
  username: string;
  email: string;
  phone: string;
  full_name: string;
  role: string;
  role_display: string;
  status: string;
  status_display: string;
  parent_tep_id: string | null;
  root_tep_id: string | null;
  is_agency: boolean;
  agency_name: string;
  max_agents: number;
  agent_count: number;
  remaining_invites: number;
  is_kiosk_mode: boolean;
  affiliate_code: string | null;
  county: string;
  constituency: string;
  ward: string;
  area: string;
  created_at: string;
}

interface CurrentUser {
  role: string;
  tep_id: string;
  email: string;
}

export default function UserDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [user, setUser] = useState<TepUserDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    const userData = localStorage.getItem('tepUser');
    const token = localStorage.getItem('tepToken');
    
    if (!token || !userData) {
      router.push('/tep');
      return;
    }

    const parsed = JSON.parse(userData);
    setCurrentUser(parsed);
    fetchUser(token);
  }, [router, resolvedParams.id]);

  const fetchUser = async (token: string) => {
    try {
      const res = await fetch(`${API_URL}/tep/users/${resolvedParams.id}/`, {
        headers: { 'Authorization': `Token ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setUser(data);
      } else {
        router.push('/tep/users');
      }
    } catch (error) {
      console.error('Error fetching user:', error);
      router.push('/tep/users');
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = async (newStatus: string) => {
    if (!user) return;
    
    // Prevent self-suspension
    if (user.tep_id === currentUser?.tep_id) {
      alert('You cannot change your own status');
      return;
    }
    
    setUpdating(true);
    const token = localStorage.getItem('tepToken');
    
    try {
      const res = await fetch(`${API_URL}/tep/users/${user.id}/`, {
        method: 'PATCH',
        headers: {
          'Authorization': `Token ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ status: newStatus })
      });

      if (res.ok) {
        const updated = await res.json();
        setUser(updated);
        alert(`User ${newStatus === 'suspended' ? 'suspended' : 'activated'} successfully`);
      } else {
        const data = await res.json();
        alert(data.detail || data.error || 'Failed to update status');
      }
    } catch (error) {
      console.error('Error updating status:', error);
      alert('Failed to update status');
    } finally {
      setUpdating(false);
    }
  };

  const handleToggleKiosk = async () => {
    if (!user || user.role !== 'agent') return;
    
    setUpdating(true);
    const token = localStorage.getItem('tepToken');
    
    try {
      const res = await fetch(`${API_URL}/tep/users/${user.id}/toggle_kiosk/`, {
        method: 'POST',
        headers: {
          'Authorization': `Token ${token}`,
          'Content-Type': 'application/json'
        }
      });

      const data = await res.json();
      if (res.ok) {
        setUser({ ...user, is_kiosk_mode: data.is_kiosk_mode });
      } else {
        alert(data.error || 'Failed to toggle kiosk mode');
      }
    } catch (error) {
      console.error('Error toggling kiosk mode:', error);
      alert('Failed to toggle kiosk mode');
    } finally {
      setUpdating(false);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-KE', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getRoleColor = (role: string) => {
    const colors: Record<string, string> = {
      super_admin: 'text-red-600',
      admin: 'text-orange-600',
      community_manager: 'text-purple-600',
      team_leader: 'text-blue-600',
      agent: 'text-green-600',
    };
    return colors[role] || 'text-gray-600';
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-red-500"></div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-600 mb-4">User not found</p>
          <Link href="/tep/users" className="text-red-600 hover:text-red-700">
            Back to Users
          </Link>
        </div>
      </div>
    );
  }

  const canChangeStatus = currentUser && 
    (currentUser.role === 'super_admin' || currentUser.role === 'admin') &&
    user.tep_id !== currentUser.tep_id;

  // ONLY Community Managers can toggle kiosk mode
  const canToggleKiosk = currentUser && 
    user.role === 'agent' &&
    currentUser.role === 'community_manager';

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-gradient-to-r from-red-500 to-rose-600 text-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <Link 
            href="/tep/users" 
            className="inline-flex items-center text-white/80 hover:text-white mb-4 transition-colors"
          >
            <ArrowLeftIcon className="h-5 w-5 mr-2" />
            Back to Users
          </Link>
          
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <div className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center">
                <UserCircleIcon className="h-10 w-10" />
              </div>
              <div>
                <h1 className="text-2xl font-bold">{user.full_name}</h1>
                <p className="text-white/80">{user.tep_id}</p>
              </div>
            </div>
            
            <div className="text-right">
              <p className={`text-lg font-semibold ${getRoleColor(user.role).replace('text-', 'text-white/')}`}>
                {user.role_display}
              </p>
              <p className="text-white/80">{user.status_display}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Info */}
          <div className="lg:col-span-2 space-y-6">
            {/* Contact Information */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Contact Information</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="flex items-center space-x-3">
                  <EnvelopeIcon className="h-5 w-5 text-gray-400" />
                  <div>
                    <p className="text-sm text-gray-500">Email</p>
                    <p className="text-gray-900">{user.email}</p>
                  </div>
                </div>
                <div className="flex items-center space-x-3">
                  <PhoneIcon className="h-5 w-5 text-gray-400" />
                  <div>
                    <p className="text-sm text-gray-500">Phone</p>
                    <p className="text-gray-900">{user.phone || 'Not provided'}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Location */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Location</h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div>
                  <p className="text-sm text-gray-500">County</p>
                  <p className="text-gray-900">{user.county || '-'}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Constituency</p>
                  <p className="text-gray-900">{user.constituency || '-'}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Ward</p>
                  <p className="text-gray-900">{user.ward || '-'}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Area</p>
                  <p className="text-gray-900">{user.area || '-'}</p>
                </div>
              </div>
            </div>

            {/* Hierarchy */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Hierarchy</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-gray-500">Parent TEP ID</p>
                  <p className="text-gray-900 font-mono">{user.parent_tep_id || '-'}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Root TEP ID</p>
                  <p className="text-gray-900 font-mono">{user.root_tep_id || '-'}</p>
                </div>
              </div>
            </div>

            {/* Agency Info (if applicable) */}
            {user.is_agency && (
              <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
                <h2 className="text-lg font-semibold text-gray-900 mb-4">Agency Information</h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <p className="text-sm text-gray-500">Agency Name</p>
                    <p className="text-gray-900">{user.agency_name}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-500">Agent Count</p>
                    <p className="text-gray-900">{user.agent_count} / {user.max_agents}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-500">Remaining Invites</p>
                    <p className="text-gray-900">{user.remaining_invites}</p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Status Card */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Account Status</h2>
              
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-gray-600">Current Status</span>
                  <span className="font-medium text-gray-900">{user.status_display}</span>
                </div>
                
                <div className="flex items-center justify-between">
                  <span className="text-gray-600">Role</span>
                  <span className={`font-medium ${getRoleColor(user.role)}`}>{user.role_display}</span>
                </div>
                
                <div className="flex items-center justify-between">
                  <span className="text-gray-600">Joined</span>
                  <span className="text-sm text-gray-900">{formatDate(user.created_at)}</span>
                </div>

                {/* Status Actions */}
                {canChangeStatus && (
                  <div className="pt-4 border-t border-gray-100">
                    {user.status === 'active' ? (
                      <button
                        onClick={() => handleStatusChange('suspended')}
                        disabled={updating}
                        className="w-full flex items-center justify-center px-4 py-2 bg-red-100 text-red-700 rounded-lg hover:bg-red-200 transition-colors disabled:opacity-50"
                      >
                        <NoSymbolIcon className="h-5 w-5 mr-2" />
                        {updating ? 'Updating...' : 'Suspend User'}
                      </button>
                    ) : (
                      <button
                        onClick={() => handleStatusChange('active')}
                        disabled={updating}
                        className="w-full flex items-center justify-center px-4 py-2 bg-green-100 text-green-700 rounded-lg hover:bg-green-200 transition-colors disabled:opacity-50"
                      >
                        <CheckCircleIcon className="h-5 w-5 mr-2" />
                        {updating ? 'Updating...' : 'Activate User'}
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Quick Stats */}
            {user.role === 'team_leader' && (
              <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
                <h2 className="text-lg font-semibold text-gray-900 mb-4">Team Stats</h2>
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-gray-600">Agents</span>
                    <span className="font-semibold text-gray-900">{user.agent_count}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-gray-600">Remaining Invites</span>
                    <span className="font-semibold text-gray-900">{user.remaining_invites}</span>
                  </div>
                </div>
              </div>
            )}

            {/* Kiosk Mode (for agents only) */}
            {user.role === 'agent' && canToggleKiosk && (
              <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
                <h2 className="text-lg font-semibold text-gray-900 mb-4">Kiosk Mode</h2>
                <p className="text-sm text-gray-600 mb-4">
                  When enabled, this agent's portal becomes a customer-facing kiosk for product browsing and lead capture.
                </p>
                <div className="flex items-center justify-between mb-4">
                  <span className="text-gray-600">Status</span>
                  <span className={`font-medium ${user.is_kiosk_mode ? 'text-red-600' : 'text-gray-500'}`}>
                    {user.is_kiosk_mode ? 'Enabled' : 'Disabled'}
                  </span>
                </div>
                <button
                  onClick={handleToggleKiosk}
                  disabled={updating}
                  className={`w-full py-2 px-4 rounded-lg font-medium transition-colors disabled:opacity-50 ${
                    user.is_kiosk_mode
                      ? 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                      : 'bg-gradient-to-r from-red-500 to-rose-600 text-white hover:from-red-600 hover:to-rose-700'
                  }`}
                >
                  {updating ? 'Updating...' : user.is_kiosk_mode ? 'Disable Kiosk Mode' : 'Enable Kiosk Mode'}
                </button>
              </div>
            )}

            {/* Affiliate Code (for agents only) */}
            {user.role === 'agent' && user.affiliate_code && (
              <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
                <h2 className="text-lg font-semibold text-gray-900 mb-4">Affiliate Info</h2>
                <div className="space-y-3">
                  <div>
                    <p className="text-sm text-gray-500 mb-1">Affiliate Code</p>
                    <p className="font-mono text-gray-900 bg-gray-50 px-3 py-2 rounded-lg">{user.affiliate_code}</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
