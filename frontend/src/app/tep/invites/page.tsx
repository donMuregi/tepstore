'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  LinkIcon,
  PlusIcon,
  ClipboardDocumentIcon,
  TrashIcon,
  CheckCircleIcon,
  ClockIcon,
  XCircleIcon,
  ArrowLeftIcon,
  UserGroupIcon,
} from '@heroicons/react/24/outline';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api';

interface InviteLink {
  id: number;
  invite_code: string;
  team_leader_tep_id: string;
  community_manager_tep_id: string;
  status: string;
  status_display: string;
  is_valid: boolean;
  invite_url: string;
  used_by: { tep_id: string; full_name: string } | null;
  used_at: string | null;
  expires_at: string;
  created_at: string;
}

interface InviteStats {
  total_created: number;
  active: number;
  used: number;
  expired: number;
  revoked: number;
  remaining_slots: number;
}

export default function InviteLinksPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [invites, setInvites] = useState<InviteLink[]>([]);
  const [stats, setStats] = useState<InviteStats | null>(null);
  const [expiryDays, setExpiryDays] = useState(7);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  useEffect(() => {
    const token = localStorage.getItem('tepToken');
    if (!token) {
      router.push('/tep');
      return;
    }
    fetchInvites(token);
    fetchStats(token);
  }, [router]);

  const fetchInvites = async (token: string) => {
    try {
      const res = await fetch(`${API_URL}/tep/invite-links/`, {
        headers: { 'Authorization': `Token ${token}` },
      });
      const data = await res.json();
      setInvites(data.results || data || []);
    } catch (error) {
      console.error('Error fetching invites:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchStats = async (token: string) => {
    try {
      const res = await fetch(`${API_URL}/tep/invite-links/stats/`, {
        headers: { 'Authorization': `Token ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setStats(data.stats);
      }
    } catch (error) {
      console.error('Error fetching stats:', error);
    }
  };

  const createInvite = async () => {
    const token = localStorage.getItem('tepToken');
    if (!token) return;

    setCreating(true);
    try {
      const res = await fetch(`${API_URL}/tep/invite-links/`, {
        method: 'POST',
        headers: {
          'Authorization': `Token ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ expires_in_days: expiryDays }),
      });
      
      const data = await res.json();
      if (res.ok) {
        setShowCreateModal(false);
        fetchInvites(token);
        fetchStats(token);
      } else {
        alert(data.error || data.detail || 'Failed to create invite');
      }
    } catch (error) {
      alert('Error creating invite');
    } finally {
      setCreating(false);
    }
  };

  const revokeInvite = async (id: number) => {
    if (!confirm('Are you sure you want to revoke this invite link?')) return;

    const token = localStorage.getItem('tepToken');
    if (!token) return;

    try {
      const res = await fetch(`${API_URL}/tep/invite-links/${id}/revoke/`, {
        method: 'POST',
        headers: { 'Authorization': `Token ${token}` },
      });
      
      if (res.ok) {
        fetchInvites(token);
        fetchStats(token);
      }
    } catch (error) {
      alert('Error revoking invite');
    }
  };

  const copyToClipboard = async (invite: InviteLink) => {
    const fullUrl = `${window.location.origin}/tep/join/${invite.invite_code}`;
    await navigator.clipboard.writeText(fullUrl);
    setCopiedId(invite.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const statusColors: { [key: string]: string } = {
    active: 'bg-green-100 text-green-700',
    used: 'bg-red-100 text-red-700',
    expired: 'bg-gray-100 text-gray-700',
    revoked: 'bg-red-100 text-red-700',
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
        <div className="max-w-5xl mx-auto px-4 py-4">
          <div className="flex items-center gap-4">
            <Link href="/tep/dashboard" className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
              <ArrowLeftIcon className="w-5 h-5 text-gray-600" />
            </Link>
            <div>
              <h1 className="text-xl font-bold text-gray-900">Invite Links</h1>
              <p className="text-sm text-gray-500">Manage agent invite links</p>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 py-8">
        {/* Stats */}
        {stats && (
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-8">
            <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
              <p className="text-2xl font-bold text-gray-900">{stats.remaining_slots}</p>
              <p className="text-sm text-gray-500">Slots Left</p>
            </div>
            <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
              <p className="text-2xl font-bold text-green-600">{stats.active}</p>
              <p className="text-sm text-gray-500">Active</p>
            </div>
            <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
              <p className="text-2xl font-bold text-red-600">{stats.used}</p>
              <p className="text-sm text-gray-500">Used</p>
            </div>
            <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
              <p className="text-2xl font-bold text-gray-600">{stats.expired}</p>
              <p className="text-sm text-gray-500">Expired</p>
            </div>
            <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
              <p className="text-2xl font-bold text-red-600">{stats.revoked}</p>
              <p className="text-sm text-gray-500">Revoked</p>
            </div>
          </div>
        )}

        {/* Create Button */}
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-lg font-semibold text-gray-900">Your Invite Links</h2>
          <button
            onClick={() => setShowCreateModal(true)}
            disabled={stats?.remaining_slots === 0}
            className="flex items-center gap-2 bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <PlusIcon className="w-5 h-5" />
            Create Invite Link
          </button>
        </div>

        {/* Invite List */}
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          {invites.length === 0 ? (
            <div className="p-12 text-center">
              <LinkIcon className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No invite links yet</h3>
              <p className="text-gray-500 mb-4">Create your first invite link to start onboarding agents</p>
              <button
                onClick={() => setShowCreateModal(true)}
                className="inline-flex items-center gap-2 bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg font-medium transition-colors"
              >
                <PlusIcon className="w-5 h-5" />
                Create First Invite
              </button>
            </div>
          ) : (
            <div className="divide-y divide-gray-200">
              {invites.map((invite) => (
                <div key={invite.id} className="p-4 hover:bg-gray-50">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <code className="text-sm text-gray-900 bg-gray-100 px-2 py-1 rounded font-mono">
                          {invite.invite_code.substring(0, 16)}...
                        </code>
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${statusColors[invite.status]}`}>
                          {invite.status_display}
                        </span>
                      </div>
                      <div className="text-sm text-gray-500 space-y-1">
                        <p>Created: {new Date(invite.created_at).toLocaleDateString()}</p>
                        <p>Expires: {new Date(invite.expires_at).toLocaleDateString()}</p>
                        {invite.used_by && (
                          <p className="text-red-600">
                            Used by: {invite.used_by.full_name} ({invite.used_by.tep_id})
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {invite.status === 'active' && (
                        <>
                          <button
                            onClick={() => copyToClipboard(invite)}
                            className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            title="Copy link"
                          >
                            {copiedId === invite.id ? (
                              <CheckCircleIcon className="w-5 h-5 text-red-600" />
                            ) : (
                              <ClipboardDocumentIcon className="w-5 h-5" />
                            )}
                          </button>
                          <button
                            onClick={() => revokeInvite(invite.id)}
                            className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            title="Revoke link"
                          >
                            <TrashIcon className="w-5 h-5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Create Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6">
            <h3 className="text-lg font-bold text-gray-900 mb-4">Create Invite Link</h3>
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Link expires in
              </label>
              <select
                value={expiryDays}
                onChange={(e) => setExpiryDays(Number(e.target.value))}
                className="w-full border border-gray-300 rounded-lg px-4 py-2 text-gray-900 bg-white focus:ring-2 focus:ring-red-500 focus:border-red-500"
              >
                <option value={1}>1 day</option>
                <option value={3}>3 days</option>
                <option value={7}>7 days</option>
                <option value={14}>14 days</option>
                <option value={30}>30 days</option>
              </select>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => setShowCreateModal(false)}
                className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={createInvite}
                disabled={creating}
                className="flex-1 px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg font-medium transition-colors disabled:opacity-50"
              >
                {creating ? 'Creating...' : 'Create Link'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
