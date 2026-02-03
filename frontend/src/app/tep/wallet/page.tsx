'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  WalletIcon,
  ArrowLeftIcon,
  ArrowUpIcon,
  ArrowDownIcon,
  BanknotesIcon,
  CalendarIcon,
  ClockIcon,
  CheckCircleIcon,
  XCircleIcon,
} from '@heroicons/react/24/outline';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api';

interface WalletData {
  id: number;
  balance: number;
  total_earnings: number;
  total_fees_deducted: number;
  total_withdrawn: number;
  pending_balance: number;
  admin_fee_applied_this_cycle: boolean;
  next_settlement_date: string | null;
  last_updated: string;
}

interface Transaction {
  id: number;
  transaction_id: string;
  type: 'commission' | 'admin_fee' | 'settlement' | 'bonus' | 'adjustment';
  amount: number;
  balance_after: number;
  description: string;
  status: string;
  created_at: string;
}

export default function WalletPage() {
  const router = useRouter();
  const [wallet, setWallet] = useState<WalletData | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [withdrawing, setWithdrawing] = useState(false);
  const [showWithdrawModal, setShowWithdrawModal] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [withdrawPhone, setWithdrawPhone] = useState('');
  const [withdrawError, setWithdrawError] = useState('');
  const [withdrawSuccess, setWithdrawSuccess] = useState(false);

  useEffect(() => {
    const userData = localStorage.getItem('tepUser');
    const token = localStorage.getItem('tepToken');
    
    if (!token || !userData) {
      router.push('/tep');
      return;
    }

    const user = JSON.parse(userData);
    if (user.role !== 'agent') {
      router.push('/tep/dashboard');
      return;
    }
    
    fetchWallet(token);
  }, [router]);

  const fetchWallet = async (token: string) => {
    try {
      const res = await fetch(`${API_URL}/tep/wallet/`, {
        headers: { 'Authorization': `Token ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setWallet(data.wallet);
        setTransactions(data.transactions || []);
      }
    } catch (error) {
      console.error('Error fetching wallet:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleWithdraw = async () => {
    const token = localStorage.getItem('tepToken');
    if (!token) return;

    const amount = parseFloat(withdrawAmount);
    if (!amount || amount <= 0) {
      setWithdrawError('Please enter a valid amount');
      return;
    }
    if (wallet && amount > wallet.balance) {
      setWithdrawError('Insufficient balance');
      return;
    }
    if (!withdrawPhone) {
      setWithdrawError('Please enter your M-Pesa phone number');
      return;
    }

    setWithdrawing(true);
    setWithdrawError('');

    try {
      const res = await fetch(`${API_URL}/tep/wallet/withdraw/`, {
        method: 'POST',
        headers: {
          'Authorization': `Token ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount,
          phone: withdrawPhone,
        }),
      });

      const data = await res.json();

      if (res.ok) {
        setWithdrawSuccess(true);
        setWallet(data.wallet);
        fetchWallet(token);
      } else {
        setWithdrawError(data.error || 'Withdrawal failed');
      }
    } catch (error) {
      setWithdrawError('Connection error. Please try again.');
    } finally {
      setWithdrawing(false);
    }
  };

  const getTransactionIcon = (type: string) => {
    switch (type) {
      case 'commission':
      case 'bonus':
        return <ArrowDownIcon className="w-5 h-5 text-green-600" />;
      case 'admin_fee':
        return <BanknotesIcon className="w-5 h-5 text-red-600" />;
      case 'settlement':
        return <ArrowUpIcon className="w-5 h-5 text-blue-600" />;
      default:
        return <WalletIcon className="w-5 h-5 text-gray-600" />;
    }
  };

  const getTransactionColor = (type: string, amount: number) => {
    if (amount > 0) return 'text-green-600';
    if (type === 'admin_fee') return 'text-red-600';
    return 'text-gray-600';
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'completed':
        return <span className="flex items-center gap-1 text-xs text-red-600"><CheckCircleIcon className="w-3 h-3" />Completed</span>;
      case 'pending':
        return <span className="flex items-center gap-1 text-xs text-yellow-600"><ClockIcon className="w-3 h-3" />Pending</span>;
      case 'failed':
        return <span className="flex items-center gap-1 text-xs text-red-600"><XCircleIcon className="w-3 h-3" />Failed</span>;
      default:
        return null;
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-red-200 border-t-red-600 rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">Loading wallet...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-gradient-to-r from-red-600 to-rose-600">
        <div className="max-w-4xl mx-auto px-4 py-6">
          <div className="flex items-center gap-4 mb-6">
            <Link href="/tep/dashboard" className="p-2 hover:bg-white/10 rounded-lg transition-colors">
              <ArrowLeftIcon className="w-5 h-5 text-white" />
            </Link>
            <h1 className="text-xl font-bold text-white">My Wallet</h1>
          </div>

          {/* Balance Card */}
          <div className="bg-white/10 backdrop-blur rounded-2xl p-6 text-white">
            <p className="text-sm opacity-80 mb-1">Available Balance</p>
            <p className="text-4xl font-bold mb-4">KES {wallet?.balance?.toLocaleString() || '0'}</p>
            <div className="grid grid-cols-3 gap-4 text-sm">
              <div>
                <p className="opacity-80">Total Earned</p>
                <p className="font-semibold">KES {wallet?.total_earnings?.toLocaleString() || '0'}</p>
              </div>
              <div>
                <p className="opacity-80">Admin Fees</p>
                <p className="font-semibold">KES {wallet?.total_fees_deducted?.toLocaleString() || '0'}</p>
              </div>
              <div>
                <p className="opacity-80">Withdrawn</p>
                <p className="font-semibold">KES {wallet?.total_withdrawn?.toLocaleString() || '0'}</p>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="mt-4">
            <button
              onClick={() => setShowWithdrawModal(true)}
              disabled={!wallet?.balance || wallet.balance < 100}
              className="w-full bg-white text-red-600 font-semibold py-3 px-4 rounded-xl hover:bg-gray-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              <ArrowUpIcon className="w-5 h-5" />
              Request Settlement
            </button>
            {wallet?.balance && wallet.balance < 100 && wallet.balance > 0 && (
              <p className="text-white/80 text-sm text-center mt-2">Minimum withdrawal: KES 100</p>
            )}
            {wallet?.balance && wallet.balance < 0 && (
              <p className="text-white/80 text-sm text-center mt-2">Your admin fee will be deducted from future earnings</p>
            )}
          </div>
        </div>
      </div>

      {/* Admin Fee Notice */}
      <div className="max-w-4xl mx-auto px-4 py-4">
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
          <p className="text-sm text-amber-800">
            <strong>Market Access Fee:</strong> A monthly fee of KES 1,000 is automatically deducted from your first earnings each month. This fee maintains your access to the TEP platform and marketplace.
          </p>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-8">
        {/* Transactions */}
        <h2 className="text-lg font-bold text-gray-900 mb-4">Transaction History</h2>
        <div className="space-y-3">
          {transactions.length === 0 ? (
            <div className="bg-white rounded-xl p-8 text-center shadow-sm border border-gray-200">
              <WalletIcon className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No Transactions Yet</h3>
              <p className="text-gray-500">
                Your commission earnings and withdrawals will appear here.
              </p>
            </div>
          ) : (
            transactions.map((tx) => (
              <div
                key={tx.id}
                className="bg-white rounded-xl p-4 shadow-sm border border-gray-200"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                      tx.type === 'commission' || tx.type === 'bonus' 
                        ? 'bg-green-100' 
                        : tx.type === 'admin_fee' 
                        ? 'bg-red-100' 
                        : tx.type === 'settlement'
                        ? 'bg-blue-100'
                        : 'bg-gray-100'
                    }`}>
                      {getTransactionIcon(tx.type)}
                    </div>
                    <div>
                      <p className="font-medium text-gray-900">{tx.description}</p>
                      <div className="flex items-center gap-2 text-sm text-gray-500">
                        <span className="flex items-center gap-1">
                          <CalendarIcon className="w-3 h-3" />
                          {new Date(tx.created_at).toLocaleDateString()}
                        </span>
                        {tx.transaction_id && (
                          <span className="font-mono text-xs bg-gray-100 px-2 py-0.5 rounded">
                            {tx.transaction_id}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className={`font-bold ${getTransactionColor(tx.type, tx.amount)}`}>
                      {tx.amount > 0 ? '+' : ''}KES {Math.abs(tx.amount)?.toLocaleString()}
                    </p>
                    <p className="text-xs text-gray-500">
                      Bal: KES {tx.balance_after?.toLocaleString()}
                    </p>
                    {getStatusBadge(tx.status)}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Withdraw Modal */}
      {showWithdrawModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6">
            {withdrawSuccess ? (
              <div className="text-center">
                <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <CheckCircleIcon className="w-8 h-8 text-red-600" />
                </div>
                <h2 className="text-xl font-bold text-gray-900 mb-2">Withdrawal Initiated!</h2>
                <p className="text-gray-600 mb-6">
                  Your withdrawal request has been submitted. You will receive an M-Pesa notification shortly.
                </p>
                <button
                  onClick={() => {
                    setShowWithdrawModal(false);
                    setWithdrawSuccess(false);
                    setWithdrawAmount('');
                    setWithdrawPhone('');
                  }}
                  className="w-full bg-red-600 hover:bg-red-700 text-white font-semibold py-3 rounded-xl transition-colors"
                >
                  Done
                </button>
              </div>
            ) : (
              <>
                <h2 className="text-xl font-bold text-gray-900 mb-4">Withdraw to M-Pesa</h2>
                
                {withdrawError && (
                  <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm mb-4">
                    {withdrawError}
                  </div>
                )}

                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Amount (KES)
                    </label>
                    <input
                      type="number"
                      value={withdrawAmount}
                      onChange={(e) => setWithdrawAmount(e.target.value)}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg text-gray-900 bg-white focus:ring-2 focus:ring-red-500 focus:border-red-500"
                      placeholder="Enter amount"
                      min="100"
                      max={wallet?.balance}
                    />
                    <p className="text-sm text-gray-500 mt-1">
                      Available: KES {wallet?.balance?.toLocaleString() || 0}
                    </p>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      M-Pesa Phone Number
                    </label>
                    <input
                      type="tel"
                      value={withdrawPhone}
                      onChange={(e) => setWithdrawPhone(e.target.value)}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg text-gray-900 bg-white focus:ring-2 focus:ring-red-500 focus:border-red-500"
                      placeholder="e.g., 0712345678"
                    />
                  </div>
                </div>

                <div className="flex gap-3 mt-6">
                  <button
                    onClick={() => {
                      setShowWithdrawModal(false);
                      setWithdrawAmount('');
                      setWithdrawPhone('');
                      setWithdrawError('');
                    }}
                    className="flex-1 border border-gray-300 text-gray-700 font-medium py-3 rounded-xl hover:bg-gray-50 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleWithdraw}
                    disabled={withdrawing}
                    className="flex-1 bg-red-600 hover:bg-red-700 text-white font-semibold py-3 rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                  >
                    {withdrawing ? (
                      <>
                        <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        Processing...
                      </>
                    ) : (
                      'Withdraw'
                    )}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
