from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    CategoryViewSet, ProductViewSet, BrandViewSet,
    FinancingPlanListView, FinancingApplicationViewSet,
    EnterpriseBundleViewSet, EnterpriseOrderViewSet,
    EducationBoardViewSet, ClassroomPackageViewSet, DonationAmountListView,
    FundraiserViewSet, EducationTabletViewSet, TabletSoftwareListView,
    SchoolTabletOrderViewSet, DLightDeviceViewSet, DLightApplicationViewSet,
    CartView, CartItemView, OrderViewSet,
    MpesaCallbackView, MpesaPaymentStatusView, MpesaRetryView,
    HeroSlideListView, TradeInRequestView, EmployerListView, BankListView, SchoolListView, PolicyDetailView,
    # Agent Portal (Legacy)
    AgentRegisterView, AgentLoginView, AgentProfileView, AgentDashboardView, LeadViewSet,
    AgentWalletView, AgentWalletSummaryView, AgentTransactionsView,
    AgentActivityLogView, ApprovedEmployersView, AdminFeeConfigView, AgentProductsView,
    # TEP Hierarchy System
    TepUserViewSet, TepUserHierarchyView,
    AgentInviteLinkViewSet, InviteLinkValidateView,
    KYCSubmissionViewSet, AgentSelfRegisterView, TeamLeaderOnboardView,
    AdminOnboardView, CommunityManagerOnboardView,
    TepDashboardView, TepLeadViewSet, AgentEscalationViewSet,
    TepActivityLogView, TepLoginView,
    # TEP Wallet
    TepWalletView, TepWalletSettlementView,
    # Affiliate Tracking
    AffiliateTrackClickView, AgentSalesStatsView, AggregatedSalesStatsView,
)

router = DefaultRouter()
router.register(r'categories', CategoryViewSet)
router.register(r'products', ProductViewSet)
router.register(r'brands', BrandViewSet)

# MSME Financing
router.register(r'financing/applications', FinancingApplicationViewSet, basename='financing-application')

# Enterprise
router.register(r'enterprise/bundles', EnterpriseBundleViewSet)
router.register(r'enterprise/orders', EnterpriseOrderViewSet, basename='enterprise-order')

# Education
router.register(r'education/boards', EducationBoardViewSet)
router.register(r'education/packages', ClassroomPackageViewSet)
router.register(r'education/fundraisers', FundraiserViewSet, basename='fundraiser')
router.register(r'education/tablets', EducationTabletViewSet)
router.register(r'education/tablet-orders', SchoolTabletOrderViewSet, basename='tablet-order')

# d.light devices (consumer financing)
router.register(r'dlight-devices', DLightDeviceViewSet, basename='dlight-device')
router.register(r'dlight-applications', DLightApplicationViewSet, basename='dlight-application')

# Orders
router.register(r'orders', OrderViewSet, basename='order')

# Agent Portal - Leads (Legacy)
router.register(r'agents/leads', LeadViewSet, basename='agent-lead')

# TEP Hierarchy System
router.register(r'tep/users', TepUserViewSet, basename='tep-user')
router.register(r'tep/invite-links', AgentInviteLinkViewSet, basename='tep-invite-link')
router.register(r'tep/kyc', KYCSubmissionViewSet, basename='tep-kyc')
router.register(r'tep/leads', TepLeadViewSet, basename='tep-lead')
router.register(r'tep/escalations', AgentEscalationViewSet, basename='tep-escalation')

