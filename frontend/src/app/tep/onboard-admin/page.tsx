'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ShieldCheckIcon,
  ArrowLeftIcon,
  UserIcon,
  PhoneIcon,
  EnvelopeIcon,
  IdentificationIcon,
  CameraIcon,
  CheckCircleIcon,
  ArrowRightIcon,
} from '@heroicons/react/24/outline';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api';

export default function OnboardAdminPage() {
  const router = useRouter();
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
    const token = localStorage.getItem('tepToken');
    const userData = localStorage.getItem('tepUser');
    
    if (!token || !userData) {
      router.push('/tep');
      return;
    }

    const user = JSON.parse(userData);
    if (user.role !== 'super_admin') {
      router.push('/tep/dashboard');
    }
  }, [router]);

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

    const token = localStorage.getItem('tepToken');
    if (!token) {
      router.push('/tep');
      return;
    }

    // Validate files
    if (!files.passport_photo || !files.national_id_front || !files.national_id_back) {
      setError('Please upload all required documents');
      setSubmitting(false);
      return;
    }

    try {
      const formDataObj = new FormData();
      formDataObj.append('full_name', formData.full_name);
      formDataObj.append('email', formData.email);
      formDataObj.append('phone', formData.phone);
      formDataObj.append('national_id_number', formData.national_id_number);
      formDataObj.append('passport_photo', files.passport_photo);
      formDataObj.append('national_id_front', files.national_id_front);
      formDataObj.append('national_id_back', files.national_id_back);
      formDataObj.append('target_role', 'admin');

      const res = await fetch(`${API_URL}/tep/onboard/admin/`, {
        method: 'POST',
        headers: {
          'Authorization': `Token ${token}`,
        },
        body: formDataObj,
      });

      const data = await res.json();

      if (data.success) {
        setSuccess(true);
        setSubmissionId(data.submission_id || data.tep_user_id);
      } else {
        setError(data.error || Object.values(data).flat().join(', ') || 'Submission failed');
      }
    } catch (err) {
      setError('Connection error. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl p-8 max-w-md w-full text-center shadow-lg">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <CheckCircleIcon className="w-8 h-8 text-red-600" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Admin Added!</h1>
          <p className="text-gray-600 mb-4">
            KYC submitted successfully. Review and approve to activate the account.
          </p>
          <div className="bg-gray-50 rounded-lg p-4 mb-6">
            <p className="text-sm text-gray-500">Submission ID</p>
            <p className="font-mono font-medium text-gray-900">{submissionId}</p>
          </div>
          <div className="flex gap-3">
            <Link
              href="/tep/kyc"
              className="flex-1 bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg font-medium transition-colors"
            >
              Review Now
            </Link>
            <button
              onClick={() => {
                setSuccess(false);
                setFormData({ full_name: '', email: '', phone: '', national_id_number: '' });
                setFiles({ passport_photo: null, national_id_front: null, national_id_back: null });
                setPreviews({ passport_photo: null, national_id_front: null, national_id_back: null });
              }}
              className="flex-1 border border-gray-300 text-gray-700 px-4 py-2 rounded-lg font-medium hover:bg-gray-50 transition-colors"
            >
              Add Another
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-2xl mx-auto px-4 py-4">
          <div className="flex items-center gap-4">
            <Link href="/tep/admins" className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
              <ArrowLeftIcon className="w-5 h-5 text-gray-600" />
            </Link>
            <div>
              <h1 className="text-xl font-bold text-gray-900">Onboard Admin</h1>
              <p className="text-sm text-gray-500">Add a new admin to the network</p>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 py-8">
        {/* Role Badge */}
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 mb-6">
          <div className="flex items-center gap-3">
            <ShieldCheckIcon className="w-8 h-8 text-red-600" />
            <div>
              <p className="font-semibold text-red-900">Creating Admin Account</p>
              <p className="text-sm text-red-700">Admins can manage Community Managers and oversee their networks</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 md:p-8">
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
                    placeholder="admin@example.com"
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
                <FileUpload
                  label="Passport Photo"
                  preview={previews.passport_photo}
                  onChange={handleFileChange('passport_photo')}
                  icon={CameraIcon}
                />
                <FileUpload
                  label="ID Front"
                  preview={previews.national_id_front}
                  onChange={handleFileChange('national_id_front')}
                  icon={IdentificationIcon}
                />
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
                  Submit Admin KYC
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
