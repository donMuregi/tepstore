'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  DocumentCheckIcon,
  CheckCircleIcon,
  XCircleIcon,
  ClockIcon,
  EyeIcon,
  ArrowLeftIcon,
  UserIcon,
  PhoneIcon,
  EnvelopeIcon,
  IdentificationIcon,
} from '@heroicons/react/24/outline';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api';

interface KYCSubmission {
  id: number;
  submission_id: string;
  submission_type: string;
  submission_type_display: string;
  full_name: string;
  email: string;
  phone: string;
  passport_photo: string;
  national_id_number: string;
  national_id_front: string;
  national_id_back: string;
  parent_tep_id: string;
  approver_tep_id: string;
  status: string;
  status_display: string;
  rejection_reason: string;
  submitted_at: string;
}

export default function KYCReviewPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [submissions, setSubmissions] = useState<KYCSubmission[]>([]);
  const [selectedSubmission, setSelectedSubmission] = useState<KYCSubmission | null>(null);
  const [reviewing, setReviewing] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [filter, setFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('pending');

  useEffect(() => {
    const token = localStorage.getItem('tepToken');
    if (!token) {
      router.push('/tep');
      return;
    }
    fetchSubmissions(token);
  }, [router]);

  const fetchSubmissions = async (token: string) => {
    try {
      const res = await fetch(`${API_URL}/tep/kyc/`, {
        headers: { 'Authorization': `Token ${token}` },
      });
      const data = await res.json();
      setSubmissions(data.results || data || []);
    } catch (error) {
      console.error('Error fetching submissions:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleReview = async (action: 'approve' | 'reject') => {
    if (!selectedSubmission) return;
    if (action === 'reject' && !rejectionReason.trim()) {
      alert('Please provide a rejection reason');
      return;
    }

    const token = localStorage.getItem('tepToken');
    if (!token) return;

    setReviewing(true);
    try {
      const res = await fetch(`${API_URL}/tep/kyc/${selectedSubmission.id}/review/`, {
        method: 'POST',
        headers: {
          'Authorization': `Token ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action,
          rejection_reason: rejectionReason,
        }),
      });

      const data = await res.json();
      if (res.ok || data.success) {
        const msg = typeof data.message === 'string' ? data.message : 'KYC reviewed successfully';
        alert(msg);
        setSelectedSubmission(null);
        setRejectionReason('');
        fetchSubmissions(token);
      } else {
        const errMsg = typeof data.error === 'string' ? data.error : 
                       typeof data.detail === 'string' ? data.detail : 
                       JSON.stringify(data);
        alert(errMsg || 'Review failed');
      }
    } catch (error) {
      alert('Error processing review');
    } finally {
      setReviewing(false);
    }
  };

  const filteredSubmissions = submissions.filter((s) => {
    if (filter === 'all') return true;
    return s.status === filter;
  });

  const statusColors: { [key: string]: string } = {
    pending: 'bg-yellow-100 text-yellow-700',
    approved: 'bg-green-100 text-green-700',
    rejected: 'bg-red-100 text-red-700',
    under_review: 'bg-red-100 text-red-700',
  };

  const statusIcons: { [key: string]: React.ComponentType<{ className?: string }> } = {
    pending: ClockIcon,
    approved: CheckCircleIcon,
    rejected: XCircleIcon,
    under_review: EyeIcon,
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
        <div className="max-w-6xl mx-auto px-4 py-4">
          <div className="flex items-center gap-4">
            <Link href="/tep/dashboard" className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
              <ArrowLeftIcon className="w-5 h-5 text-gray-600" />
            </Link>
            <div>
              <h1 className="text-xl font-bold text-gray-900">KYC Review</h1>
              <p className="text-sm text-gray-500">Review and approve agent applications</p>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-8">
        {/* Filters */}
        <div className="flex gap-2 mb-6">
          {(['pending', 'approved', 'rejected', 'all'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                filter === f
                  ? 'bg-red-600 text-white'
                  : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'
              }`}
            >
              {f.charAt(0).toUpperCase() + f.slice(1)}
              {f === 'pending' && (
                <span className="ml-2 bg-white/20 px-2 py-0.5 rounded-full text-xs">
                  {submissions.filter((s) => s.status === 'pending').length}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Submissions Grid */}
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredSubmissions.length === 0 ? (
            <div className="col-span-full bg-white rounded-xl border border-gray-200 p-12 text-center">
              <DocumentCheckIcon className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No submissions</h3>
              <p className="text-gray-500">No KYC submissions match this filter</p>
            </div>
          ) : (
            filteredSubmissions.map((submission) => {
              const StatusIcon = statusIcons[submission.status] || ClockIcon;
              return (
                <div
                  key={submission.id}
                  className="bg-white rounded-xl border border-gray-200 p-4 hover:shadow-md transition-shadow cursor-pointer"
                  onClick={() => setSelectedSubmission(submission)}
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-3">
                      {submission.passport_photo ? (
                        <img
                          src={submission.passport_photo}
                          alt={submission.full_name}
                          className="w-12 h-12 rounded-full object-cover"
                        />
                      ) : (
                        <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center">
                          <UserIcon className="w-6 h-6 text-gray-400" />
                        </div>
                      )}
                      <div>
                        <h3 className="font-medium text-gray-900">{submission.full_name}</h3>
                        <p className="text-sm text-gray-500">{submission.submission_type_display}</p>
                      </div>
                    </div>
                  </div>
                  <div className="text-sm text-gray-500 space-y-1">
                    <p className="flex items-center gap-2">
                      <PhoneIcon className="w-4 h-4" />
                      {submission.phone}
                    </p>
                    <p className="flex items-center gap-2">
                      <EnvelopeIcon className="w-4 h-4" />
                      {submission.email}
                    </p>
                  </div>
                  <p className="text-xs text-gray-400 mt-3">
                    Submitted: {new Date(submission.submitted_at).toLocaleDateString()}
                  </p>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Review Modal */}
      {selectedSubmission && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-2xl w-full my-8">
            <div className="p-6 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-gray-900">Review KYC Submission</h3>
                <button
                  onClick={() => {
                    setSelectedSubmission(null);
                    setRejectionReason('');
                  }}
                  className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  <XCircleIcon className="w-5 h-5 text-gray-500" />
                </button>
              </div>
            </div>

            <div className="p-6 max-h-[60vh] overflow-y-auto">
              {/* Applicant Info */}
              <div className="grid md:grid-cols-2 gap-6 mb-6">
                <div>
                  <h4 className="text-sm font-medium text-gray-700 mb-2">Applicant Details</h4>
                  <div className="space-y-2">
                    <p className="flex items-center gap-2 text-gray-900">
                      <UserIcon className="w-4 h-4 text-gray-400" />
                      <span className="font-medium">{selectedSubmission.full_name}</span>
                    </p>
                    <p className="flex items-center gap-2 text-gray-900">
                      <PhoneIcon className="w-4 h-4 text-gray-400" />
                      {selectedSubmission.phone}
                    </p>
                    <p className="flex items-center gap-2 text-gray-900">
                      <EnvelopeIcon className="w-4 h-4 text-gray-400" />
                      {selectedSubmission.email}
                    </p>
                    <p className="flex items-center gap-2 text-gray-900">
                      <IdentificationIcon className="w-4 h-4 text-gray-400" />
                      {selectedSubmission.national_id_number}
                    </p>
                  </div>
                </div>
                <div>
                  <h4 className="text-sm font-medium text-gray-700 mb-2">Attribution</h4>
                  <div className="space-y-2 text-sm">
                    <p><span className="text-gray-600">Submission ID:</span> <span className="text-gray-900 font-medium">{selectedSubmission.submission_id}</span></p>
                    <p><span className="text-gray-600">Type:</span> <span className="text-gray-900 font-medium">{selectedSubmission.submission_type_display}</span></p>
                    <p><span className="text-gray-600">Parent TEP ID:</span> <span className="text-gray-900 font-medium">{selectedSubmission.parent_tep_id}</span></p>
                    <p><span className="text-gray-600">Submitted:</span> <span className="text-gray-900 font-medium">{new Date(selectedSubmission.submitted_at).toLocaleString()}</span></p>
                  </div>
                </div>
              </div>

              {/* Documents */}
              <div className="mb-6">
                <h4 className="text-sm font-medium text-gray-500 mb-3">Documents</h4>
                <div className="grid grid-cols-3 gap-4">
                  {selectedSubmission.passport_photo && (
                    <div>
                      <p className="text-xs text-gray-500 mb-1">Passport Photo</p>
                      <img
                        src={selectedSubmission.passport_photo}
                        alt="Passport"
                        className="w-full h-32 object-cover rounded-lg border"
                      />
                    </div>
                  )}
                  {selectedSubmission.national_id_front && (
                    <div>
                      <p className="text-xs text-gray-500 mb-1">ID Front</p>
                      <img
                        src={selectedSubmission.national_id_front}
                        alt="ID Front"
                        className="w-full h-32 object-cover rounded-lg border"
                      />
                    </div>
                  )}
                  {selectedSubmission.national_id_back && (
                    <div>
                      <p className="text-xs text-gray-500 mb-1">ID Back</p>
                      <img
                        src={selectedSubmission.national_id_back}
                        alt="ID Back"
                        className="w-full h-32 object-cover rounded-lg border"
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* Rejection Reason */}
              {selectedSubmission.status === 'pending' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Rejection Reason (required if rejecting)
                  </label>
                  <textarea
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    className="w-full border border-gray-300 rounded-lg px-4 py-2 text-gray-900 bg-white focus:ring-2 focus:ring-red-500 focus:border-red-500"
                    rows={3}
                    placeholder="Enter reason for rejection..."
                  />
                </div>
              )}
            </div>

            {/* Actions */}
            {selectedSubmission.status === 'pending' && (
              <div className="p-6 border-t border-gray-200 flex gap-3">
                <button
                  onClick={() => handleReview('reject')}
                  disabled={reviewing}
                  className="flex-1 px-4 py-2 border border-red-300 text-red-600 rounded-lg hover:bg-red-50 transition-colors disabled:opacity-50"
                >
                  Reject
                </button>
                <button
                  onClick={() => handleReview('approve')}
                  disabled={reviewing}
                  className="flex-1 px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg font-medium transition-colors disabled:opacity-50"
                >
                  {reviewing ? 'Processing...' : 'Approve'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
