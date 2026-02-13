'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  UserGroupIcon,
  UserPlusIcon,
  DocumentCheckIcon,
  ChartBarIcon,
  CurrencyDollarIcon,
  ExclamationTriangleIcon,
  ArrowRightOnRectangleIcon,
  ClipboardDocumentListIcon,
  LinkIcon,
  BellAlertIcon,
  Cog6ToothIcon,
  HomeIcon,
  UsersIcon,
  BuildingOfficeIcon,
  IdentificationIcon,
  ArrowTrendingUpIcon,
  CheckCircleIcon,
  ClockIcon,
  XCircleIcon,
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
  passport_photo: string | null;
  parent_tep_id: string | null;
  root_tep_id: string | null;
  is_agency: boolean;
  agency_name: string;
  max_agents: number;
  agent_count: number;
  remaining_invites: number;
  can_invite_more_agents: boolean;
  is_kiosk_mode: boolean;
  affiliate_code: string | null;
  created_at: string;
}

interface DashboardStats {
  total_team_leaders?: number;
  active_team_leaders?: number;
  total_agents?: number;
  active_agents?: number;
  pending_kyc_count?: number;
  total_leads?: number;
  closed_leads?: number;
  total_revenue?: number;
  open_escalations?: number;
  remaining_invite_slots?: number;
  active_invite_links?: number;
  team_revenue?: number;
  new_leads?: number;
  closed_won?: number;
  closed_lost?: number;
  total_earnings?: number;
  available_balance?: number;
  pending_balance?: number;
  total_community_managers?: number;
  // Network-wide sales stats for admin
  total_sales?: number;
  pending_sales?: number;
  completed_sales?: number;
  total_sales_value?: number;
  pending_sales_value?: number;
  closed_won_leads?: number;
  leads_value?: number;
}

interface SalesStats {
  affiliate_code: string;
  affiliate_clicks: number;
  affiliate_conversions: number;
  total_sales: number;
  total_value: number;
  completed_sales: number;
  pending_sales: number;
}

