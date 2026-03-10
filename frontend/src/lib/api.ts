const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api';

interface FetchOptions extends RequestInit {
  token?: string;
}

async function fetchAPI<T>(endpoint: string, options: FetchOptions = {}): Promise<T> {
  const { token, ...fetchOptions } = options;
  
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (token) {
    headers['Authorization'] = `Token ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...fetchOptions,
    headers,
    credentials: 'include',
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    // Handle different Django error formats
    let errorMessage = 'API request failed';
    if (error.detail) {
      errorMessage = error.detail;
    } else if (typeof error.message === 'string') {
      errorMessage = error.message;
    } else if (error.non_field_errors) {
      errorMessage = Array.isArray(error.non_field_errors) 
        ? error.non_field_errors.join(', ') 
        : String(error.non_field_errors);
    } else if (error.error) {
      // Handle {success: false, error: {...}} format
      if (typeof error.error === 'string') {
        errorMessage = error.error;
      } else if (typeof error.error === 'object') {
        const errObj = error.error;
        // Handle {message: "...", details: {...}} format
        if (errObj.details && typeof errObj.details === 'object') {
          const detailErrors = Object.entries(errObj.details)
            .map(([key, value]) => {
              const fieldName = key === 'username' ? 'Phone number' : key.replace(/_/g, ' ');
              return `${fieldName}: ${Array.isArray(value) ? value.join(', ') : String(value)}`;
            })
            .join('; ');
          if (detailErrors) errorMessage = detailErrors;
        } else {
          const nestedErrors = Object.entries(errObj)
            .map(([key, value]) => `${key}: ${Array.isArray(value) ? value.join(', ') : String(value)}`)
            .join('; ');
          if (nestedErrors) errorMessage = nestedErrors;
        }
      }
    } else if (typeof error === 'object' && error !== null) {
      // Handle field-specific errors like {username: ["This field is required"]}
      const fieldErrors = Object.entries(error)
        .filter(([key]) => key !== 'success') // Ignore success field
        .map(([key, value]) => {
          if (Array.isArray(value)) {
            return `${key}: ${value.join(', ')}`;
          } else if (typeof value === 'object' && value !== null) {
            return `${key}: ${JSON.stringify(value)}`;
          }
          return `${key}: ${String(value)}`;
        })
        .join('; ');
      if (fieldErrors) errorMessage = fieldErrors;
    }
    throw new Error(errorMessage);
  }

  return response.json();
}

// ============ PRODUCTS ============

export interface Brand {
  id: number;
  name: string;
  slug: string;
  logo: string | null;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  category_type: string;
  description: string;
  image: string | null;
}

export interface ProductVariant {
  id: number;
  name: string;
  storage: string;
  color: string;
  ram: string;
  price_adjustment: string;
  price: string;
  original_price?: string;
  stock: number;
  sku: string;
  final_price: string;
}

export interface Product {
  id: number;
  name: string;
  slug: string;
  brand: Brand | null;
  description: string;
  short_description?: string;
  specifications: string;
  price: string;
  original_price?: string;
  sale_price: string | null;
  current_price: string;
  category: Category;
  product_type: string;
  image: string;
  images: { id: number; image: string; alt_text: string; is_primary: boolean }[];
  variants: ProductVariant[];
  stock: number;
  in_stock: boolean;
  is_featured: boolean;
  is_unique_variant: boolean;
  reviews: Review[];
  average_rating: number | null;
  created_at: string;
  updated_at: string;
}

export interface Review {
  id: number;
  user: string;
  rating: number;
  comment: string;
  created_at: string;
}

export const productsAPI = {
  getAll: (params?: Record<string, string>) => {
    const query = params ? `?${new URLSearchParams(params).toString()}` : '';
    return fetchAPI<{ results: Product[]; count: number }>(`/products/${query}`);
  },
  getBySlug: (slug: string) => fetchAPI<Product>(`/products/${slug}/`),
  getByType: (type: string) => fetchAPI<{ results: Product[]; count: number }>(`/products/?type=${type}`),
};

export const categoriesAPI = {
  getAll: () => fetchAPI<Category[]>('/categories/'),
  getByType: (type: string) => fetchAPI<Category[]>(`/categories/?type=${type}`),
};

export const brandsAPI = {
  getAll: () => fetchAPI<Brand[]>('/brands/'),
};

// ============ MSME FINANCING ============

export interface FinancingPlan {
  id: number;
  months: number;
  interest_rate: string;
  is_active: boolean;
}

export interface FinancingApplication {
  id: number;
  application_id: string;
  application_type: 'individual' | 'salaried';
  product: Product;
  variant: ProductVariant | null;
  financing_plan: FinancingPlan;
  full_name: string;
  status: string;
  approved_amount: string | null;
  monthly_payment: string | null;
  created_at: string;
  financing_category?: 'msme' | 'education' | 'telco';
  education_product_type?: 'tablet' | 'board' | null;
  education_product_id?: number | null;
  school_name?: string;
  education_product_details?: {
    id: number;
    name: string;
    price: string;
    image: string | null;
    brand?: string;
    size?: string;
    type: 'tablet' | 'board';
  } | null;
}

export const financingAPI = {
  getPlans: () => fetchAPI<FinancingPlan[]>('/financing/plans/'),
  getMyApplications: (token: string, category?: 'msme' | 'education' | 'telco') => {
    const url = category 
      ? `/financing/applications/?category=${category}`
      : '/financing/applications/';
    return fetchAPI<{ results: FinancingApplication[] }>(url, { token }).then(res => res.results || []);
  },
  getMSMEApplications: (token: string) => 
    fetchAPI<{ results: FinancingApplication[] }>('/financing/applications/?category=msme', { token }).then(res => res.results || []),
  getEducationApplications: (token: string) => 
    fetchAPI<{ results: FinancingApplication[] }>('/financing/applications/?category=education', { token }).then(res => res.results || []),
  getTelcoApplications: (token: string) => 
    fetchAPI<{ results: FinancingApplication[] }>('/financing/applications/?category=telco', { token }).then(res => res.results || []),
  createApplication: (data: Record<string, unknown> | FormData, token?: string) => {
    // Auto-get token from localStorage if not provided
    const authToken = token || (typeof window !== 'undefined' ? localStorage.getItem('token') : null);
    
    if (data instanceof FormData) {
      const headers: Record<string, string> = {};
      if (authToken) {
        headers['Authorization'] = `Token ${authToken}`;
      }
      return fetch(`${API_BASE_URL}/financing/applications/`, {
        method: 'POST',
        body: data,
        headers,
        credentials: 'include',
      }).then(res => {
        if (!res.ok) {
          return res.json().then(err => {
            throw new Error(Object.entries(err).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`).join('; '));
          });
        }
        return res.json();
      });
    }
    return fetchAPI<FinancingApplication>('/financing/applications/', {
      method: 'POST',
      body: JSON.stringify(data),
      token: authToken || undefined,
    });
  },
  confirmApplication: (applicationId: string, token?: string) => {
    const authToken = token || (typeof window !== 'undefined' ? localStorage.getItem('token') : null);
    return fetchAPI<FinancingApplication>(`/financing/applications/${applicationId}/confirm/`, {
      method: 'POST',
      token: authToken || undefined,
    });
  },
};

