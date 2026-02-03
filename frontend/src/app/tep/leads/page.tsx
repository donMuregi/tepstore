'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  DocumentTextIcon,
  ArrowLeftIcon,
  MagnifyingGlassIcon,
  PlusIcon,
  PhoneIcon,
  UserIcon,
  CalendarIcon,
  CheckCircleIcon,
  XCircleIcon,
  ClockIcon,
  ArrowPathIcon,
  CurrencyDollarIcon,
  CursorArrowRaysIcon,
  ChartBarIcon,
} from '@heroicons/react/24/outline';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api';

interface Lead {
  id: number;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  product_interest: string;
  notes: string;
  status: string;
  priority: string;
  estimated_value: number;
  created_at: string;
  updated_at: string;
  assigned_to_name?: string;
  created_by_name?: string;
}

interface TepUser {
  role: string;
  username: string;
  tep_id: string;
}

interface AgentStats {
  agent_id: number;
  agent_name: string;
  agent_tep_id: string;
  affiliate_code: string;
  link_clicks: number;
  conversions: number;
  pending_orders: number;
  total_value: number;
}

interface AggregatedStats {
  total_link_clicks: number;
  total_conversions: number;
  total_pending: number;
  total_value: number;
  agents: AgentStats[];
}

export default function LeadsPage() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<TepUser | null>(null);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [updating, setUpdating] = useState(false);
  const [aggregatedStats, setAggregatedStats] = useState<AggregatedStats | null>(null);

  useEffect(() => {
    const userData = localStorage.getItem('tepUser');
    const token = localStorage.getItem('tepToken');
    
    if (!token || !userData) {
      router.push('/tep');
      return;
    }

    const user = JSON.parse(userData);
    setCurrentUser(user);
    
    // For CM/TL/Admin, fetch aggregated stats; for agents, fetch their leads
    if (['community_manager', 'team_leader', 'admin', 'super_admin'].includes(user.role)) {
      fetchAggregatedStats(token);
    } else {
      fetchLeads(token);
    }
  }, [router]);

  const fetchAggregatedStats = async (token: string) => {
    try {
      const res = await fetch(`${API_URL}/tep/aggregated-sales-stats/`, {
        headers: { 'Authorization': `Token ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          setAggregatedStats(data.stats);
        }
      }
    } catch (error) {
      console.error('Error fetching aggregated stats:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchLeads = async (token: string) => {
    try {
      const res = await fetch(`${API_URL}/tep/leads/`, {
        headers: { 'Authorization': `Token ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setLeads(data.results || data);
      }
    } catch (error) {
      console.error('Error fetching leads:', error);
    } finally {
      setLoading(false);
    }
  };

  const updateLeadStatus = async (leadId: number, newStatus: string) => {
    const token = localStorage.getItem('tepToken');
    if (!token) return;

    setUpdating(true);
    try {
      const res = await fetch(`${API_URL}/tep/leads/${leadId}/`, {
        method: 'PATCH',
        headers: {
          'Authorization': `Token ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status: newStatus }),
      });

      if (res.ok) {
        const updatedLead = await res.json();
        setLeads(leads.map(l => l.id === leadId ? updatedLead : l));
        setSelectedLead(null);
      }
    } catch (error) {
      console.error('Error updating lead:', error);
    } finally {
      setUpdating(false);
    }
  };

  // Filter agents by search for CM view
  const filteredAgents = aggregatedStats?.agents.filter(agent => {
    if (!search) return true;
    const searchLower = search.toLowerCase();
    return (
      agent.agent_name.toLowerCase().includes(searchLower) ||
      agent.agent_tep_id.toLowerCase().includes(searchLower) ||
      agent.affiliate_code?.toLowerCase().includes(searchLower)
    );
  }) || [];

  const filteredLeads = leads.filter(lead => {
    const matchesSearch = 
      lead.customer_name?.toLowerCase().includes(search.toLowerCase()) ||
      lead.customer_phone?.includes(search) ||
      lead.product_interest?.toLowerCase().includes(search.toLowerCase());
    
    const matchesStatus = statusFilter === 'all' || lead.status === statusFilter;
    
    return matchesSearch && matchesStatus;
  });

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'new':
        return 'bg-red-100 text-red-700';
      case 'converted':
      case 'closed_won':
        return 'bg-green-100 text-green-700';
      case 'lost':
      case 'closed_lost':
        return 'bg-gray-100 text-gray-700';
      default:
        return 'bg-gray-100 text-gray-700';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'new':
        return <DocumentTextIcon className="w-4 h-4" />;
      case 'converted':
      case 'closed_won':
        return <CheckCircleIcon className="w-4 h-4" />;
      case 'lost':
      case 'closed_lost':
        return <XCircleIcon className="w-4 h-4" />;
      default:
        return null;
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high':
        return 'text-red-600';
      case 'medium':
        return 'text-yellow-600';
      case 'low':
        return 'text-gray-600';
      default:
        return 'text-gray-600';
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-red-200 border-t-red-600 rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  // For CMs/TLs/Admins - show aggregated affiliate stats
  if (['community_manager', 'team_leader', 'admin', 'super_admin'].includes(currentUser?.role || '')) {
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
                  <h1 className="text-xl font-bold text-gray-900">Sales Performance</h1>
                  <p className="text-sm text-gray-500">{aggregatedStats?.agents.length || 0} agents in your network</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {/* Aggregated Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
            <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-200">
              <div className="flex items-center gap-2 mb-2">
                <span className="p-1.5 rounded-lg bg-blue-100 text-blue-600">
                  <CursorArrowRaysIcon className="w-4 h-4" />
                </span>
                <span className="text-sm font-medium text-gray-600">Link Clicks</span>
              </div>
              <p className="text-2xl font-bold text-gray-900">
                {aggregatedStats?.total_link_clicks || 0}
              </p>
            </div>
            
            <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-200">
              <div className="flex items-center gap-2 mb-2">
                <span className="p-1.5 rounded-lg bg-green-100 text-green-600">
                  <CheckCircleIcon className="w-4 h-4" />
                </span>
                <span className="text-sm font-medium text-gray-600">Conversions</span>
              </div>
              <p className="text-2xl font-bold text-gray-900">
                {aggregatedStats?.total_conversions || 0}
              </p>
            </div>
            
            <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-200">
              <div className="flex items-center gap-2 mb-2">
                <span className="p-1.5 rounded-lg bg-yellow-100 text-yellow-600">
                  <ClockIcon className="w-4 h-4" />
                </span>
                <span className="text-sm font-medium text-gray-600">Pending</span>
              </div>
              <p className="text-2xl font-bold text-gray-900">
                {aggregatedStats?.total_pending || 0}
              </p>
            </div>
            
            <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-200">
              <div className="flex items-center gap-2 mb-2">
                <span className="p-1.5 rounded-lg bg-red-100 text-red-600">
                  <CurrencyDollarIcon className="w-4 h-4" />
                </span>
                <span className="text-sm font-medium text-gray-600">Total Value</span>
              </div>
              <p className="text-2xl font-bold text-gray-900">
                KES {(aggregatedStats?.total_value || 0).toLocaleString()}
              </p>
            </div>
          </div>

          {/* Search */}
          <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-200 mb-6">
            <div className="relative">
              <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="text"
                placeholder="Search by agent name, TEP ID, or affiliate code..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-red-500"
              />
            </div>
          </div>

          {/* Agents Performance Table */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="text-lg font-semibold text-gray-900">Agent Performance</h2>
            </div>
            
            {filteredAgents.length === 0 ? (
              <div className="p-12 text-center">
                <ChartBarIcon className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">No Data Available</h3>
                <p className="text-gray-500">
                  {search ? 'No agents match your search' : 'No agents have affiliate activity yet'}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">Agent</th>
                      <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">TEP ID</th>
                      <th className="text-center px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">Link Clicks</th>
                      <th className="text-center px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">Conversions</th>
                      <th className="text-center px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">Pending</th>
                      <th className="text-right px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">Total Value</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {filteredAgents.map((agent) => (
                      <tr key={agent.agent_id} className="hover:bg-gray-50">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 bg-gradient-to-br from-red-500 to-rose-600 rounded-full flex items-center justify-center text-white font-bold">
                              {agent.agent_name?.charAt(0) || 'A'}
                            </div>
                            <div>
                              <p className="font-medium text-gray-900">{agent.agent_name}</p>
                              <p className="text-sm text-gray-500">{agent.affiliate_code}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <code className="text-sm bg-gray-100 px-2 py-1 rounded text-gray-900">{agent.agent_tep_id}</code>
                        </td>
                        <td className="px-6 py-4 text-center">
                          <span className="text-gray-900 font-medium">{agent.link_clicks}</span>
                        </td>
                        <td className="px-6 py-4 text-center">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                            {agent.conversions}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-center">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">
                            {agent.pending_orders}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <span className="font-semibold text-gray-900">KES {agent.total_value.toLocaleString()}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // For Agents - show their individual leads (old behavior)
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
                <h1 className="text-xl font-bold text-gray-900">Leads Management</h1>
                <p className="text-sm text-gray-500">{leads.length} total leads</p>
              </div>
            </div>
            {currentUser?.role === 'agent' && (
              <Link
                href="/tep/leads/new"
                className="flex items-center gap-2 bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg font-medium transition-colors"
              >
                <PlusIcon className="w-5 h-5" />
                New Lead
              </Link>
            )}
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Stats */}
        <div className="grid grid-cols-2 gap-4 mb-8">
          {[{key: 'new', label: 'New Leads'}, {key: 'closed_won', label: 'Closed Won'}].map((item) => (
            <div key={item.key} className="bg-white rounded-xl p-4 shadow-sm border border-gray-200">
              <div className="flex items-center gap-2 mb-2">
                <span className={`p-1.5 rounded-lg ${getStatusColor(item.key)}`}>
                  {getStatusIcon(item.key)}
                </span>
                <span className="text-sm font-medium text-gray-600">{item.label}</span>
              </div>
              <p className="text-2xl font-bold text-gray-900">
                {leads.filter(l => l.status === item.key).length}
              </p>
            </div>
          ))}
        </div>

        {/* Filters */}
        <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-200 mb-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1 relative">
              <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="text"
                placeholder="Search by customer name, phone, or product..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-red-500"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-lg text-gray-900 bg-white focus:ring-2 focus:ring-red-500 focus:border-red-500"
            >
              <option value="all">All Status</option>
              <option value="new">New</option>
              <option value="closed_won">Closed Won</option>
            </select>
          </div>
        </div>

        {/* Leads List */}
        <div className="space-y-4">
          {filteredLeads.length === 0 ? (
            <div className="bg-white rounded-xl p-12 text-center shadow-sm border border-gray-200">
              <DocumentTextIcon className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No Leads Found</h3>
              <p className="text-gray-500 mb-4">
                {search || statusFilter !== 'all' 
                  ? 'Try adjusting your filters' 
                  : 'Start by creating your first lead'}
              </p>
              {currentUser?.role === 'agent' && !search && statusFilter === 'all' && (
                <Link
                  href="/tep/leads/new"
                  className="inline-flex items-center gap-2 bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg font-medium transition-colors"
                >
                  <PlusIcon className="w-5 h-5" />
                  Create Lead
                </Link>
              )}
            </div>
          ) : (
            filteredLeads.map((lead) => (
              <div
                key={lead.id}
                className="bg-white rounded-xl p-6 shadow-sm border border-gray-200 hover:shadow-md transition-shadow cursor-pointer"
                onClick={() => setSelectedLead(lead)}
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 bg-gradient-to-br from-red-500 to-rose-600 rounded-full flex items-center justify-center text-white font-bold text-lg">
                      {lead.customer_name?.charAt(0) || 'L'}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold text-gray-900">{lead.customer_name}</h3>
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium flex items-center gap-1 ${getStatusColor(lead.status)}`}>
                          {getStatusIcon(lead.status)}
                          {lead.status}
                        </span>
                        <span className={`text-xs font-medium ${getPriorityColor(lead.priority)}`}>
                          {lead.priority?.toUpperCase()}
                        </span>
                      </div>
                      <p className="text-sm text-gray-600 mt-1">{lead.product_interest}</p>
                      <div className="flex flex-wrap gap-4 mt-2 text-sm text-gray-500">
                        <span className="flex items-center gap-1">
                          <PhoneIcon className="w-4 h-4" />
                          {lead.customer_phone}
                        </span>
                        <span className="flex items-center gap-1">
                          <CalendarIcon className="w-4 h-4" />
                          {new Date(lead.created_at).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    {lead.estimated_value > 0 && (
                      <div className="text-right">
                        <p className="text-lg font-bold text-red-600">
                          KES {lead.estimated_value.toLocaleString()}
                        </p>
                        <p className="text-xs text-gray-500">Est. Value</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Lead Detail Modal */}
      {selectedLead && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex items-start justify-between mb-6">
                <div className="flex items-center gap-3">
                  <div className="w-14 h-14 bg-gradient-to-br from-red-500 to-rose-600 rounded-full flex items-center justify-center text-white font-bold text-xl">
                    {selectedLead.customer_name?.charAt(0) || 'L'}
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-gray-900">{selectedLead.customer_name}</h2>
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${getStatusColor(selectedLead.status)}`}>
                      {selectedLead.status}
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedLead(null)}
                  className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  <XCircleIcon className="w-6 h-6 text-gray-400" />
                </button>
              </div>

              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-gray-500">Phone</p>
                    <p className="font-medium">{selectedLead.customer_phone}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-500">Email</p>
                    <p className="font-medium">{selectedLead.customer_email || '-'}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-500">Product Interest</p>
                    <p className="font-medium">{selectedLead.product_interest}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-500">Priority</p>
                    <p className={`font-medium ${getPriorityColor(selectedLead.priority)}`}>
                      {selectedLead.priority?.toUpperCase()}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-500">Estimated Value</p>
                    <p className="font-medium text-red-600">
                      KES {selectedLead.estimated_value?.toLocaleString() || 0}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-500">Created</p>
                    <p className="font-medium">
                      {new Date(selectedLead.created_at).toLocaleDateString()}
                    </p>
                  </div>
                </div>

                {selectedLead.notes && (
                  <div>
                    <p className="text-sm text-gray-500 mb-1">Notes</p>
                    <p className="text-gray-700 bg-gray-50 p-3 rounded-lg">{selectedLead.notes}</p>
                  </div>
                )}

                {/* Status Update */}
                <div className="pt-4 border-t">
                  <p className="text-sm font-medium text-gray-700 mb-2">Update Status</p>
                  <div className="flex flex-wrap gap-2">
                    {['new', 'converted', 'lost'].map((status) => (
                      <button
                        key={status}
                        onClick={() => updateLeadStatus(selectedLead.id, status)}
                        disabled={updating || selectedLead.status === status}
                        className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors flex items-center gap-1 ${
                          selectedLead.status === status
                            ? getStatusColor(status)
                            : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
                        } disabled:opacity-50`}
                      >
                        {getStatusIcon(status)}
                        {status}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
