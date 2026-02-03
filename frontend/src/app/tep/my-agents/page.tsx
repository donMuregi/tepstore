'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeftIcon,
  UserGroupIcon,
  MagnifyingGlassIcon,
  DeviceTabletIcon,
  CheckCircleIcon,
  XCircleIcon,
} from '@heroicons/react/24/outline';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api';

interface Agent {
  id: number;
  tep_id: string;
  full_name: string;
  email: string;
  phone: string;
  status: string;
  status_display: string;
  is_kiosk_mode: boolean;
  parent_tep_id: string;
  created_at: string;
}

interface TeamLeader {
  tep_id: string;
  full_name: string;
}

export default function CMAgentsPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [teamLeaders, setTeamLeaders] = useState<TeamLeader[]>([]);
  const [search, setSearch] = useState('');
  const [filterTL, setFilterTL] = useState('');
  const [filterKiosk, setFilterKiosk] = useState<'all' | 'kiosk' | 'normal'>('all');
  const [updating, setUpdating] = useState<number | null>(null);

  useEffect(() => {
    const token = localStorage.getItem('tepToken');
    const userData = localStorage.getItem('tepUser');
    
    if (!token || !userData) {
      router.push('/tep');
      return;
    }

    const user = JSON.parse(userData);
    if (user.role !== 'community_manager') {
      router.push('/tep/dashboard');
      return;
    }

    fetchData(token);
  }, [router]);

  const fetchData = async (token: string) => {
    try {
      // Fetch all agents under this CM
      const agentsRes = await fetch(`${API_URL}/tep/users/?role=agent`, {
        headers: { 'Authorization': `Token ${token}` },
      });
      
      if (agentsRes.ok) {
        const agentsData = await agentsRes.json();
        setAgents(agentsData.results || agentsData);
        
        // Extract unique team leaders
        const tlMap = new Map<string, string>();
        (agentsData.results || agentsData).forEach((agent: Agent) => {
          if (agent.parent_tep_id && !tlMap.has(agent.parent_tep_id)) {
            tlMap.set(agent.parent_tep_id, agent.parent_tep_id);
          }
        });
        
        // Fetch TL names
        const tlRes = await fetch(`${API_URL}/tep/users/?role=team_leader`, {
          headers: { 'Authorization': `Token ${token}` },
        });
        if (tlRes.ok) {
          const tlData = await tlRes.json();
          setTeamLeaders(tlData.results || tlData);
        }
      }
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleKiosk = async (agent: Agent) => {
    const token = localStorage.getItem('tepToken');
    if (!token) return;

    setUpdating(agent.id);
    try {
      const res = await fetch(`${API_URL}/tep/users/${agent.id}/toggle_kiosk/`, {
        method: 'POST',
        headers: {
          'Authorization': `Token ${token}`,
          'Content-Type': 'application/json',
        },
      });

      const data = await res.json();
      if (res.ok) {
        setAgents(agents.map(a => 
          a.id === agent.id ? { ...a, is_kiosk_mode: data.is_kiosk_mode } : a
        ));
      } else {
        alert(data.error || 'Failed to toggle kiosk mode');
      }
    } catch (error) {
      console.error('Error toggling kiosk:', error);
      alert('Failed to toggle kiosk mode');
    } finally {
      setUpdating(null);
    }
  };

  const filteredAgents = agents.filter(agent => {
    const matchesSearch = 
      agent.full_name.toLowerCase().includes(search.toLowerCase()) ||
      agent.tep_id.toLowerCase().includes(search.toLowerCase()) ||
      agent.email.toLowerCase().includes(search.toLowerCase());
    
    const matchesTL = !filterTL || agent.parent_tep_id === filterTL;
    
    const matchesKiosk = 
      filterKiosk === 'all' ||
      (filterKiosk === 'kiosk' && agent.is_kiosk_mode) ||
      (filterKiosk === 'normal' && !agent.is_kiosk_mode);
    
    return matchesSearch && matchesTL && matchesKiosk;
  });

  const kioskCount = agents.filter(a => a.is_kiosk_mode).length;

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-red-500"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-gradient-to-r from-red-500 to-rose-600 text-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <Link 
            href="/tep/dashboard" 
            className="inline-flex items-center text-white/80 hover:text-white mb-4 transition-colors"
          >
            <ArrowLeftIcon className="h-5 w-5 mr-2" />
            Back to Dashboard
          </Link>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-white/20 rounded-full flex items-center justify-center">
                <UserGroupIcon className="h-6 w-6" />
              </div>
              <div>
                <h1 className="text-2xl font-bold">My Agents</h1>
                <p className="text-white/80">{agents.length} agents • {kioskCount} in kiosk mode</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Filters */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 mb-6">
          <div className="flex flex-col md:flex-row gap-4">
            {/* Search */}
            <div className="flex-1 relative">
              <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
              <input
                type="text"
                placeholder="Search by name, TEP ID, or email..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg text-gray-900 bg-white focus:ring-2 focus:ring-red-500 focus:border-red-500"
              />
            </div>
            
            {/* Filter by TL */}
            <select
              value={filterTL}
              onChange={(e) => setFilterTL(e.target.value)}
              className="px-4 py-2 border border-gray-200 rounded-lg text-gray-900 bg-white focus:ring-2 focus:ring-red-500 focus:border-red-500"
            >
              <option value="">All Team Leaders</option>
              {teamLeaders.map(tl => (
                <option key={tl.tep_id} value={tl.tep_id}>{tl.full_name}</option>
              ))}
            </select>
            
            {/* Filter by Kiosk Mode */}
            <select
              value={filterKiosk}
              onChange={(e) => setFilterKiosk(e.target.value as 'all' | 'kiosk' | 'normal')}
              className="px-4 py-2 border border-gray-200 rounded-lg text-gray-900 bg-white focus:ring-2 focus:ring-red-500 focus:border-red-500"
            >
              <option value="all">All Modes</option>
              <option value="kiosk">Kiosk Mode</option>
              <option value="normal">Normal Mode</option>
            </select>
          </div>
        </div>

        {/* Agents List */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Agent</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Team Leader</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Kiosk Mode</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {filteredAgents.map(agent => {
                  const tl = teamLeaders.find(t => t.tep_id === agent.parent_tep_id);
                  return (
                    <tr key={agent.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div>
                          <p className="font-medium text-gray-900">{agent.full_name}</p>
                          <p className="text-sm text-gray-500">{agent.tep_id}</p>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <p className="text-gray-900">{tl?.full_name || agent.parent_tep_id}</p>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          agent.status === 'active' ? 'bg-green-100 text-green-800' :
                          agent.status === 'pending_kyc' ? 'bg-yellow-100 text-yellow-800' :
                          'bg-gray-100 text-gray-800'
                        }`}>
                          {agent.status_display}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {agent.is_kiosk_mode ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
                            <DeviceTabletIcon className="w-3 h-3" />
                            Kiosk Active
                          </span>
                        ) : (
                          <span className="text-gray-500 text-sm">Normal</span>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Link
                            href={`/tep/users/${agent.id}`}
                            className="text-gray-600 hover:text-gray-900 text-sm"
                          >
                            View
                          </Link>
                          {agent.status === 'active' && (
                            <button
                              onClick={() => handleToggleKiosk(agent)}
                              disabled={updating === agent.id}
                              className={`px-3 py-1 rounded-lg text-sm font-medium transition-colors disabled:opacity-50 ${
                                agent.is_kiosk_mode
                                  ? 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                                  : 'bg-gradient-to-r from-red-500 to-rose-600 text-white hover:from-red-600 hover:to-rose-700'
                              }`}
                            >
                              {updating === agent.id ? '...' : agent.is_kiosk_mode ? 'Disable Kiosk' : 'Enable Kiosk'}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {filteredAgents.length === 0 && (
            <div className="text-center py-12">
              <UserGroupIcon className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500">No agents found</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