// ============ EMPLOYERS ============

export interface Employer {
  id: number;
  name: string;
  code: string | null;
  is_approved_for_checkoff?: boolean;
}

export const employersAPI = {
  getAll: () => fetchAPI<Employer[]>('/employers/'),
};

// ============ BANKS ============

export interface Bank {
  id: number;
  name: string;
  code: string;
  logo?: string;
  branch?: string;
}

export const banksAPI = {
  getAll: () => fetchAPI<Bank[]>('/banks/'),
};

// ============ ENTERPRISE ============

export interface EnterpriseBundle {
  id: number;
  product: Product;
  name: string;
  data_gb: number;
  minutes: number;
  sms: number;
  minimum_quantity: number;
  price_per_device: string;
  additional_perks: string[];
  is_active: boolean;
}

export interface EnterpriseOrder {
  id: number;
  order_id: string;
  bundle: EnterpriseBundle;
  quantity: number;
  company_name: string;
  status: string;
  approved_amount: string | null;
  total_amount: string;
  lead_time_days: number;
  created_at: string;
}

export const enterpriseAPI = {
  getBundles: () => fetchAPI<{ results: EnterpriseBundle[] }>('/enterprise/bundles/'),
  createOrder: (data: Record<string, unknown>) =>
    fetchAPI<EnterpriseOrder>('/enterprise/orders/', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  creditCheck: (orderId: string) =>
    fetchAPI<EnterpriseOrder>(`/enterprise/orders/${orderId}/credit_check/`, {
      method: 'POST',
    }),
};

// ============ EDUCATION ============

export interface EducationBoard {
  id: number;
  name: string;
  slug: string;
  description: string;
  image: string;
  price: string;
  installation_included: boolean;
  specifications: string;
  is_active: boolean;
}

export interface ClassroomPackage {
  id: number;
  name: string;
  slug: string;
  description: string;
  boards_included: number;
  price: string;
  installation_included: boolean;
  is_active: boolean;
}

export interface School {
  id: number;
  name: string;
  location: string;
  county: string;
  school_type: string;
}

export interface Fundraiser {
  id: number;
  fundraiser_id: string;
  fundraiser_type: 'single_board' | 'classroom';
  school_name: string;
  school_location: string;
  school_description: string;
  target_amount: string;
  current_amount: string;
  progress_percentage: number;
  share_link: string;
  status: string;
  creator: string;
  donations: Donation[];
  leaderboard: { name: string; amount: string }[];
  created_at: string;
  end_date: string | null;
}

export interface Donation {
  id: number;
  donation_id: string;
  donor_name: string;
  amount: string;
  status: string;
  created_at: string;
}

export interface DonationAmount {
  id: number;
  amount_usd: string;
}

export interface EducationTablet {
  id: number;
  name: string;
  slug: string;
  brand: string;
  size: string;
  description: string;
  specifications: string;
  image: string;
  price: string;
  stock: number;
  is_active: boolean;
}

export interface DLightDevice {
  id: number;
  name: string;
  slug: string;
  model_number: string;
  description: string;
  specifications: string;
  image: string;
  price: string;
  monthly_payment: string | null;
  payment_duration: number;
  stock: number;
  is_active: boolean;
  is_featured: boolean;
  calculated_monthly: string;
  created_at: string;
}

export interface TabletSoftware {
  id: number;
  name: string;
  slug: string;
  description: string;
  price: string;
  is_default: boolean;
}

export const educationAPI = {
  getBoards: () => fetchAPI<{ results: EducationBoard[] }>('/education/boards/'),
  getPackages: () => fetchAPI<{ results: ClassroomPackage[] }>('/education/packages/'),
  getDonationAmounts: () => fetchAPI<DonationAmount[]>('/education/donation-amounts/'),
  getFundraisers: () => fetchAPI<{ results: Fundraiser[] }>('/education/fundraisers/'),
  getFundraiser: (shareLink: string) => fetchAPI<Fundraiser>(`/education/fundraisers/${shareLink}/`),
  createFundraiser: (data: Record<string, unknown>, token: string) =>
    fetchAPI<Fundraiser>('/education/fundraisers/', {
      method: 'POST',
      body: JSON.stringify(data),
      token,
    }),
  donate: (shareLink: string, data: Record<string, unknown>) =>
    fetchAPI<Donation>(`/education/fundraisers/${shareLink}/donate/`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  getTablets: (params?: Record<string, string>) => {
    const query = params ? `?${new URLSearchParams(params).toString()}` : '';
    return fetchAPI<{ results: EducationTablet[] }>(`/education/tablets/${query}`);
  },
  getSoftware: () => fetchAPI<{ results: TabletSoftware[] }>('/education/tablet-software/').then(res => res.results || []),
  getSchools: (search?: string) => {
    const query = search ? `?search=${encodeURIComponent(search)}` : '';
    return fetchAPI<School[]>(`/schools/${query}`);
  },
};

// ============ D.LIGHT DEVICES (Consumer Financing) ============

export interface DLightApplication {
  id: number;
  application_id: string;
  device: DLightDevice;
  customer_first_name: string;
  customer_last_name: string;
  customer_phone: string;
  customer_email: string;
  customer_national_id: string;
  agent_code: string;
  status: string;
  notes: string;
  created_at: string;
}

export const dlightAPI = {
  getAll: (params?: Record<string, string>) => {
    const query = params ? `?${new URLSearchParams(params).toString()}` : '';
    return fetchAPI<{ results: DLightDevice[] }>(`/dlight-devices/${query}`).then(res => res.results || []);
  },
  getBySlug: (slug: string) => fetchAPI<DLightDevice>(`/dlight-devices/${slug}/`),
  getFeatured: () => {
    return fetchAPI<{ results: DLightDevice[] }>('/dlight-devices/?featured=true').then(res => res.results || []);
  },
  getMyApplications: (token: string) =>
    fetchAPI<{ results: DLightApplication[] }>('/dlight-applications/', { token }).then(res => res.results || []),
};

// ============ CART ============

export interface CartItem {
  id: number;
  product: Product | null;
  variant: ProductVariant | null;
  education_tablet: EducationTablet | null;
  quantity: number;
  unit_price: string;
  total_price: string;
  item_name: string;
  item_type: 'product' | 'education_tablet';
}

export interface Cart {
  id: number;
  cart_id: string;
  items: CartItem[];
  total: string;
  item_count: number;
}

export const cartAPI = {
  get: (token?: string) => fetchAPI<Cart>('/cart/', { token }),
  addItem: (productId: number, variantId?: number, quantity = 1, token?: string) =>
    fetchAPI<Cart>('/cart/', {
      method: 'POST',
      body: JSON.stringify({ product_id: productId, variant_id: variantId, quantity }),
      token,
    }),
  addEducationTablet: (tabletId: number, quantity = 1, token?: string) =>
    fetchAPI<Cart>('/cart/', {
      method: 'POST',
      body: JSON.stringify({ education_tablet_id: tabletId, quantity }),
      token,
    }),
  updateItem: (itemId: number, quantity: number, token?: string) =>
    fetchAPI<Cart>(`/cart/items/${itemId}/`, {
      method: 'PATCH',
      body: JSON.stringify({ quantity }),
      token,
    }),
  removeItem: (itemId: number, token?: string) =>
    fetchAPI<Cart>(`/cart/items/${itemId}/`, {
      method: 'DELETE',
      token,
    }),
  clear: (token?: string) => fetchAPI<{ message: string }>('/cart/', { method: 'DELETE', token }),
};

// ============ ORDERS ============

export interface OrderItem {
  id: number;
  product: Product;
  variant: ProductVariant | null;
  quantity: number;
  unit_price: string;
  total_price: string;
}

export interface Order {
  id: number;
  order_id: string;
  full_name: string;
  email: string;
  phone: string;
  town: string;
  address: string;
  subtotal: string;
  shipping_cost: string;
  total: string;
  status: string;
  payment_status: string;
  payment_method: string;
  mpesa_receipt_number: string | null;
  tracking_number: string;
  items: OrderItem[];
  created_at: string;
  stk_push?: {
    success: boolean;
    checkout_request_id?: string;
    error?: string;
  };
}

export const ordersAPI = {
  create: (data: Record<string, unknown>, token?: string) =>
    fetchAPI<{ success: boolean; data: Order }>('/orders/', {
      method: 'POST',
      body: JSON.stringify(data),
      token,
    }).then(res => res.data || res as unknown as Order),
  getAll: (token: string) =>
    fetchAPI<{ results: Order[] }>('/orders/', { token }),
  get: (orderId: string, token: string) =>
    fetchAPI<Order>(`/orders/${orderId}/`, { token }),
};

// ============ PAYMENTS ============

export interface PaymentStatus {
  success: boolean;
  payment_status: 'pending' | 'paid' | 'failed' | 'refunded';
  payment_method: string;
  order_status: string;
  mpesa_receipt_number: string | null;
}

export const paymentsAPI = {
  getStatus: (orderId: string) =>
    fetchAPI<PaymentStatus>(`/payments/status/${orderId}/`),
  getStatusWithStkQuery: (orderId: string) =>
    fetchAPI<PaymentStatus>(`/payments/status/${orderId}/?check_stk=true`),
  retryMpesa: (orderId: string, mpesaPhone?: string) =>
    fetchAPI<{ success: boolean; stk_push: { success: boolean; checkout_request_id?: string; error?: string } }>(
      `/payments/mpesa/retry/${orderId}/`,
      {
        method: 'POST',
        body: JSON.stringify({ mpesa_phone: mpesaPhone || '' }),
      }
    ),
};

// ============ AUTH ============

export interface User {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  profile: {
    user_type: string;
    phone: string;
    company_name: string;
    school_name: string;
    alumni_school: string;
    is_salaried_employee: boolean;
    employer: number | null;
    employer_name: string | null;
    staff_number: string;
  };
}

export const authAPI = {
  login: (username: string, password: string) =>
    fetchAPI<{ user: User; token: string }>('/auth/login/', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  register: (data: Record<string, unknown>) =>
    fetchAPI<{ user: User; token: string }>('/auth/register/', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  logout: (token: string) =>
    fetchAPI<{ message: string }>('/auth/logout/', {
      method: 'POST',
      token,
    }),
  getUser: (token: string) =>
    fetchAPI<User>('/auth/user/', { token }),
};

// ============ AGENTS ============

export interface Agency {
  id: number;
  name: string;
  code: string;
  region: string;
  is_active: boolean;
}

export interface Agent {
  id: number;
  agent_id: string;
  full_name: string;
  phone: string;
  email: string;
  id_number: string;
  location: string;
  status: 'pending' | 'approved' | 'rejected' | 'suspended';
  commission_rate: string;
  total_leads: number;
  closed_deals: number;
  total_commission: number;
  community_manager: string | null;
  agency: Agency | null;
  zone: string | null;
  admin_fee_acknowledged: boolean;
  created_at: string;
}

export interface AgentWallet {
  id: number;
  agent: number;
  total_earnings: string;
  total_admin_fees: string;
  net_available: string;
  last_settlement_date: string | null;
  next_settlement_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface AgentWalletSummary {
  total_earnings: number;
  total_admin_fees: number;
  net_available: number;
  pending_settlement: number;
  last_settlement_date: string | null;
  next_settlement_date: string | null;
  this_month_earnings: number;
  this_month_fees: number;
}

export interface AgentTransaction {
  id: number;
  transaction_id: string;
  transaction_type: 'commission' | 'admin_fee' | 'settlement' | 'adjustment';
  transaction_type_display: string;
  amount: string;
  balance_after: string;
  description: string;
  reference: string;
  lead_id: string | null;
  created_at: string;
}

export interface AgentActivityLog {
  id: number;
  action: string;
  action_display: string;
  description: string;
  ip_address: string | null;
  created_at: string;
}

export interface AdminFeeConfig {
  id: number;
  monthly_fee: string;
  effective_from: string;
  description: string;
}

export interface AgentDashboardStats {
  total_leads: number;
  new_leads: number;
  qualified_leads: number;
  closed_won: number;
  closed_lost: number;
  total_deal_value: number;
  total_commission: number;
  this_month_leads: number;
  this_month_commission: number;
}

export interface Lead {
  id: number;
  lead_id: string;
  contact_name: string;
  customer_type: 'employer' | 'employee' | 'self_employed';
  customer_type_display: string;
  organisation_name: string;
  contact_phone: string;
  contact_email: string;
  status: string;
  status_display: string;
  deal_value: number | null;
  commission_earned: number | null;
  device: number | null;
  device_name: string | null;
  financing_type: 'checkoff' | 'bnpl' | 'msme' | null;
  financing_type_display: string | null;
  financing_intent_status: 'interested' | 'not_interested' | 'undecided' | null;
  financing_intent_display: string | null;
  employer: number | null;
  employer_name: string | null;
  notes: string;
  created_at: string;
  updated_at: string;
}

export const agentsAPI = {
  // Auth
  register: (data: Record<string, unknown>) =>
    fetchAPI<{ success: boolean; agent: Agent; token: string }>('/agents/register/', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  login: (phone: string, password: string) =>
    fetchAPI<{ success: boolean; agent: Agent; token: string }>('/agents/login/', {
      method: 'POST',
      body: JSON.stringify({ phone, password }),
    }),
  
  // Profile
  getProfile: (token: string) =>
    fetchAPI<{ agent: Agent }>('/agents/profile/', { token }),
  
  // Dashboard
  getDashboard: (token: string) =>
    fetchAPI<{ success: boolean; data: AgentDashboardStats }>('/agents/dashboard/', { token }),
  
  // Wallet
  getWallet: (token: string) =>
    fetchAPI<{ success: boolean; data: AgentWallet }>('/agents/wallet/', { token }),
  getWalletSummary: (token: string) =>
    fetchAPI<{ success: boolean; data: AgentWalletSummary }>('/agents/wallet/summary/', { token }),
  
  // Transactions
  getTransactions: (token: string, params?: Record<string, string>) => {
    const query = params ? `?${new URLSearchParams(params).toString()}` : '';
    return fetchAPI<{ success: boolean; results: AgentTransaction[]; count: number }>(
      `/agents/transactions/${query}`, 
      { token }
    );
  },
  
  // Activity Log
  getActivityLog: (token: string, params?: Record<string, string>) => {
    const query = params ? `?${new URLSearchParams(params).toString()}` : '';
    return fetchAPI<{ success: boolean; results: AgentActivityLog[]; count: number }>(
      `/agents/activity/${query}`,
      { token }
    );
  },
  
  // Leads
  getLeads: (token: string, params?: Record<string, string>) => {
    const query = params ? `?${new URLSearchParams(params).toString()}` : '';
    return fetchAPI<{ results: Lead[] }>(`/agents/leads/${query}`, { token });
  },
  createLead: (token: string, data: Record<string, unknown>) =>
    fetchAPI<{ success: boolean; lead: Lead }>('/agents/leads/', {
      method: 'POST',
      body: JSON.stringify(data),
      token,
    }),
  updateLead: (token: string, leadId: string, data: Record<string, unknown>) =>
    fetchAPI<{ success: boolean; lead: Lead }>(`/agents/leads/${leadId}/`, {
      method: 'PATCH',
      body: JSON.stringify(data),
      token,
    }),
  
  // Products available for agent sales
  getProducts: (token: string) =>
    fetchAPI<{ success: boolean; results: Product[] }>('/agents/products/', { token }),
  
  // Approved employers for checkoff
  getApprovedEmployers: (token: string) =>
    fetchAPI<{ success: boolean; results: Employer[] }>('/agents/employers/', { token }),
  
  // Admin Fee Config
  getAdminFeeConfig: () =>
    fetchAPI<{ success: boolean; data: AdminFeeConfig }>('/agents/admin-fee-config/'),
};
