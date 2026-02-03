'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ExclamationTriangleIcon,
  ArrowLeftIcon,
  MagnifyingGlassIcon,
  PlusIcon,
  ClockIcon,
  CheckCircleIcon,
  XCircleIcon,
  UserIcon,
  ChatBubbleLeftRightIcon,
  CalendarIcon,
} from '@heroicons/react/24/outline';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api';

interface TepUserMinimal {
  tep_id: string;
  full_name: string;
  email: string;
  phone: string;
  role: string;
}

interface Escalation {
  id: number;
  escalation_id: string;
  subject: string;
  description: string;
  priority: string;
  priority_display: string;
  status: string;
  status_display: string;
  raised_by_tep_id: string;
  agent_tep_id: string;
  assigned_to_tep_id: string;
  raised_by: TepUserMinimal | null;
  agent: TepUserMinimal | null;
  assigned_to: TepUserMinimal | null;
  resolution_notes: string;
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
}

interface TepUser {
  role: string;
  username: string;
}

export default function EscalationsPage() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<TepUser | null>(null);
  const [escalations, setEscalations] = useState<Escalation[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedEscalation, setSelectedEscalation] = useState<Escalation | null>(null);
  const [resolution, setResolution] = useState('');
  const [resolving, setResolving] = useState(false);

  useEffect(() => {
    const userData = localStorage.getItem('tepUser');
    const token = localStorage.getItem('tepToken');
    
    if (!token || !userData) {
      router.push('/tep');
      return;
    }

    const user = JSON.parse(userData);
    setCurrentUser(user);
    fetchEscalations(token);
  }, [router]);

  const fetchEscalations = async (token: string) => {
    try {
      const res = await fetch(`${API_URL}/tep/escalations/`, {
        headers: { 'Authorization': `Token ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setEscalations(data.results || data);
      }
    } catch (error) {
      console.error('Error fetching escalations:', error);
    } finally {
      setLoading(false);
    }
  };

  const resolveEscalation = async () => {
    if (!selectedEscalation || !resolution.trim()) return;

    const token = localStorage.getItem('tepToken');
    if (!token) return;

    setResolving(true);
    try {
      const res = await fetch(`${API_URL}/tep/escalations/${selectedEscalation.id}/resolve/`, {
        method: 'POST',
        headers: {
          'Authorization': `Token ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ resolution_notes: resolution }),
      });

      if (res.ok) {
        const updatedEscalation = await res.json();
        setEscalations(escalations.map(e => e.id === selectedEscalation.id ? updatedEscalation : e));
        setSelectedEscalation(null);
        setResolution('');
      }
    } catch (error) {
      console.error('Error resolving escalation:', error);
    } finally {
      setResolving(false);
    }
  };

  const filteredEscalations = escalations.filter(escalation => {
    const matchesSearch = 
      escalation.subject?.toLowerCase().includes(search.toLowerCase()) ||
      escalation.description?.toLowerCase().includes(search.toLowerCase()) ||
      escalation.raised_by?.full_name?.toLowerCase().includes(search.toLowerCase()) ||
      escalation.agent?.full_name?.toLowerCase().includes(search.toLowerCase());
    
    const matchesStatus = statusFilter === 'all' || escalation.status === statusFilter;
    
    return matchesSearch && matchesStatus;
  });

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'open':
        return 'bg-red-100 text-red-700';
      case 'in_progress':
        return 'bg-yellow-100 text-yellow-700';
      case 'resolved':
        return 'bg-red-100 text-red-700';
      case 'closed':
        return 'bg-gray-100 text-gray-700';
      default:
        return 'bg-gray-100 text-gray-700';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'open':
        return <ExclamationTriangleIcon className="w-4 h-4" />;
      case 'in_progress':
        return <ClockIcon className="w-4 h-4" />;
      case 'resolved':
        return <CheckCircleIcon className="w-4 h-4" />;
      case 'closed':
        return <XCircleIcon className="w-4 h-4" />;
      default:
        return null;
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'urgent':
        return 'bg-red-500';
      case 'high':
        return 'bg-orange-500';
      case 'medium':
        return 'bg-yellow-500';
      case 'low':
        return 'bg-blue-500';
      default:
        return 'bg-gray-500';
    }
  };

  const canCreateEscalation = currentUser?.role === 'agent' || currentUser?.role === 'team_leader';
  const canResolve = ['super_admin', 'admin', 'community_manager'].includes(currentUser?.role || '');

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-red-200 border-t-red-600 rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">Loading escalations...</p>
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
                <h1 className="text-xl font-bold text-gray-900">Escalations</h1>
                <p className="text-sm text-gray-500">{escalations.length} total escalations</p>
              </div>
            </div>
            {canCreateEscalation && (
              <Link
                href="/tep/escalate"
                className="flex items-center gap-2 bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg font-medium transition-colors"
              >
                <PlusIcon className="w-5 h-5" />
                New Escalation
              </Link>
            )}
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {['open', 'in_progress', 'resolved', 'closed'].map((status) => (
            <div key={status} className="bg-white rounded-xl p-4 shadow-sm border border-gray-200">
              <div className="flex items-center gap-2 mb-2">
                <span className={`p-1.5 rounded-lg ${getStatusColor(status)}`}>
                  {getStatusIcon(status)}
                </span>
                <span className="text-sm font-medium text-gray-600 capitalize">
                  {status.replace('_', ' ')}
                </span>
              </div>
              <p className="text-2xl font-bold text-gray-900">
                {escalations.filter(e => e.status === status).length}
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
                placeholder="Search escalations..."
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
              <option value="open">Open</option>
              <option value="in_progress">In Progress</option>
              <option value="resolved">Resolved</option>
              <option value="closed">Closed</option>
            </select>
          </div>
        </div>

        {/* Escalations List */}
        <div className="space-y-4">
          {filteredEscalations.length === 0 ? (
            <div className="bg-white rounded-xl p-12 text-center shadow-sm border border-gray-200">
              <ExclamationTriangleIcon className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No Escalations Found</h3>
              <p className="text-gray-500 mb-4">
                {search || statusFilter !== 'all' 
                  ? 'Try adjusting your filters' 
                  : 'No escalations have been created yet'}
              </p>
            </div>
          ) : (
            filteredEscalations.map((escalation) => (
              <div
                key={escalation.id}
                className="bg-white rounded-xl p-6 shadow-sm border border-gray-200 hover:shadow-md transition-shadow cursor-pointer"
                onClick={() => setSelectedEscalation(escalation)}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-4">
                    <div className={`w-2 h-full min-h-[60px] rounded-full ${getPriorityColor(escalation.priority)}`}></div>
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="font-semibold text-gray-900">{escalation.subject}</h3>
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium flex items-center gap-1 ${getStatusColor(escalation.status)}`}>
                          {getStatusIcon(escalation.status)}
                          {escalation.status.replace('_', ' ')}
                        </span>
                      </div>
                      <p className="text-sm text-gray-600 line-clamp-2 mb-2">{escalation.description}</p>
                      <div className="flex flex-wrap gap-4 text-sm text-gray-500">
                        <span className="flex items-center gap-1">
                          <UserIcon className="w-4 h-4" />
                          Raised by: {escalation.raised_by?.full_name || 'Unknown'}
                        </span>
                        {escalation.agent && (
                          <span className="flex items-center gap-1">
                            <ExclamationTriangleIcon className="w-4 h-4" />
                            Agent: {escalation.agent.full_name}
                          </span>
                        )}
                        <span className="flex items-center gap-1">
                          <CalendarIcon className="w-4 h-4" />
                          {new Date(escalation.created_at).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  </div>
                  <span className={`text-xs font-bold px-2 py-1 rounded uppercase ${
                    escalation.priority === 'urgent' ? 'bg-red-100 text-red-700' :
                    escalation.priority === 'high' ? 'bg-orange-100 text-orange-700' :
                    escalation.priority === 'medium' ? 'bg-yellow-100 text-yellow-700' :
                    'bg-red-100 text-red-700'
                  }`}>
                    {escalation.priority}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Escalation Detail Modal */}
      {selectedEscalation && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex items-start justify-between mb-6">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${getStatusColor(selectedEscalation.status)}`}>
                      {selectedEscalation.status.replace('_', ' ')}
                    </span>
                    <span className={`text-xs font-bold px-2 py-0.5 rounded uppercase ${
                      selectedEscalation.priority === 'urgent' ? 'bg-red-100 text-red-700' :
                      selectedEscalation.priority === 'high' ? 'bg-orange-100 text-orange-700' :
                      selectedEscalation.priority === 'medium' ? 'bg-yellow-100 text-yellow-700' :
                      'bg-red-100 text-red-700'
                    }`}>
                      {selectedEscalation.priority}
                    </span>
                  </div>
                  <h2 className="text-xl font-bold text-gray-900">{selectedEscalation.subject}</h2>
                </div>
                <button
                  onClick={() => {
                    setSelectedEscalation(null);
                    setResolution('');
                  }}
                  className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  <XCircleIcon className="w-6 h-6 text-gray-400" />
                </button>
              </div>

              <div className="space-y-4">
                {/* Agent Info */}
                {selectedEscalation.agent && (
                  <div className="bg-red-50 border border-red-200 p-3 rounded-lg">
                    <p className="text-sm text-red-600 font-medium mb-1">Agent with Issue</p>
                    <p className="font-semibold text-gray-900">{selectedEscalation.agent.full_name}</p>
                    <p className="text-sm text-gray-600">{selectedEscalation.agent.tep_id}</p>
                  </div>
                )}

                <div>
                  <p className="text-sm text-gray-500 mb-1">Description</p>
                  <p className="text-gray-700 bg-gray-50 p-3 rounded-lg">{selectedEscalation.description}</p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-gray-500">Raised By</p>
                    <p className="font-medium">{selectedEscalation.raised_by?.full_name || 'Unknown'}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-500">Created</p>
                    <p className="font-medium">
                      {new Date(selectedEscalation.created_at).toLocaleString()}
                    </p>
                  </div>
                </div>

                {selectedEscalation.resolution_notes && (
                  <div>
                    <p className="text-sm text-gray-500 mb-1">Resolution</p>
                    <p className="text-gray-700 bg-red-50 border border-red-200 p-3 rounded-lg">
                      {selectedEscalation.resolution_notes}
                    </p>
                    {selectedEscalation.resolved_at && (
                      <p className="text-xs text-gray-500 mt-1">
                        Resolved on {new Date(selectedEscalation.resolved_at).toLocaleString()}
                      </p>
                    )}
                  </div>
                )}

                {/* Resolution Form */}
                {canResolve && selectedEscalation.status !== 'resolved' && selectedEscalation.status !== 'closed' && (
                  <div className="pt-4 border-t">
                    <p className="text-sm font-medium text-gray-700 mb-2">Resolve Escalation</p>
                    <textarea
                      value={resolution}
                      onChange={(e) => setResolution(e.target.value)}
                      rows={3}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg text-gray-900 bg-white focus:ring-2 focus:ring-red-500 focus:border-red-500 mb-3"
                      placeholder="Enter resolution details..."
                    />
                    <button
                      onClick={resolveEscalation}
                      disabled={resolving || !resolution.trim()}
                      className="w-full bg-red-600 hover:bg-red-700 text-white font-medium py-2 px-4 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                    >
                      {resolving ? (
                        <>
                          <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                          Resolving...
                        </>
                      ) : (
                        <>
                          <CheckCircleIcon className="w-5 h-5" />
                          Mark as Resolved
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
