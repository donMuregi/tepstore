'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  PlusCircleIcon,
  ArrowRightOnRectangleIcon,
  CurrencyDollarIcon,
  UserPlusIcon,
  XCircleIcon,
  ClockIcon,
  BuildingOfficeIcon,
  UserIcon,
  BriefcaseIcon,
  PhoneIcon,
  EnvelopeIcon,
  EyeIcon,
  BanknotesIcon,
  DocumentTextIcon,
  ArrowPathIcon,
  MapPinIcon,
  IdentificationIcon,
} from '@heroicons/react/24/outline';
import { 
  agentsAPI, 
  type Agent, 
  type AgentWalletSummary, 
  type AgentTransaction, 
  type AgentActivityLog,
  type AgentDashboardStats,
  type Lead 
} from '@/lib/api';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api';

type TabType = 'leads' | 'transactions' | 'activity';

const statusColors: { [key: string]: string } = {
  new: 'bg-blue-100 text-blue-700',
  contacted: 'bg-yellow-100 text-yellow-700',
  qualified: 'bg-purple-100 text-purple-700',
  negotiation: 'bg-orange-100 text-orange-700',
  closed_won: 'bg-green-100 text-green-700',
  closed_lost: 'bg-red-100 text-red-700',
};

const transactionTypeColors: { [key: string]: string } = {
  commission: 'bg-green-100 text-green-700',
  admin_fee: 'bg-red-100 text-red-700',
  settlement: 'bg-blue-100 text-blue-700',
  adjustment: 'bg-yellow-100 text-yellow-700',
};

const customerTypeIcons: { [key: string]: React.ComponentType<{ className?: string }> } = {
  employer: BuildingOfficeIcon,
  employee: UserIcon,
  self_employed: BriefcaseIcon,
};