export default function TepDashboard() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<TepUser | null>(null);
  const [stats, setStats] = useState<DashboardStats>({});
  const [salesStats, setSalesStats] = useState<SalesStats | null>(null);
  const [role, setRole] = useState('');

  useEffect(() => {
    const token = localStorage.getItem('tepToken');
    if (!token) {
      router.push('/tep');
      return;
    }
    fetchDashboard(token);
  }, [router]);

  const fetchDashboard = async (token: string) => {
    try {
      const res = await fetch(`${API_URL}/tep/dashboard/`, {
        headers: { 'Authorization': `Token ${token}` },
      });

      if (!res.ok) {
        localStorage.removeItem('tepToken');
        localStorage.removeItem('tepUser');
        router.push('/tep');
        return;
      }

      const data = await res.json();
      if (data.success) {
        setUser(data.user);
        setStats(data.stats);
        setRole(data.role);
        
        // Redirect agents in kiosk mode to kiosk interface
        if (data.user.role === 'agent' && data.user.is_kiosk_mode) {
          router.push('/tep/kiosk');
          return;
        }
        
        // Fetch sales stats for agents
        if (data.user.role === 'agent') {
          fetchSalesStats(token);
        }
      }
    } catch (error) {
      console.error('Dashboard error:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchSalesStats = async (token: string) => {
    try {
      const res = await fetch(`${API_URL}/tep/sales-stats/`, {
        headers: { 'Authorization': `Token ${token}` },
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSalesStats(data.stats);
      }
    } catch (err) {
      console.error('Error fetching sales stats:', err);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('tepToken');
    localStorage.removeItem('tepUser');
    router.push('/tep');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-red-200 border-t-red-600 rounded-full animate-spin mx-auto mb-4" />
          <p className="text-gray-600">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  const roleColors: { [key: string]: string } = {
    super_admin: 'bg-red-100 text-red-700 border-purple-200',
    admin: 'bg-red-100 text-red-700 border-blue-200',
    community_manager: 'bg-red-100 text-red-700 border-red-200',
    team_leader: 'bg-orange-100 text-orange-700 border-orange-200',
    agent: 'bg-gray-100 text-gray-700 border-gray-200',
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Top Navigation */}
      <nav className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-3 py-2">
                <img src="/tepstore-logo.png" alt="TEP Digital" className="h-8 w-auto" />
                <span className="text-xl font-bold text-gray-900">TEP Portal</span>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <span className="text-sm text-gray-600">
                <span className="font-medium text-gray-900">{user?.tep_id}</span>
              </span>
              <button
                onClick={handleLogout}
                className="flex items-center gap-2 text-gray-600 hover:text-red-600 transition-colors"
              >
                <ArrowRightOnRectangleIcon className="w-5 h-5" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          </div>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Welcome Section */}
        <div className="bg-gradient-to-r from-red-600 to-rose-600 rounded-2xl p-6 mb-8 text-white">
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <h1 className="text-2xl font-bold">Welcome, {user?.full_name}!</h1>
                {role === 'agent' && (
                  <span className="inline-flex items-center gap-1 bg-white/20 backdrop-blur-sm px-2 py-0.5 rounded-full text-xs font-medium">
                    <svg className="w-3 h-3 text-green-300" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                    </svg>
                    Verified TEP Agent
                  </span>
                )}
              </div>
              <p className="text-red-100">
                {user?.is_agency ? `Agency: ${user.agency_name}` : user?.role_display} • {user?.tep_id}
              </p>
            </div>
            {user?.passport_photo && (
              <img
                src={user.passport_photo.startsWith('http') ? user.passport_photo : `${API_URL.replace('/api', '')}${user.passport_photo}`}
                alt={user.full_name}
                className="w-16 h-16 rounded-full object-cover border-2 border-white/50 shadow-lg"
              />
            )}
          </div>
          <div className="mt-4 flex flex-wrap gap-3">
              {role === 'team_leader' && (
                <Link
                  href="/tep/invites"
                  className="bg-white/20 hover:bg-white/30 px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2"
                >
                  <LinkIcon className="w-4 h-4" />
                  Manage Invites
                </Link>
              )}
              {role === 'community_manager' && (
                <Link
                  href="/tep/kyc"
                  className="bg-white/20 hover:bg-white/30 px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2"
                >
                  <DocumentCheckIcon className="w-4 h-4" />
                  Review KYC ({stats.pending_kyc_count || 0})
                </Link>
              )}
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {role === 'super_admin' || role === 'admin' ? (
            <>
              <StatCard icon={BuildingOfficeIcon} label="Community Managers" value={stats.total_community_managers || 0} color="purple" />
              <StatCard icon={UsersIcon} label="Team Leaders" value={stats.total_team_leaders || 0} color="blue" />
              <StatCard icon={UserGroupIcon} label="Total Agents" value={stats.total_agents || 0} color="red" />
              <StatCard icon={DocumentCheckIcon} label="Pending KYC" value={stats.pending_kyc_count || 0} color="orange" />
            </>
          ) : role === 'community_manager' ? (
            <>
              <StatCard icon={UsersIcon} label="Team Leaders" value={stats.total_team_leaders || 0} subValue={`${stats.active_team_leaders || 0} active`} color="blue" />
              <StatCard icon={UserGroupIcon} label="Total Agents" value={stats.total_agents || 0} subValue={`${stats.active_agents || 0} active`} color="red" />
              <StatCard icon={DocumentCheckIcon} label="Pending KYC" value={stats.pending_kyc_count || 0} color="orange" />
              <StatCard icon={ExclamationTriangleIcon} label="Open Escalations" value={stats.open_escalations || 0} color="red" />
            </>
          ) : role === 'team_leader' ? (
            <>
              <StatCard icon={UserGroupIcon} label="My Agents" value={stats.total_agents || 0} subValue={`${stats.active_agents || 0} active`} color="red" />
              <StatCard icon={LinkIcon} label="Invite Slots" value={stats.remaining_invite_slots || 0} subValue={`${stats.active_invite_links || 0} active links`} color="blue" />
              <StatCard icon={ExclamationTriangleIcon} label="Open Escalations" value={stats.open_escalations || 0} color="yellow" />
            </>
          ) : (
            <>
              <StatCard icon={ClipboardDocumentListIcon} label="Link Clicks" value={salesStats?.affiliate_clicks || 0} color="blue" />
              <StatCard icon={CheckCircleIcon} label="Conversions" value={salesStats?.total_sales || 0} color="red" />
              <StatCard icon={ClockIcon} label="Pending" value={salesStats?.pending_sales || 0} color="orange" />
              <StatCard icon={CurrencyDollarIcon} label="Total Value" value={`KES ${(salesStats?.total_value || 0).toLocaleString()}`} color="green" />
            </>
          )}
        </div>

        {/* Team Sales Stats for Team Leader */}
        {role === 'team_leader' && (
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-8">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Team Overview</h3>
            <div className="grid grid-cols-3 gap-4">
              <div className="bg-green-50 rounded-lg p-4">
                <p className="text-sm text-gray-600 mb-1">Team Sales</p>
                <p className="text-2xl font-bold text-green-600">{stats.total_sales || 0}</p>
              </div>
              <div className="bg-orange-50 rounded-lg p-4">
                <p className="text-sm text-gray-600 mb-1">Pending Sales</p>
                <p className="text-2xl font-bold text-orange-600">{stats.pending_sales || 0}</p>
              </div>
              <div className="bg-blue-50 rounded-lg p-4">
                <p className="text-sm text-gray-600 mb-1">Sales Value</p>
                <p className="text-2xl font-bold text-blue-600">KES {(stats.total_sales_value || 0).toLocaleString()}</p>
              </div>
            </div>
          </div>
        )}

        {/* Network Stats for Admin */}
        {(role === 'super_admin' || role === 'admin') && (
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-8">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Network Sales Overview</h3>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
              <div className="bg-blue-50 rounded-lg p-4">
                <p className="text-sm text-gray-600 mb-1">Total Sales</p>
                <p className="text-2xl font-bold text-blue-600">{stats.total_sales || 0}</p>
              </div>
              <div className="bg-yellow-50 rounded-lg p-4">
                <p className="text-sm text-gray-600 mb-1">Pending Sales</p>
                <p className="text-2xl font-bold text-yellow-600">{stats.pending_sales || 0}</p>
              </div>
              <div className="bg-green-50 rounded-lg p-4">
                <p className="text-sm text-gray-600 mb-1">Completed Sales</p>
                <p className="text-2xl font-bold text-green-600">{stats.completed_sales || 0}</p>
              </div>
              <div className="bg-purple-50 rounded-lg p-4">
                <p className="text-sm text-gray-600 mb-1">Total Leads</p>
                <p className="text-2xl font-bold text-purple-600">{stats.total_leads || 0}</p>
                <p className="text-xs text-gray-500">{stats.closed_won_leads || 0} closed won</p>
              </div>
              <div className="bg-red-50 rounded-lg p-4">
                <p className="text-sm text-gray-600 mb-1">Total Value</p>
                <p className="text-2xl font-bold text-red-600">KES {(stats.total_sales_value || 0).toLocaleString()}</p>
                <p className="text-xs text-gray-500">KES {(stats.pending_sales_value || 0).toLocaleString()} pending</p>
              </div>
            </div>
          </div>
        )}

        {/* Quick Actions */}
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
          {/* Role-specific quick actions */}
          {role === 'super_admin' && (
            <>
              <QuickActionCard
                href="/tep/admins"
                icon={IdentificationIcon}
                title="Manage Admins"
                description="View and onboard admins"
                color="purple"
              />
              <QuickActionCard
                href="/tep/users"
                icon={UsersIcon}
                title="Manage Users"
                description="View and manage all TEP users"
                color="blue"
              />
              <QuickActionCard
                href="/tep/kyc"
                icon={DocumentCheckIcon}
                title="KYC Submissions"
                description="View all KYC submissions"
                color="orange"
              />
              <QuickActionCard
                href="/tep/activity"
                icon={ClipboardDocumentListIcon}
                title="Activity Logs"
                description="View system-wide activity"
                color="red"
              />
            </>
          )}

          {role === 'admin' && (
            <>
              <QuickActionCard
                href="/tep/community-managers"
                icon={BuildingOfficeIcon}
                title="Community Managers"
                description="View and onboard CMs"
                color="purple"
              />
              <QuickActionCard
                href="/tep/users"
                icon={UsersIcon}
                title="Manage Users"
                description="View and manage all TEP users"
                color="blue"
              />
              <QuickActionCard
                href="/tep/kyc"
                icon={DocumentCheckIcon}
                title="KYC Submissions"
                description="View all KYC submissions"
                color="orange"
              />
              <QuickActionCard
                href="/tep/activity"
                icon={ClipboardDocumentListIcon}
                title="Activity Logs"
                description="View system-wide activity"
                color="red"
              />
            </>
          )}

          {role === 'community_manager' && (
            <>
              <QuickActionCard
                href="/tep/users"
                icon={UsersIcon}
                title="All My Users"
                description="View all users in your network"
                color="indigo"
              />
              <QuickActionCard
                href="/tep/my-agents"
                icon={UserGroupIcon}
                title="My Agents"
                description={`Manage ${stats.total_agents || 0} agents & kiosk mode`}
                color="red"
              />
              <QuickActionCard
                href="/tep/team-leaders"
                icon={UsersIcon}
                title="My Team Leaders"
                description={`Manage ${stats.total_team_leaders || 0} team leaders`}
                color="blue"
              />
              <QuickActionCard
                href="/tep/onboard-tl"
                icon={UserPlusIcon}
                title="Onboard Team Leader"
                description="Add a new team leader to your network"
                color="purple"
              />
              <QuickActionCard
                href="/tep/kyc"
                icon={DocumentCheckIcon}
                title="Review KYC"
                description={`${stats.pending_kyc_count || 0} pending approvals`}
                color="orange"
              />
              <QuickActionCard
                href="/tep/escalations"
                icon={ExclamationTriangleIcon}
                title="Escalations"
                description={`${stats.open_escalations || 0} open issues`}
                color="gray"
              />
              <QuickActionCard
                href="/tep/leads"
                icon={ClipboardDocumentListIcon}
                title="All Leads"
                description="View leads from your network"
                color="green"
              />
            </>
          )}

          {role === 'team_leader' && (
            <>
              <QuickActionCard
                href="/tep/agents"
                icon={UserGroupIcon}
                title="My Agents"
                description={`Manage ${stats.total_agents || 0} agents`}
                color="red"
              />
              <QuickActionCard
                href="/tep/invites"
                icon={LinkIcon}
                title="Invite Links"
                description={`${stats.remaining_invite_slots || 0} slots remaining`}
                color="blue"
              />
              <QuickActionCard
                href="/tep/escalate"
                icon={ExclamationTriangleIcon}
                title="Escalate Issue"
                description="Report agent issues to CM"
                color="orange"
              />
            </>
          )}

          {role === 'agent' && (
            <>
              <QuickActionCard
                href="/tep/leads/new"
                icon={UserPlusIcon}
                title="New Lead"
                description="Create a new customer lead"
                color="red"
              />
              <QuickActionCard
                href="/tep/leads"
                icon={ClipboardDocumentListIcon}
                title="My Leads"
                description={`${stats.total_leads || 0} total leads`}
                color="blue"
              />
              <QuickActionCard
                href="/tep/wallet"
                icon={CurrencyDollarIcon}
                title="My Wallet"
                description={`KES ${(stats.available_balance || 0).toLocaleString()} available`}
                color="green"
              />
              <QuickActionCard
                href="/tep/sales-stats"
                icon={ChartBarIcon}
                title="Sales Stats"
                description="View your affiliate performance"
                color="purple"
              />
            </>
          )}
        </div>

        {/* Affiliate Info for Agents */}
        {role === 'agent' && user?.affiliate_code && (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 mb-8">
            <h2 className="text-lg font-bold text-gray-900 mb-4">Your Affiliate Link</h2>
            <div className="bg-gray-50 rounded-xl p-4 mb-4">
              <p className="text-sm text-gray-600 mb-2">Share this link to earn commissions on sales:</p>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={`https://tepstore.africa/?ref=${user.affiliate_code}`}
                  className="flex-1 px-4 py-2 bg-white border border-gray-200 rounded-lg text-gray-900 text-sm"
                />
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(`https://tepstore.africa/?ref=${user.affiliate_code}`);
                    alert('Link copied!');
                  }}
                  className="px-4 py-2 bg-red-600 text-white rounded-lg text-sm font-medium hover:bg-red-700 transition-colors"
                >
                  Copy
                </button>
              </div>
            </div>
            <p className="text-sm text-gray-500">
              Your code: <span className="font-mono font-medium text-gray-900">{user.affiliate_code}</span> — 
              Customers can also enter this code at checkout.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({ 
  icon: Icon, 
  label, 
  value, 
  subValue,
  color 
}: { 
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string | number;
  subValue?: string;
  color: 'purple' | 'blue' | 'red' | 'orange' | 'green' | 'gray' | 'yellow';
}) {
  const colors = {
    purple: 'bg-purple-50 text-purple-600',
    blue: 'bg-blue-50 text-blue-600',
    red: 'bg-red-50 text-red-600',
    orange: 'bg-orange-50 text-orange-600',
    green: 'bg-green-50 text-green-600',
    gray: 'bg-gray-50 text-gray-600',
    yellow: 'bg-yellow-50 text-yellow-600',
  };

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4">
      <div className={`w-10 h-10 rounded-lg ${colors[color]} flex items-center justify-center mb-3`}>
        <Icon className="w-5 h-5" />
      </div>
      <p className="text-2xl font-bold text-gray-900">{value}</p>
      <p className="text-sm text-gray-500">{label}</p>
      {subValue && <p className="text-xs text-gray-400 mt-1">{subValue}</p>}
    </div>
  );
}

function QuickActionCard({
  href,
  icon: Icon,
  title,
  description,
  color,
}: {
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  color: 'purple' | 'blue' | 'red' | 'orange' | 'green' | 'gray' | 'indigo';
}) {
  const colors = {
    purple: 'bg-purple-50 text-purple-600 group-hover:bg-purple-100',
    blue: 'bg-blue-50 text-blue-600 group-hover:bg-blue-100',
    red: 'bg-red-50 text-red-600 group-hover:bg-red-100',
    orange: 'bg-orange-50 text-orange-600 group-hover:bg-orange-100',
    green: 'bg-green-50 text-green-600 group-hover:bg-green-100',
    gray: 'bg-gray-50 text-gray-600 group-hover:bg-gray-100',
    indigo: 'bg-indigo-50 text-indigo-600 group-hover:bg-indigo-100',
  };

  return (
    <Link
      href={href}
      className="group bg-white rounded-xl border border-gray-200 p-5 hover:shadow-md hover:border-gray-300 transition-all"
    >
      <div className={`w-12 h-12 rounded-xl ${colors[color]} flex items-center justify-center mb-4 transition-colors`}>
        <Icon className="w-6 h-6" />
      </div>
      <h3 className="font-semibold text-gray-900 mb-1">{title}</h3>
      <p className="text-sm text-gray-500">{description}</p>
    </Link>
  );
}