urlpatterns = [
    path('', include(router.urls)),
    
    # Hero Slides
    path('hero-slides/', HeroSlideListView.as_view(), name='hero-slides'),
    
    # Employers (for salaried employee financing)
    path('employers/', EmployerListView.as_view(), name='employers'),
    
    # Banks (for financing applications)
    path('banks/', BankListView.as_view(), name='banks'),
    
    # Schools (for fundraiser dropdown)
    path('schools/', SchoolListView.as_view(), name='schools'),
    
    # MSME Financing
    path('financing/plans/', FinancingPlanListView.as_view(), name='financing-plans'),
    
    # Education
    path('education/donation-amounts/', DonationAmountListView.as_view(), name='donation-amounts'),
    path('education/tablet-software/', TabletSoftwareListView.as_view(), name='tablet-software'),
    
    # Cart
    path('cart/', CartView.as_view(), name='cart'),
    path('cart/items/<int:item_id>/', CartItemView.as_view(), name='cart-item'),
    
    # Trade-In
    path('trade-in-requests/', TradeInRequestView.as_view(), name='trade-in-requests'),
    
    # M-Pesa Payments
    path('payments/mpesa/callback/', MpesaCallbackView.as_view(), name='mpesa-callback'),
    path('payments/status/<uuid:order_id>/', MpesaPaymentStatusView.as_view(), name='payment-status'),
    path('payments/mpesa/retry/<uuid:order_id>/', MpesaRetryView.as_view(), name='mpesa-retry'),
    
    # Policies
    path('policies/<str:policy_type>/', PolicyDetailView.as_view(), name='policy-detail'),
    
    # Agent Portal (Legacy)
    path('agents/register/', AgentRegisterView.as_view(), name='agent-register'),
    path('agents/login/', AgentLoginView.as_view(), name='agent-login'),
    path('agents/profile/', AgentProfileView.as_view(), name='agent-profile'),
    path('agents/dashboard/', AgentDashboardView.as_view(), name='agent-dashboard'),
    path('agents/wallet/', AgentWalletView.as_view(), name='agent-wallet'),
    path('agents/wallet/summary/', AgentWalletSummaryView.as_view(), name='agent-wallet-summary'),
    path('agents/transactions/', AgentTransactionsView.as_view(), name='agent-transactions'),
    path('agents/activity/', AgentActivityLogView.as_view(), name='agent-activity'),
    path('agents/employers/', ApprovedEmployersView.as_view(), name='agent-employers'),
    path('agents/products/', AgentProductsView.as_view(), name='agent-products'),
    path('agents/admin-fee-config/', AdminFeeConfigView.as_view(), name='admin-fee-config'),
    
    # TEP Hierarchy System
    path('tep/login/', TepLoginView.as_view(), name='tep-login'),
    path('tep/dashboard/', TepDashboardView.as_view(), name='tep-dashboard'),
    path('tep/hierarchy/', TepUserHierarchyView.as_view(), name='tep-hierarchy'),
    path('tep/activity/', TepActivityLogView.as_view(), name='tep-activity'),
    path('tep/sales-stats/', AgentSalesStatsView.as_view(), name='tep-sales-stats'),
    path('tep/aggregated-sales-stats/', AggregatedSalesStatsView.as_view(), name='tep-aggregated-sales-stats'),
    path('tep/wallet/', TepWalletView.as_view(), name='tep-wallet'),
    path('tep/wallet/settlement/', TepWalletSettlementView.as_view(), name='tep-wallet-settlement'),
    
    # Affiliate Tracking
    path('affiliate/track-click/', AffiliateTrackClickView.as_view(), name='affiliate-track-click'),
    
    # TEP Invite Links
    path('tep/invite/validate/<str:invite_code>/', InviteLinkValidateView.as_view(), name='tep-invite-validate'),
    
    # TEP Onboarding
    path('tep/onboard/admin/', AdminOnboardView.as_view(), name='tep-admin-onboard'),
    path('tep/onboard/community-manager/', CommunityManagerOnboardView.as_view(), name='tep-cm-onboard'),
    path('tep/onboard/team-leader/', TeamLeaderOnboardView.as_view(), name='tep-tl-onboard'),
    path('tep/onboard/agent/', AgentSelfRegisterView.as_view(), name='tep-agent-register'),
]