export default function AgentPortal() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [agent, setAgent] = useState<Agent | null>(null);
  const [stats, setStats] = useState<AgentDashboardStats | null>(null);
  const [walletSummary, setWalletSummary] = useState<AgentWalletSummary | null>(null);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [transactions, setTransactions] = useState<AgentTransaction[]>([]);
  const [activityLog, setActivityLog] = useState<AgentActivityLog[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [activeTab, setActiveTab] = useState<TabType>('leads');
  const [transactionsLoading, setTransactionsLoading] = useState(false);
  const [activityLoading, setActivityLoading] = useState(false);
  
  const token = typeof window !== 'undefined' ? localStorage.getItem('agentToken') : null;
  
  useEffect(() => {
    if (!token) {
      router.push('/agents');
      return;
    }
    fetchAgentData();
  }, [token, router]);
  
  const fetchAgentData = async () => {
    if (!token) return;
    
    try {
      // Fetch agent profile
      const profileRes = await fetch(`${API_URL}/agents/profile/`, {
        headers: { 'Authorization': `Token ${token}` }
      });
      
      if (!profileRes.ok) {
        localStorage.removeItem('agentToken');
        router.push('/agents');
        return;
      }
      
      const profileData = await profileRes.json();
      
      if (profileData.agent?.status !== 'approved') {
        router.push('/agents');
        return;
      }
      
      setAgent(profileData.agent);
      
      // Fetch dashboard stats
      const statsRes = await fetch(`${API_URL}/agents/dashboard/`, {
        headers: { 'Authorization': `Token ${token}` }
      });
      if (statsRes.ok) {
        const statsData = await statsRes.json();
        setStats(statsData.data);
      }
      
      // Fetch wallet summary
      try {
        const walletData = await agentsAPI.getWalletSummary(token);
        if (walletData.success) {
          setWalletSummary(walletData.data);
        }
      } catch (err) {
        console.error('Error fetching wallet:', err);
      }
      
      // Fetch leads
      await fetchLeads();
      
    } catch (error) {
      console.error('Error fetching agent data:', error);
    } finally {
      setLoading(false);
    }
  };
  
  const fetchLeads = async (status?: string) => {
    if (!token) return;
    
    try {
      const url = status 
        ? `${API_URL}/agents/leads/?status=${status}`
        : `${API_URL}/agents/leads/`;
      
      const res = await fetch(url, {
        headers: { 'Authorization': `Token ${token}` }
      });
      
      if (res.ok) {
        const data = await res.json();
        setLeads(data.results || data);
      }
    } catch (error) {
      console.error('Error fetching leads:', error);
    }
  };
  
  const fetchTransactions = async () => {
    if (!token) return;
    setTransactionsLoading(true);
    
    try {
      const data = await agentsAPI.getTransactions(token);
      if (data.success) {
        setTransactions(data.results || []);
      }
    } catch (error) {
      console.error('Error fetching transactions:', error);
    } finally {
      setTransactionsLoading(false);
    }
  };
  
  const fetchActivityLog = async () => {
    if (!token) return;
    setActivityLoading(true);
    
    try {
      const data = await agentsAPI.getActivityLog(token);
      if (data.success) {
        setActivityLog(data.results || []);
      }
    } catch (error) {
      console.error('Error fetching activity log:', error);
    } finally {
      setActivityLoading(false);
    }
  };
  
  const handleTabChange = (tab: TabType) => {
    setActiveTab(tab);
    if (tab === 'transactions' && transactions.length === 0) {
      fetchTransactions();
    } else if (tab === 'activity' && activityLog.length === 0) {
      fetchActivityLog();
    }
  };
  
  const handleLogout = () => {
    localStorage.removeItem('agentToken');
    router.push('/agents');
  };
  
  const handleStatusFilterChange = (status: string) => {
    setStatusFilter(status);
    fetchLeads(status);
  };
  
  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-red-600"></div>
      </div>
    );
  }
  
  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div>
                <h1 className="text-lg font-bold text-gray-900">Agent Portal</h1>
                <p className="text-sm text-gray-500">{agent?.full_name} • {agent?.agent_id}</p>
              </div>
            </div>
            
            <div className="flex items-center gap-4">
              <Link
                href="/agents/onboard"
                className="hidden sm:flex items-center gap-2 px-4 py-2 bg-red-600 text-white font-medium rounded-xl hover:bg-red-700 transition-colors"
              >
                <PlusCircleIcon className="w-5 h-5" />
                New Lead
              </Link>
              <button
                onClick={handleLogout}
                className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                title="Logout"
              >
                <ArrowRightOnRectangleIcon className="w-6 h-6" />
              </button>
            </div>
          </div>
        </div>
      </header>
      
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Agent Profile Card */}
        {(agent?.community_manager || agent?.agency || agent?.zone) && (
          <div className="bg-gradient-to-r from-red-600 to-red-700 rounded-2xl p-6 mb-8 text-white">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 bg-white/20 rounded-2xl flex items-center justify-center">
                  <IdentificationIcon className="w-8 h-8 text-white" />
                </div>
                <div>
                  <h2 className="text-xl font-bold">{agent?.full_name}</h2>
                  <p className="text-red-100">{agent?.agent_id}</p>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 md:gap-8">
                {agent?.community_manager && (
                  <div>
                    <p className="text-red-200 text-xs uppercase tracking-wide">Community Manager</p>
                    <p className="font-semibold">{agent.community_manager}</p>
                  </div>
                )}
                {agent?.agency && (
                  <div>
                    <p className="text-red-200 text-xs uppercase tracking-wide">Agency</p>
                    <p className="font-semibold">{agent.agency.name}</p>
                    <p className="text-red-200 text-xs">{agent.agency.region}</p>
                  </div>
                )}
                {agent?.zone && (
                  <div>
                    <p className="text-red-200 text-xs uppercase tracking-wide">Zone</p>
                    <p className="font-semibold">{agent.zone}</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
        
        {/* Wallet Summary Tiles */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <div className="bg-white rounded-2xl p-6 shadow-sm border-l-4 border-red-500">
            <div className="mb-3">
              <span className="text-sm text-gray-500">Total Earnings</span>
            </div>
            <p className="text-2xl font-bold text-gray-900">
              KES {(walletSummary?.total_earnings || 0).toLocaleString()}
            </p>
            <p className="text-sm text-red-600 mt-1">
              +KES {(walletSummary?.this_month_earnings || 0).toLocaleString()} this month
            </p>
          </div>
          
          <div className="bg-white rounded-2xl p-6 shadow-sm border-l-4 border-red-500">
            <div className="mb-3">
              <span className="text-sm text-gray-500">Admin Fees</span>
            </div>
            <p className="text-2xl font-bold text-gray-900">
              KES {(walletSummary?.total_admin_fees || 0).toLocaleString()}
            </p>
            <p className="text-sm text-red-600 mt-1">
              KES {(walletSummary?.this_month_fees || 0).toLocaleString()} this month
            </p>
          </div>
          
          <div className="bg-white rounded-2xl p-6 shadow-sm border-l-4 border-blue-500">
            <div className="mb-3">
              <span className="text-sm text-gray-500">Net Available</span>
            </div>
            <p className="text-2xl font-bold text-gray-900">
              KES {(walletSummary?.net_available || 0).toLocaleString()}
            </p>
            <p className="text-sm text-gray-500 mt-1">
              {walletSummary?.pending_settlement ? `KES ${walletSummary.pending_settlement.toLocaleString()} pending` : 'Ready for settlement'}
            </p>
          </div>
          
          <div className="bg-white rounded-2xl p-6 shadow-sm border-l-4 border-blue-500">
            <div className="mb-3">
              <span className="text-sm text-gray-500">Next Settlement</span>
            </div>
            <p className="text-lg font-bold text-gray-900">
              {walletSummary?.next_settlement_date 
                ? new Date(walletSummary.next_settlement_date).toLocaleDateString('en-GB', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric'
                  })
                : 'Not scheduled'}
            </p>
            {walletSummary?.last_settlement_date && (
              <p className="text-sm text-gray-500 mt-1">
                Last: {new Date(walletSummary.last_settlement_date).toLocaleDateString('en-GB', {
                  day: 'numeric',
                  month: 'short'
                })}
              </p>
            )}
          </div>
        </div>
        
        {/* Lead Stats Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <div className="bg-white rounded-2xl p-6 shadow-sm">
            <div className="mb-3">
              <span className="text-sm text-gray-500">Conversions</span>
            </div>
            <p className="text-3xl font-bold text-gray-900">{stats?.closed_won || 0}</p>
            <p className="text-sm text-gray-500 mt-1">+{stats?.this_month_leads || 0} this month</p>
          </div>
          
          <div className="bg-white rounded-2xl p-6 shadow-sm">
            <div className="mb-3">
              <span className="text-sm text-gray-500">Pending</span>
            </div>
            <p className="text-3xl font-bold text-gray-900">{(stats?.new_leads || 0) + (stats?.qualified_leads || 0)}</p>
            <p className="text-sm text-blue-600 mt-1">
              {stats?.new_leads || 0} new, {stats?.qualified_leads || 0} qualified
            </p>
          </div>
          
          <div className="bg-white rounded-2xl p-6 shadow-sm">
            <div className="mb-3">
              <span className="text-sm text-gray-500">Total Commission</span>
            </div>
            <p className="text-3xl font-bold text-gray-900">
              KES {((stats?.total_commission || 0)).toLocaleString()}
            </p>
            <p className="text-sm text-red-600 mt-1">
              +KES {((stats?.this_month_commission || 0)).toLocaleString()} this month
            </p>
          </div>
          
          <div className="bg-white rounded-2xl p-6 shadow-sm">
            <div className="mb-3">
              <span className="text-sm text-gray-500">Total Leads</span>
            </div>
            <p className="text-3xl font-bold text-gray-900">
              {stats?.total_leads || 0}
            </p>
            <p className="text-sm text-gray-500 mt-1">
              {stats?.new_leads || 0} new, {stats?.qualified_leads || 0} qualified
            </p>
          </div>
        </div>
        
        {/* Mobile New Lead Button */}
        <div className="sm:hidden mb-6">
          <Link
            href="/agents/onboard"
            className="flex items-center justify-center gap-2 w-full px-4 py-3 bg-red-600 text-white font-medium rounded-xl hover:bg-red-700 transition-colors"
          >
            <PlusCircleIcon className="w-5 h-5" />
            Add New Lead
          </Link>
        </div>
        
        {/* Tabs Section */}
        <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
          {/* Tab Navigation */}
          <div className="border-b border-gray-100">
            <div className="flex">
              <button
                onClick={() => handleTabChange('leads')}
                className={`flex-1 px-6 py-4 text-sm font-medium transition-colors ${
                  activeTab === 'leads'
                    ? 'text-red-600 border-b-2 border-red-600 bg-red-50/50'
                    : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                }`}
              >
                <UserPlusIcon className="w-5 h-5 inline mr-2" />
                Leads
              </button>
              <button
                onClick={() => handleTabChange('transactions')}
                className={`flex-1 px-6 py-4 text-sm font-medium transition-colors ${
                  activeTab === 'transactions'
                    ? 'text-red-600 border-b-2 border-red-600 bg-red-50/50'
                    : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                }`}
              >
                <BanknotesIcon className="w-5 h-5 inline mr-2" />
                Transactions
              </button>
              <button
                onClick={() => handleTabChange('activity')}
                className={`flex-1 px-6 py-4 text-sm font-medium transition-colors ${
                  activeTab === 'activity'
                    ? 'text-red-600 border-b-2 border-red-600 bg-red-50/50'
                    : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                }`}
              >
                <ClockIcon className="w-5 h-5 inline mr-2" />
                Activity
              </button>
            </div>
          </div>
          
          {/* Leads Tab */}
          {activeTab === 'leads' && (
            <>
              <div className="p-6 border-b border-gray-100">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <h2 className="text-xl font-bold text-gray-900">Your Leads</h2>
                  
                  {/* Status Filter */}
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => handleStatusFilterChange('')}
                      className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                        statusFilter === '' ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                      }`}
                    >
                      All
                    </button>
                    <button
                      onClick={() => handleStatusFilterChange('new')}
                      className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                        statusFilter === 'new' ? 'bg-red-600 text-white' : 'bg-red-50 text-red-600 hover:bg-red-100'
                      }`}
                    >
                      New
                    </button>
                    <button
                      onClick={() => handleStatusFilterChange('qualified')}
                      className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                        statusFilter === 'qualified' ? 'bg-blue-600 text-white' : 'bg-blue-50 text-blue-600 hover:bg-blue-100'
                      }`}
                    >
                      Qualified
                    </button>
                    <button
                      onClick={() => handleStatusFilterChange('closed_won')}
                      className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                        statusFilter === 'closed_won' ? 'bg-red-600 text-white' : 'bg-red-50 text-red-600 hover:bg-red-100'
                      }`}
                    >
                      Won
                    </button>
                  </div>
                </div>
              </div>
              
              {/* Leads List */}
              {leads.length === 0 ? (
                <div className="p-12 text-center">
                  <UserPlusIcon className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                  <p className="text-gray-500 mb-4">No leads yet. Start by adding your first customer!</p>
                  <Link
                    href="/agents/onboard"
                    className="inline-flex items-center gap-2 px-4 py-2 bg-red-600 text-white font-medium rounded-xl hover:bg-red-700 transition-colors"
                  >
                    <PlusCircleIcon className="w-5 h-5" />
                    Add Lead
                  </Link>
                </div>
              ) : (
                <div className="divide-y divide-gray-100">
                  {leads.map((lead) => {
                    const TypeIcon = customerTypeIcons[lead.customer_type] || UserIcon;
                    return (
                      <div
                        key={lead.id}
                        className="p-4 sm:p-6 hover:bg-gray-50 transition-colors cursor-pointer"
                        onClick={() => setSelectedLead(lead)}
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex items-start gap-4">
                            <div className="w-12 h-12 bg-gray-100 rounded-xl flex items-center justify-center flex-shrink-0">
                              <TypeIcon className="w-6 h-6 text-gray-600" />
                            </div>
                            <div>
                              <div className="flex items-center gap-2 mb-1">
                                <h3 className="font-semibold text-gray-900">{lead.contact_name}</h3>
                                <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${statusColors[lead.status]}`}>
                                  {lead.status_display}
                                </span>
                              </div>
                              <p className="text-sm text-gray-500 mb-1">
                                {lead.customer_type_display}
                                {lead.organisation_name && ` • ${lead.organisation_name}`}
                              </p>
                              <div className="flex items-center gap-4 text-sm text-gray-400">
                                <span className="flex items-center gap-1">
                                  <PhoneIcon className="w-4 h-4" />
                                  {lead.contact_phone}
                                </span>
                                <span className="hidden sm:block">{lead.lead_id}</span>
                              </div>
                              {lead.device_name && (
                                <p className="text-xs text-blue-600 mt-1">
                                  Device: {lead.device_name}
                                  {lead.financing_type_display && ` • ${lead.financing_type_display}`}
                                </p>
                              )}
                            </div>
                          </div>
                          
                          <div className="text-right flex-shrink-0">
                            {lead.deal_value ? (
                              <>
                                <p className="font-semibold text-gray-900">
                                  KES {lead.deal_value.toLocaleString()}
                                </p>
                                {lead.commission_earned && (
                                  <p className="text-sm text-green-600">
                                    +KES {lead.commission_earned.toLocaleString()}
                                  </p>
                                )}
                              </>
                            ) : (
                              <p className="text-sm text-gray-400">
                                {new Date(lead.created_at).toLocaleDateString()}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
          
          {/* Transactions Tab */}
          {activeTab === 'transactions' && (
            <div>
              <div className="p-6 border-b border-gray-100">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-bold text-gray-900">Transaction History</h2>
                  <button
                    onClick={fetchTransactions}
                    className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                    title="Refresh"
                  >
                    <ArrowPathIcon className={`w-5 h-5 ${transactionsLoading ? 'animate-spin' : ''}`} />
                  </button>
                </div>
              </div>
              
              {transactionsLoading ? (
                <div className="p-12 text-center">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-red-600 mx-auto"></div>
                  <p className="text-gray-500 mt-4">Loading transactions...</p>
                </div>
              ) : transactions.length === 0 ? (
                <div className="p-12 text-center">
                  <BanknotesIcon className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                  <p className="text-gray-500">No transactions yet</p>
                  <p className="text-sm text-gray-400 mt-1">Your commissions and fees will appear here</p>
                </div>
              ) : (
                <div className="divide-y divide-gray-100">
                  {transactions.map((txn) => (
                    <div key={txn.id} className="p-4 sm:p-6 hover:bg-gray-50 transition-colors">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex items-start gap-4">
                          <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                            txn.transaction_type === 'commission' ? 'bg-green-100' :
                            txn.transaction_type === 'admin_fee' ? 'bg-red-100' :
                            txn.transaction_type === 'settlement' ? 'bg-blue-100' : 'bg-yellow-100'
                          }`}>
                            {txn.transaction_type === 'commission' ? (
                              <CurrencyDollarIcon className="w-5 h-5 text-green-600" />
                            ) : txn.transaction_type === 'admin_fee' ? (
                              <DocumentTextIcon className="w-5 h-5 text-red-600" />
                            ) : txn.transaction_type === 'settlement' ? (
                              <BanknotesIcon className="w-5 h-5 text-blue-600" />
                            ) : (
                              <ArrowPathIcon className="w-5 h-5 text-yellow-600" />
                            )}
                          </div>
                          <div>
                            <div className="flex items-center gap-2 mb-1">
                              <h3 className="font-medium text-gray-900">{txn.transaction_type_display}</h3>
                              <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${transactionTypeColors[txn.transaction_type]}`}>
                                {txn.transaction_type}
                              </span>
                            </div>
                            <p className="text-sm text-gray-500">{txn.description}</p>
                            {txn.lead_id && (
                              <p className="text-xs text-gray-400 mt-1">Lead: {txn.lead_id}</p>
                            )}
                            <p className="text-xs text-gray-400 mt-1">{txn.transaction_id}</p>
                          </div>
                        </div>
                        
                        <div className="text-right flex-shrink-0">
                          <p className={`font-semibold ${
                            txn.transaction_type === 'admin_fee' ? 'text-red-600' : 'text-green-600'
                          }`}>
                            {txn.transaction_type === 'admin_fee' ? '-' : '+'}KES {parseFloat(txn.amount).toLocaleString()}
                          </p>
                          <p className="text-xs text-gray-400 mt-1">
                            Balance: KES {parseFloat(txn.balance_after).toLocaleString()}
                          </p>
                          <p className="text-xs text-gray-400">
                            {new Date(txn.created_at).toLocaleDateString('en-GB', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit'
                            })}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
          
          {/* Activity Tab */}
          {activeTab === 'activity' && (
            <div>
              <div className="p-6 border-b border-gray-100">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-bold text-gray-900">Activity Log</h2>
                  <button
                    onClick={fetchActivityLog}
                    className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                    title="Refresh"
                  >
                    <ArrowPathIcon className={`w-5 h-5 ${activityLoading ? 'animate-spin' : ''}`} />
                  </button>
                </div>
              </div>
              
              {activityLoading ? (
                <div className="p-12 text-center">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-red-600 mx-auto"></div>
                  <p className="text-gray-500 mt-4">Loading activity...</p>
                </div>
              ) : activityLog.length === 0 ? (
                <div className="p-12 text-center">
                  <ClockIcon className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                  <p className="text-gray-500">No activity recorded yet</p>
                  <p className="text-sm text-gray-400 mt-1">Your actions will be logged here</p>
                </div>
              ) : (
                <div className="divide-y divide-gray-100">
                  {activityLog.map((activity) => (
                    <div key={activity.id} className="p-4 sm:p-6 hover:bg-gray-50 transition-colors">
                      <div className="flex items-start gap-4">
                        <div className="w-10 h-10 bg-gray-100 rounded-xl flex items-center justify-center flex-shrink-0">
                          <ClockIcon className="w-5 h-5 text-gray-600" />
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center justify-between mb-1">
                            <h3 className="font-medium text-gray-900">{activity.action_display}</h3>
                            <span className="text-xs text-gray-400">
                              {new Date(activity.created_at).toLocaleDateString('en-GB', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit'
                              })}
                            </span>
                          </div>
                          <p className="text-sm text-gray-500">{activity.description}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </main>
      
      {/* Lead Detail Modal */}
      {selectedLead && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-100">
              <div className="flex items-center justify-between">
                <h3 className="text-xl font-bold text-gray-900">Lead Details</h3>
                <button
                  onClick={() => setSelectedLead(null)}
                  className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  ✕
                </button>
              </div>
            </div>
            
            <div className="p-6 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-gray-500">Lead ID</span>
                <span className="font-medium text-gray-900">{selectedLead.lead_id}</span>
              </div>
              
              <div className="flex items-center justify-between">
                <span className="text-gray-500">Status</span>
                <span className={`px-3 py-1 rounded-full text-sm font-medium ${statusColors[selectedLead.status]}`}>
                  {selectedLead.status_display}
                </span>
              </div>
              
              <hr />
              
              <div className="flex items-center justify-between">
                <span className="text-gray-500">Customer Type</span>
                <span className="font-medium text-gray-900">{selectedLead.customer_type_display}</span>
              </div>
              
              <div className="flex items-center justify-between">
                <span className="text-gray-500">Contact Name</span>
                <span className="font-medium text-gray-900">{selectedLead.contact_name}</span>
              </div>
              
              <div className="flex items-center justify-between">
                <span className="text-gray-500">Phone</span>
                <a href={`tel:${selectedLead.contact_phone}`} className="font-medium text-red-600">
                  {selectedLead.contact_phone}
                </a>
              </div>
              
              {selectedLead.contact_email && (
                <div className="flex items-center justify-between">
                  <span className="text-gray-500">Email</span>
                  <a href={`mailto:${selectedLead.contact_email}`} className="font-medium text-red-600">
                    {selectedLead.contact_email}
                  </a>
                </div>
              )}
              
              {selectedLead.organisation_name && (
                <div className="flex items-center justify-between">
                  <span className="text-gray-500">Organisation</span>
                  <span className="font-medium text-gray-900">{selectedLead.organisation_name}</span>
                </div>
              )}
              
              {selectedLead.employer_name && (
                <div className="flex items-center justify-between">
                  <span className="text-gray-500">Employer</span>
                  <span className="font-medium text-gray-900">{selectedLead.employer_name}</span>
                </div>
              )}
              
              <hr />
              
              {/* Device & Financing Info */}
              {(selectedLead.device_name || selectedLead.financing_type) && (
                <>
                  {selectedLead.device_name && (
                    <div className="flex items-center justify-between">
                      <span className="text-gray-500">Device Interest</span>
                      <span className="font-medium text-gray-900">{selectedLead.device_name}</span>
                    </div>
                  )}
                  
                  {selectedLead.financing_type_display && (
                    <div className="flex items-center justify-between">
                      <span className="text-gray-500">Financing Type</span>
                      <span className="font-medium text-blue-600">{selectedLead.financing_type_display}</span>
                    </div>
                  )}
                  
                  {selectedLead.financing_intent_display && (
                    <div className="flex items-center justify-between">
                      <span className="text-gray-500">Financing Intent</span>
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                        selectedLead.financing_intent_status === 'interested' ? 'bg-green-100 text-green-700' :
                        selectedLead.financing_intent_status === 'not_interested' ? 'bg-red-100 text-red-700' :
                        'bg-yellow-100 text-yellow-700'
                      }`}>
                        {selectedLead.financing_intent_display}
                      </span>
                    </div>
                  )}
                  
                  <hr />
                </>
              )}
              
              {selectedLead.deal_value ? (
                <>
                  <div className="flex items-center justify-between">
                    <span className="text-gray-500">Deal Value</span>
                    <span className="font-bold text-gray-900">
                      KES {selectedLead.deal_value.toLocaleString()}
                    </span>
                  </div>
                  
                  {selectedLead.commission_earned && (
                    <div className="flex items-center justify-between">
                      <span className="text-gray-500">Your Commission</span>
                      <span className="font-bold text-green-600">
                        KES {selectedLead.commission_earned.toLocaleString()}
                      </span>
                    </div>
                  )}
                </>
              ) : (
                <div className="bg-gray-50 rounded-xl p-4 text-center">
                  <p className="text-gray-500 text-sm">Deal not yet closed</p>
                </div>
              )}
              
              {selectedLead.notes && (
                <div className="bg-gray-50 rounded-xl p-4">
                  <p className="text-xs text-gray-400 mb-1">Notes</p>
                  <p className="text-sm text-gray-700">{selectedLead.notes}</p>
                </div>
              )}
              
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-400">Created</span>
                <span className="text-gray-500">
                  {new Date(selectedLead.created_at).toLocaleDateString('en-GB', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric'
                  })}
                </span>
              </div>
            </div>
            
            <div className="p-6 border-t border-gray-100">
              <button
                onClick={() => setSelectedLead(null)}
                className="w-full py-3 bg-gray-100 text-gray-700 font-medium rounded-xl hover:bg-gray-200 transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
