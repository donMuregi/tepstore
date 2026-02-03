'use client';

import { useState, useEffect, use } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  UserGroupIcon,
  UserIcon,
  PhoneIcon,
  EnvelopeIcon,
  IdentificationIcon,
  CameraIcon,
  CheckCircleIcon,
  XMarkIcon,
  ArrowRightIcon,
} from '@heroicons/react/24/outline';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api';

interface InviteValidation {
  valid: boolean;
  team_leader?: {
    tep_id: string;
    name: string;
  };
  expires_at?: string;
  error?: string;
}

export default function JoinAgentPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params);
  const router = useRouter();
  const [validating, setValidating] = useState(true);
  const [inviteData, setInviteData] = useState<InviteValidation | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');
  const [submissionId, setSubmissionId] = useState('');
  
  const [formData, setFormData] = useState({
    full_name: '',
    email: '',
    phone: '',
    national_id_number: '',
  });
  
  const [files, setFiles] = useState<{
    passport_photo: File | null;
    national_id_front: File | null;
    national_id_back: File | null;
  }>({
    passport_photo: null,
    national_id_front: null,
    national_id_back: null,
  });
  
  const [previews, setPreviews] = useState<{
    passport_photo: string | null;
    national_id_front: string | null;
    national_id_back: string | null;
  }>({
    passport_photo: null,
    national_id_front: null,
    national_id_back: null,
  });

  useEffect(() => {
    validateInvite();
  }, [code]);

  const validateInvite = async () => {
    try {
      const res = await fetch(`${API_URL}/tep/invite/validate/${code}/`);
      const data = await res.json();
      setInviteData(data);
    } catch (err) {
      setInviteData({ valid: false, error: 'Connection error' });
    } finally {
      setValidating(false);
    }
  };

  const handleFileChange = (field: keyof typeof files) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setFiles({ ...files, [field]: file });
      const reader = new FileReader();
      reader.onloadend = () => {
        setPreviews({ ...previews, [field]: reader.result as string });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');

    // Validate files
    if (!files.passport_photo || !files.national_id_front || !files.national_id_back) {
      setError('Please upload all required documents');
      setSubmitting(false);
      return;
    }

    try {
      const formDataObj = new FormData();
      formDataObj.append('invite_code', code);
      formDataObj.append('full_name', formData.full_name);
      formDataObj.append('email', formData.email);
      formDataObj.append('phone', formData.phone);
      formDataObj.append('national_id_number', formData.national_id_number);
      formDataObj.append('passport_photo', files.passport_photo);
      formDataObj.append('national_id_front', files.national_id_front);
      formDataObj.append('national_id_back', files.national_id_back);

      const res = await fetch(`${API_URL}/tep/onboard/agent/`, {
        method: 'POST',
        body: formDataObj,
      });

      const data = await res.json();

      if (data.success) {
        setSuccess(true);
        setSubmissionId(data.submission_id);
      } else {
        setError(data.error || data.invite_code?.[0] || 'Submission failed');
      }
    } catch (err) {
      setError('Connection error. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (validating) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-red-900 via-red-800 to-rose-900 flex items-center justify-center">
        <div className="text-center text-white">
          <div className="w-12 h-12 border-4 border-red-300/30 border-t-red-300 rounded-full animate-spin mx-auto mb-4" />
          <p>Validating invite link...</p>
        </div>
      </div>
    );
  }

  if (!inviteData?.valid) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-red-900 via-red-800 to-rose-900 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl p-8 max-w-md w-full text-center">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <XMarkIcon className="w-8 h-8 text-red-600" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Invalid Invite Link</h1>
          <p className="text-gray-600 mb-6">{inviteData?.error || 'This invite link is not valid or has expired.'}</p>
          <Link
            href="/tep"
            className="inline-flex items-center gap-2 bg-red-600 hover:bg-red-700 text-white px-6 py-3 rounded-lg font-medium transition-colors"
          >
            Go to Login
          </Link>
        </div>
      </div>
    );
  }

  if (success) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-red-900 via-red-800 to-rose-900 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl p-8 max-w-md w-full text-center">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <CheckCircleIcon className="w-8 h-8 text-red-600" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Application Submitted!</h1>
          <p className="text-gray-600 mb-4">
            Your KYC documents have been submitted for review. You will receive your login credentials once approved.
          </p>
          <div className="bg-gray-50 rounded-lg p-4 mb-6">
            <p className="text-sm text-gray-500">Submission ID</p>
            <p className="font-mono font-medium text-gray-900">{submissionId}</p>
          </div>
          <p className="text-sm text-gray-500">
            Questions? Contact your Team Leader or the Community Manager.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-red-900 via-red-800 to-rose-900 py-8 px-4">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-20 h-20 bg-white rounded-2xl mb-4 shadow-lg">
            <img src="/tepstore-logo.png" alt="TEP Digital" className="h-12 w-auto" />
          </div>
          <h1 className="text-3xl font-bold text-white mb-2">Join as TEP Agent</h1>
          <p className="text-red-200">
            You&apos;ve been invited by{' '}
            <span className="font-medium text-white">{inviteData.team_leader?.name}</span>
          </p>
          <p className="text-red-300 text-sm mt-1">
            Team Leader: {inviteData.team_leader?.tep_id}
          </p>
        </div>

        {/* What You Get Section */}
        <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-6 mb-6">
          <h2 className="text-lg font-semibold text-white mb-4">What you get as a TEP Agent</h2>
          <ul className="space-y-3 text-red-100">
            <li className="flex items-start gap-3">
              <CheckCircleIcon className="w-5 h-5 text-green-400 flex-shrink-0 mt-0.5" />
              <span>Access to the TEP Digital marketplace and thousands of products</span>
            </li>
            <li className="flex items-start gap-3">
              <CheckCircleIcon className="w-5 h-5 text-green-400 flex-shrink-0 mt-0.5" />
              <span>Your unique affiliate link to earn commissions on every sale</span>
            </li>
            <li className="flex items-start gap-3">
              <CheckCircleIcon className="w-5 h-5 text-green-400 flex-shrink-0 mt-0.5" />
              <span>Real-time dashboard to track your earnings and performance</span>
            </li>
            <li className="flex items-start gap-3">
              <CheckCircleIcon className="w-5 h-5 text-green-400 flex-shrink-0 mt-0.5" />
              <span>On-demand settlement of your earnings to M-Pesa or bank</span>
            </li>
          </ul>
          <div className="mt-4 pt-4 border-t border-white/20">
            <p className="text-sm text-red-200">
              <strong className="text-white">Market Access Fee:</strong> A monthly fee of KES 1,000 is automatically deducted from your first earnings each month to maintain your access to the TEP platform and marketplace. This fee covers platform maintenance, support, and market enablement services.
            </p>
          </div>
        </div>

        {/* Form */}
        <div className="bg-white rounded-2xl shadow-2xl p-6 md:p-8">
          <form onSubmit={handleSubmit} className="space-y-6">
            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
                {error}
              </div>
            )}

            <div className="grid md:grid-cols-2 gap-6">
              {/* Full Name */}
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Full Name (as per ID)
                </label>
                <div className="relative">
                  <UserIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <input
                    type="text"
                    value={formData.full_name}
                    onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                    className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg text-gray-900 bg-white focus:ring-2 focus:ring-red-500 focus:border-red-500"
                    placeholder="John Doe"
                    required
                  />
                </div>
              </div>

              {/* Phone */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Phone Number
                </label>
                <div className="relative">
                  <PhoneIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <input
                    type="tel"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg text-gray-900 bg-white focus:ring-2 focus:ring-red-500 focus:border-red-500"
                    placeholder="+254700000000"
                    required
                  />
                </div>
              </div>

              {/* Email */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Email Address
                </label>
                <div className="relative">
                  <EnvelopeIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg text-gray-900 bg-white focus:ring-2 focus:ring-red-500 focus:border-red-500"
                    placeholder="john@example.com"
                    required
                  />
                </div>
              </div>

              {/* National ID */}
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  National ID Number
                </label>
                <div className="relative">
                  <IdentificationIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <input
                    type="text"
                    value={formData.national_id_number}
                    onChange={(e) => setFormData({ ...formData, national_id_number: e.target.value })}
                    className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg text-gray-900 bg-white focus:ring-2 focus:ring-red-500 focus:border-red-500"
                    placeholder="12345678"
                    required
                  />
                </div>
              </div>
            </div>

            {/* Document Uploads */}
            <div>
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Upload Documents</h3>
              <div className="grid md:grid-cols-3 gap-4">
                {/* Passport Photo */}
                <FileUpload
                  label="Passport Photo"
                  preview={previews.passport_photo}
                  onChange={handleFileChange('passport_photo')}
                  icon={CameraIcon}
                />
                
                {/* ID Front */}
                <FileUpload
                  label="ID Front"
                  preview={previews.national_id_front}
                  onChange={handleFileChange('national_id_front')}
                  icon={IdentificationIcon}
                />
                
                {/* ID Back */}
                <FileUpload
                  label="ID Back"
                  preview={previews.national_id_back}
                  onChange={handleFileChange('national_id_back')}
                  icon={IdentificationIcon}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-red-600 hover:bg-red-700 text-white font-semibold py-3 px-4 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {submitting ? (
                <>
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Submitting...
                </>
              ) : (
                <>
                  Submit Application
                  <ArrowRightIcon className="w-5 h-5" />
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

function FileUpload({
  label,
  preview,
  onChange,
  icon: Icon,
}: {
  label: string;
  preview: string | null;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  icon: React.ComponentType<{ className?: string }>;
}) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-2">{label}</label>
      <div className="relative">
        <input
          type="file"
          accept="image/*"
          onChange={onChange}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
        />
        <div className={`border-2 border-dashed rounded-lg p-4 text-center transition-colors ${
          preview ? 'border-red-300 bg-red-50' : 'border-gray-300 hover:border-red-400'
        }`}>
          {preview ? (
            <img src={preview} alt={label} className="w-full h-24 object-cover rounded" />
          ) : (
            <>
              <Icon className="w-8 h-8 text-gray-400 mx-auto mb-2" />
              <p className="text-xs text-gray-500">Click to upload</p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
