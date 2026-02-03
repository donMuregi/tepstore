'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  UsersIcon,
  MagnifyingGlassIcon,
  ArrowLeftIcon,
  UserIcon,
  PhoneIcon,
  EnvelopeIcon,
  CheckCircleIcon,
  XCircleIcon,
  ClockIcon,
  BuildingOfficeIcon,
  IdentificationIcon,
  EllipsisVerticalIcon,
} from '@heroicons/react/24/outline';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api';

interface TepUser {
  id: number;
  tep_id: string;
  role: string;
  role_display: string;
  status: string;
  status_display: string;
  full_name: string;
  email: string;
  phone: string;
  parent_tep_id: string | null;
  root_tep_id: string | null;
  is_agency: boolean;
  agency_name: string;
  agent_count: number;
  created_at: string;
}

export default function TepUsersPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState<TepUser[]>([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [currentUserTepId, setCurrentUserTepId] = useState<string>('');

  useEffect(() => {
    const token = localStorage.getItem('tepToken');
    const userData = localStorage.getItem('tepUser');
    if (!token) {
      router.push('/tep');
      return;
    }
    if (userData) {
      const user = JSON.parse(userData);
      setCurrentUserTepId(user.tep_id || '');
    }
    fetchUsers(token);
  }, [router]);

  const fetchUsers = async (token: string) => {
    try {
      const res = await fetch(`${API_URL}/tep/users/`, {
        headers: { 'Authorization': `Token ${token}` },
      });
      const data = await res.json();
      setUsers(data.results || data || []);
    } catch (error) {
      console.error('Error fetching users:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSuspend = async (userId: number) => {
    if (!confirm('Are you sure you want to suspend this user?')) return;
    const token = localStorage.getItem('tepToken');
    if (!token) return;

    try {
      const res = await fetch(`${API_URL}/tep/users/${userId}/suspend/`, {
        method: 'POST',
        headers: { 'Authorization': `Token ${token}` },
      });
      if (res.ok) {
        fetchUsers(token);
      }
    } catch (error) {
      alert('Error suspending user');
    }
  };

  const handleReactivate = async (userId: number) => {
    const token = localStorage.getItem('tepToken');
    if (!token) return;

    try {
      const res = await fetch(`${API_URL}/tep/users/${userId}/reactivate/`, {
        method: 'POST',
        headers: { 'Authorization': `Token ${token}` },
      });
      if (res.ok) {
        fetchUsers(token);
      }
    } catch (error) {
      alert('Error reactivating user');
    }
  };

  const filteredUsers = users.filter((u) => {
    const matchesSearch =
      u.full_name.toLowerCase().includes(search.toLowerCase()) ||
      u.tep_id.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase()) ||
      u.phone.includes(search);
    const matchesRole = roleFilter === 'all' || u.role === roleFilter;
    const matchesStatus = statusFilter === 'all' || u.status === statusFilter;
    return matchesSearch && matchesRole && matchesStatus;
  });

  const roleColors: { [key: string]: string } = {
    super_admin: 'bg-red-100 text-red-700',
    admin: 'bg-red-100 text-red-700',
    community_manager: 'bg-red-100 text-red-700',
    team_leader: 'bg-orange-100 text-orange-700',
    agent: 'bg-gray-100 text-gray-700',
  };

  const statusColors: { [key: string]: string } = {
    active: 'bg-green-100 text-green-700',
    pending_kyc: 'bg-yellow-100 text-yellow-700',
    suspended: 'bg-red-100 text-red-700',
    deactivated: 'bg-gray-100 text-gray-700',
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-red-200 border-t-red-600 rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex items-center gap-4">
            <Link href="/tep/dashboard" className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
              <ArrowLeftIcon className="w-5 h-5 text-gray-600" />
            </Link>
            <div className="py-2">
              <h1 className="text-xl font-bold text-gray-900">TEP Users</h1>
              <p className="text-sm text-gray-500">{users.length} users in your network</p>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-8">
        {/* Filters */}
        <div className="bg-white rounded-xl border border-gray-200 p-4 mb-6">
          <div className="flex flex-col md:flex-row gap-4">
            {/* Search */}
            <div className="flex-1 relative">
              <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name, TEP ID, email, or phone..."
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg text-gray-900 bg-white focus:ring-2 focus:ring-red-500 focus:border-red-500"
              />
            </div>

            {/* Role Filter */}
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-lg text-gray-900 bg-white focus:ring-2 focus:ring-red-500 focus:border-red-500"
            >
              <option value="all">All Roles</option>
              <option value="super_admin">Super Admin</option>
              <option value="admin">Admin</option>
              <option value="community_manager">Community Manager</option>
              <option value="team_leader">Team Leader</option>
              <option value="agent">Agent</option>
            </select>

            {/* Status Filter */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-lg text-gray-900 bg-white focus:ring-2 focus:ring-red-500 focus:border-red-500"
            >
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="pending_kyc">Pending KYC</option>
              <option value="suspended">Suspended</option>
              <option value="deactivated">Deactivated</option>
            </select>
          </div>
        </div>

        {/* Users Table */}
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">User</th>
                  <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">TEP ID</th>
                  <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">Role</th>
                  <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                  <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">Parent</th>
                  <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">Joined</th>
                  <th className="text-right px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center">
                      <UsersIcon className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                      <p className="text-gray-500">No users found</p>
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((user) => (
                    <tr key={user.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-gray-100 rounded-full flex items-center justify-center">
                            {user.is_agency ? (
                              <BuildingOfficeIcon className="w-5 h-5 text-gray-500" />
                            ) : (
                              <UserIcon className="w-5 h-5 text-gray-500" />
                            )}
                          </div>
                          <div>
                            <p className="font-medium text-gray-900">{user.full_name}</p>
                            <p className="text-sm text-gray-500">{user.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <code className="text-sm text-gray-900 bg-gray-100 px-2 py-1 rounded">{user.tep_id}</code>
                      </td>
                      <td className="px-6 py-4">
                        <span className="text-sm text-gray-900">
                          {user.role_display}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span className="text-sm text-gray-900">
                          {user.status_display}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        {user.parent_tep_id ? (
                          <code className="text-xs bg-gray-100 text-gray-900 px-2 py-1 rounded">{user.parent_tep_id}</code>
                        ) : (
                          <span className="text-gray-400">—</span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-500">
                        {new Date(user.created_at).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {user.status === 'active' && user.role !== 'super_admin' && user.tep_id !== currentUserTepId && (
                            <button
                              onClick={() => handleSuspend(user.id)}
                              className="text-red-600 hover:text-red-700 text-sm font-medium"
                            >
                              Suspend
                            </button>
                          )}
                          {user.status === 'suspended' && (
                            <button
                              onClick={() => handleReactivate(user.id)}
                              className="text-red-600 hover:text-red-700 text-sm font-medium"
                            >
                              Reactivate
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
