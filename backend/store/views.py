import logging
from rest_framework import viewsets, filters, status, generics
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticatedOrReadOnly, IsAuthenticated, AllowAny, BasePermission
from rest_framework.authentication import TokenAuthentication, SessionAuthentication
from rest_framework.views import APIView
from django.db.models import Sum
from django.db import models
from django.shortcuts import get_object_or_404
from django.core.mail import send_mail
from django.conf import settings
from django.views.decorators.csrf import csrf_exempt
from django.utils.decorators import method_decorator
from django.views.decorators.cache import cache_page
from django.core.cache import cache
from .models import (
    Category, Product, Review, Brand, FinancingPlan, FinancingApplication,
    EnterpriseBundle, EnterpriseOrder,
    EducationBoard, ClassroomPackage, Fundraiser, DonationAmount, Donation,
    EducationTablet, TabletSoftware, SchoolTabletOrder, SchoolTabletOrderItem,
    Cart, CartItem, Order, OrderItem, ProductVariant, HeroSlide, TradeInRequest, Employer, Bank, School, Policy,
    DLightDevice, DLightApplication, Agent, Lead, AgentWallet, AgentTransaction, AgentActivityLog, AdminFeeConfig
)
from .serializers import (
    CategorySerializer, BrandSerializer,
    ProductListSerializer, ProductDetailSerializer, ReviewSerializer,
    FinancingPlanSerializer, FinancingApplicationSerializer, FinancingApplicationCreateSerializer,
    EnterpriseBundleSerializer, EnterpriseOrderSerializer, EnterpriseOrderCreateSerializer,
    EducationBoardSerializer, ClassroomPackageSerializer, DonationAmountSerializer,
    FundraiserListSerializer, FundraiserDetailSerializer, FundraiserCreateSerializer, DonationSerializer,
    EducationTabletSerializer, TabletSoftwareSerializer, SchoolTabletOrderSerializer,
    CartSerializer, CartItemSerializer, CartItemCreateSerializer,
    OrderSerializer, OrderCreateSerializer, HeroSlideSerializer,
    TradeInRequestSerializer, TradeInRequestCreateSerializer, EmployerSerializer, BankSerializer, SchoolSerializer, PolicySerializer,
    DLightDeviceSerializer, DLightApplicationSerializer, DLightApplicationCreateSerializer,
    AgentSerializer, AgentRegistrationSerializer, LeadSerializer, LeadCreateSerializer, LeadUpdateSerializer, LeadDashboardSerializer,
    AgentWalletSerializer, AgentWalletSummarySerializer, AgentTransactionSerializer, AgentActivityLogSerializer, AdminFeeConfigSerializer
)
from .utils import SensitiveOperationThrottle, InputValidator, get_client_ip

logger = logging.getLogger(__name__)
security_logger = logging.getLogger('django.security')


# ============ CUSTOM PERMISSIONS ============

class IsAdminOrStaff(BasePermission):
    """
    Permission check for admin or staff users only.
    Use this for internal/admin endpoints.
    """
    def has_permission(self, request, view):
        return request.user and request.user.is_authenticated and (
            request.user.is_staff or request.user.is_superuser
        )


class IsOwnerOrAdmin(BasePermission):
    """
    Object-level permission to only allow owners or admins.
    """
    def has_object_permission(self, request, view, obj):
        # Admin can access anything
        if request.user.is_staff or request.user.is_superuser:
            return True
        # Check if obj has a user field
        if hasattr(obj, 'user'):
            return obj.user == request.user
        return False


# ============ CACHE TIMEOUT HELPER ============

def get_cache_timeout(key):
    """Get cache timeout from settings, with fallback defaults"""
    timeouts = getattr(settings, 'CACHE_TIMEOUTS', {})
    defaults = {
        'hero_slides': 600,
        'products': 300,
        'categories': 1800,
        'brands': 1800,
        'employers': 3600,
        'banks': 3600,
        'schools': 1800,
        'education_boards': 1800,
        'tablets': 600,
        'bundles': 600,
        'policies': 3600,
    }
    return timeouts.get(key, defaults.get(key, 300))


# ============ POLICY VIEW ============

@method_decorator(cache_page(get_cache_timeout('policies')), name='dispatch')
class PolicyDetailView(generics.RetrieveAPIView):
    """Get a specific policy by type (privacy, terms, cookies, etc.) - CACHED 1hr"""
    serializer_class = PolicySerializer
    permission_classes = [AllowAny]
    lookup_field = 'policy_type'
    
    def get_queryset(self):
        return Policy.objects.filter(is_active=True)


# ============ HERO SLIDES VIEW ============

@method_decorator(cache_page(get_cache_timeout('hero_slides')), name='dispatch')
class HeroSlideListView(generics.ListAPIView):
    """Get all active hero slides for homepage - CACHED 10min"""
    queryset = HeroSlide.objects.filter(is_active=True)
    serializer_class = HeroSlideSerializer
    permission_classes = [AllowAny]


# ============ EMPLOYER VIEW ============

@method_decorator(cache_page(get_cache_timeout('employers')), name='dispatch')
class EmployerListView(generics.ListAPIView):
    """Get all active employers for salaried employee dropdown - CACHED 1hr"""
    queryset = Employer.objects.filter(is_active=True).order_by('name')
    serializer_class = EmployerSerializer
    permission_classes = [AllowAny]
    pagination_class = None  # Return all employers without pagination


# ============ BANK VIEW ============

@method_decorator(cache_page(get_cache_timeout('banks')), name='dispatch')
class BankListView(generics.ListAPIView):
    """Get all active banks for financing dropdown - CACHED 1hr"""
    queryset = Bank.objects.filter(is_active=True).order_by('name')
    serializer_class = BankSerializer
    permission_classes = [AllowAny]
    pagination_class = None  # Return all banks without pagination


# ============ SCHOOL VIEW ============

class SchoolListView(generics.ListAPIView):
    """Get all approved schools for fundraiser dropdown"""
    serializer_class = SchoolSerializer
    permission_classes = [AllowAny]
    pagination_class = None  # Return all schools without pagination
    
    def get_queryset(self):
        queryset = School.objects.filter(is_approved=True).order_by('name')
        search = self.request.query_params.get('search', None)
        if search:
            queryset = queryset.filter(name__icontains=search)[:50]  # Limit results for performance
        return queryset


# ============ BASE VIEWS ============

class CategoryViewSet(viewsets.ReadOnlyModelViewSet):
    """Categories viewset - list view cached 30min"""
    queryset = Category.objects.all()
    serializer_class = CategorySerializer
    lookup_field = 'slug'
    
    @method_decorator(cache_page(get_cache_timeout('categories')))
    def list(self, request, *args, **kwargs):
        return super().list(request, *args, **kwargs)
    
    def get_queryset(self):
        queryset = super().get_queryset()
        category_type = self.request.query_params.get('type')
        if category_type:
            queryset = queryset.filter(category_type=category_type)
        return queryset


class BrandViewSet(viewsets.ReadOnlyModelViewSet):
    """Brands viewset - list view cached 30min"""
    queryset = Brand.objects.all()
    serializer_class = BrandSerializer
    lookup_field = 'slug'
    
    @method_decorator(cache_page(get_cache_timeout('brands')))
    def list(self, request, *args, **kwargs):
        return super().list(request, *args, **kwargs)


class ProductViewSet(viewsets.ReadOnlyModelViewSet):
    """Products viewset - list view cached 5min based on query params"""
    queryset = Product.objects.filter(is_active=True)
    lookup_field = 'slug'
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['name', 'description', 'brand__name']
    ordering_fields = ['price', 'created_at', 'name']
    ordering = ['-created_at']

    def get_serializer_class(self):
        if self.action == 'retrieve':
            return ProductDetailSerializer
        return ProductListSerializer
    
    def list(self, request, *args, **kwargs):
        # Create cache key based on query params for proper caching of filtered results
        query_string = request.GET.urlencode() or 'all'
        cache_key = f'products_list_{query_string}'
        
        cached_response = cache.get(cache_key)
        if cached_response:
            return Response(cached_response)
        
        response = super().list(request, *args, **kwargs)
        cache.set(cache_key, response.data, get_cache_timeout('products'))
        return response

    def get_queryset(self):
        queryset = super().get_queryset()
        
        # OPTIMIZATION: Use select_related for foreign keys and prefetch_related for many-to-many/reverse relations
        # This reduces database queries from N+1 to just 2-3 queries
        queryset = queryset.select_related('brand', 'category').prefetch_related('variants', 'images', 'reviews')
        
        category = self.request.query_params.get('category')
        product_type = self.request.query_params.get('type')
        brand = self.request.query_params.get('brand')
        featured = self.request.query_params.get('featured')
        unique_variant = self.request.query_params.get('unique_variant')
        min_price = self.request.query_params.get('min_price')
        max_price = self.request.query_params.get('max_price')

        if category:
            queryset = queryset.filter(category__slug=category)
        if product_type:
            queryset = queryset.filter(product_type=product_type)
        if brand:
            queryset = queryset.filter(brand__slug=brand)
        if featured:
            queryset = queryset.filter(is_featured=True)
        if unique_variant:
            queryset = queryset.filter(is_unique_variant=True)
        if min_price:
            queryset = queryset.filter(price__gte=min_price)
        if max_price:
            queryset = queryset.filter(price__lte=max_price)

        return queryset

    @action(detail=True, methods=['post'], permission_classes=[IsAuthenticated])
    def review(self, request, slug=None):
        product = self.get_object()
        serializer = ReviewSerializer(data=request.data)
        
        if serializer.is_valid():
            if Review.objects.filter(product=product, user=request.user).exists():
                return Response(
                    {'error': 'You have already reviewed this product'},
                    status=status.HTTP_400_BAD_REQUEST
                )
            serializer.save(product=product, user=request.user)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


# ============ MSME FINANCING VIEWS ============

class FinancingPlanListView(generics.ListAPIView):
    """List all available financing plans"""
    queryset = FinancingPlan.objects.filter(is_active=True)
    serializer_class = FinancingPlanSerializer
    permission_classes = [AllowAny]
    pagination_class = None  # Disable pagination for financing plans


from django.views.decorators.csrf import csrf_exempt
from django.utils.decorators import method_decorator

@method_decorator(csrf_exempt, name='dispatch')
class FinancingApplicationViewSet(viewsets.ModelViewSet):
    """Handle financing applications"""
    queryset = FinancingApplication.objects.all()
    permission_classes = [IsAuthenticated]  # Default: require authentication
    throttle_classes = []  # No throttling for applications
    authentication_classes = [TokenAuthentication]  # Only token auth, no session (avoids CSRF)
    lookup_field = 'application_id'
    
    def get_serializer_class(self):
        if self.action == 'create':
            return FinancingApplicationCreateSerializer
        return FinancingApplicationSerializer
    
    def get_queryset(self):
        """Users can only see their own applications, admins see all"""
        # OPTIMIZATION: Prefetch related product and variant data
        queryset = FinancingApplication.objects.select_related(
            'user', 'product', 'variant', 'financing_plan', 'bank'
        )
        
        if self.request.user.is_staff or self.request.user.is_superuser:
            base_queryset = queryset
        else:
            base_queryset = queryset.filter(user=self.request.user)
        
        # Filter by category if specified
        category = self.request.query_params.get('category')
        if category in ['msme', 'education', 'telco']:
            base_queryset = base_queryset.filter(financing_category=category)
        
        return base_queryset
    
    def get_permissions(self):
        """Override permissions for specific actions"""
        if self.action == 'create':
            # Allow non-authenticated users to create financing applications (MSME, Kiosk)
            return [AllowAny()]
        if self.action in ['submit_to_bank']:
            # Only admin/staff can submit to bank
            return [IsAdminOrStaff()]
        if self.action in ['destroy', 'update', 'partial_update']:
            # Only owner or admin can modify
            return [IsOwnerOrAdmin()]
        return super().get_permissions()
    
    def perform_create(self, serializer):
        user = self.request.user if self.request.user.is_authenticated else None
        ip_address = get_client_ip(self.request)
        user_info = f"user {user.id}" if user else f"anonymous user"
        security_logger.info(
            f"Financing application created by {user_info} from IP {ip_address}"
        )
        serializer.save(user=user)
    
    @action(detail=True, methods=['post'], permission_classes=[IsAdminOrStaff])
    def submit_to_bank(self, request, application_id=None):
        """Submit application to bank API for approval (Admin only)"""
        application = self.get_object()
        
        security_logger.info(
            f"Admin {request.user.id} submitting application {application_id} to bank"
        )
        
        # TODO: Integrate with actual bank API
        # For now, simulate bank response
        application.status = 'approved'
        application.approved_amount = application.variant.final_price if application.variant else application.product.current_price
        application.monthly_payment = application.financing_plan.calculate_monthly_payment(application.approved_amount)
        application.bank_response = {'status': 'approved', 'message': 'Loan approved'}
        application.save()
        
        return Response({
            'success': True,
            'data': FinancingApplicationSerializer(application).data
        })
    
    @action(detail=True, methods=['post'])
    def confirm(self, request, application_id=None):
        """Customer confirms the financing application"""
        application = self.get_object()
        
        # Ensure user owns this application or is admin
        if not (request.user.is_staff or application.user == request.user):
            security_logger.warning(
                f"Unauthorized confirmation attempt by user {request.user.id} for application {application_id}"
            )
            return Response({
                'success': False,
                'error': {'code': 'FORBIDDEN', 'message': 'You do not have permission to confirm this application'}
            }, status=status.HTTP_403_FORBIDDEN)
        
        if application.status != 'approved':
            return Response({
                'success': False,
                'error': {'code': 'INVALID_STATUS', 'message': 'Application must be approved first'}
            }, status=status.HTTP_400_BAD_REQUEST)
        
        application.status = 'confirmed'
        application.save()
        
        security_logger.info(
            f"Application {application_id} confirmed by user {request.user.id}"
        )
        
        # TODO: Send confirmation to bank API to deposit to escrow
        
        return Response({
            'success': True,
            'data': FinancingApplicationSerializer(application).data
        })


# ============ ENTERPRISE VIEWS ============

class EnterpriseBundleViewSet(viewsets.ReadOnlyModelViewSet):
    """List enterprise bundles (DAAS) - list view cached 10min"""
    queryset = EnterpriseBundle.objects.filter(is_active=True)
    serializer_class = EnterpriseBundleSerializer
    permission_classes = [AllowAny]
    
    @method_decorator(cache_page(get_cache_timeout('bundles')))
    def list(self, request, *args, **kwargs):
        return super().list(request, *args, **kwargs)


class EnterpriseOrderViewSet(viewsets.ModelViewSet):
    """Handle enterprise orders"""
    queryset = EnterpriseOrder.objects.all()
    permission_classes = [IsAuthenticated]  # Require authentication
    throttle_classes = [SensitiveOperationThrottle]
    lookup_field = 'order_id'
    
    def get_serializer_class(self):
        if self.action == 'create':
            return EnterpriseOrderCreateSerializer
        return EnterpriseOrderSerializer
    
    def get_queryset(self):
        """Users can only see their own orders, admins see all"""
        # OPTIMIZATION: Prefetch bundle and employer data
        queryset = EnterpriseOrder.objects.select_related('user', 'bundle', 'employer')
        
        if self.request.user.is_staff or self.request.user.is_superuser:
            return queryset
        return queryset.filter(user=self.request.user)
    
    def get_permissions(self):
        """Override permissions for specific actions"""
        if self.action in ['credit_check']:
            # Only admin/staff can trigger credit check
            return [IsAdminOrStaff()]
        if self.action in ['destroy', 'update', 'partial_update']:
            # Only owner or admin can modify
            return [IsOwnerOrAdmin()]
        return super().get_permissions()
    
    def perform_create(self, serializer):
        user = self.request.user
        security_logger.info(
            f"Enterprise order created by user {user.id} from IP {get_client_ip(self.request)}"
        )
        serializer.save(user=user)
    
    @action(detail=True, methods=['post'], permission_classes=[IsAdminOrStaff])
    def credit_check(self, request, order_id=None):
        """Submit to bank for credit check (Admin only)"""
        order = self.get_object()
        
        security_logger.info(
            f"Admin {request.user.id} initiating credit check for order {order_id}"
        )
        
        # TODO: Integrate with Equity bank API
        # Simulate credit check response
        order.status = 'approved'
        order.approved_amount = order.total_amount
        order.bank_response = {'status': 'approved', 'amount': str(order.total_amount)}
        order.save()
        
        return Response({
            'success': True,
            'data': EnterpriseOrderSerializer(order).data
        })
    
    @action(detail=True, methods=['post'])
    def adjust_order(self, request, order_id=None):
        """Adjust order based on approved amount"""
        order = self.get_object()
        new_quantity = request.data.get('quantity')
        
        if new_quantity:
            order.quantity = int(new_quantity)
            order.total_amount = order.calculate_total()
            order.save()
        
        return Response(EnterpriseOrderSerializer(order).data)


# ============ EDUCATION VIEWS ============

class EducationBoardViewSet(viewsets.ReadOnlyModelViewSet):
    """List education boards - list view cached 30min"""
    queryset = EducationBoard.objects.filter(is_active=True)
    serializer_class = EducationBoardSerializer
    lookup_field = 'slug'
    
    @method_decorator(cache_page(get_cache_timeout('education_boards')))
    def list(self, request, *args, **kwargs):
        return super().list(request, *args, **kwargs)


class ClassroomPackageViewSet(viewsets.ReadOnlyModelViewSet):
    """List classroom packages - list view cached 30min"""
    queryset = ClassroomPackage.objects.filter(is_active=True)
    serializer_class = ClassroomPackageSerializer
    lookup_field = 'slug'
    
    @method_decorator(cache_page(get_cache_timeout('education_boards')))
    def list(self, request, *args, **kwargs):
        return super().list(request, *args, **kwargs)


@method_decorator(cache_page(get_cache_timeout('education_boards')), name='dispatch')
class DonationAmountListView(generics.ListAPIView):
    """List preset donation amounts - CACHED 30min"""
    queryset = DonationAmount.objects.filter(is_active=True)
    serializer_class = DonationAmountSerializer
    permission_classes = [AllowAny]


class FundraiserViewSet(viewsets.ModelViewSet):
    """Handle fundraisers"""
    queryset = Fundraiser.objects.all()
    lookup_field = 'share_link'
    
    def get_serializer_class(self):
        if self.action == 'create':
            return FundraiserCreateSerializer
        if self.action == 'retrieve':
            return FundraiserDetailSerializer
        return FundraiserListSerializer
    
    def get_permissions(self):
        if self.action in ['list', 'retrieve']:
            return [AllowAny()]
        return [IsAuthenticated()]
    
    def get_queryset(self):
        # OPTIMIZATION: Prefetch related data for fundraisers
        queryset = Fundraiser.objects.select_related('school', 'creator').prefetch_related('donations')
        
        queryset = queryset.filter(status='active')
        if self.action == 'list' and self.request.user.is_authenticated:
            # Show user's own fundraisers
            my_fundraisers = self.request.query_params.get('my_fundraisers')
            if my_fundraisers:
                queryset = Fundraiser.objects.filter(creator=self.request.user)
        return queryset
    
    @action(detail=True, methods=['post'], permission_classes=[AllowAny])
    def donate(self, request, share_link=None):
        """Process a donation"""
        fundraiser = self.get_object()
        serializer = DonationSerializer(data=request.data)
        
        if serializer.is_valid():
            donation = serializer.save(fundraiser=fundraiser)
            
            # TODO: Integrate with payment provider (M-Pesa STK Push)
            # For now, mark as completed
            donation.status = 'completed'
            donation.save()
            
            # Update fundraiser total atomically to prevent race conditions
            from django.db.models import F
            Fundraiser.objects.filter(pk=fundraiser.pk).update(
                current_amount=F('current_amount') + donation.amount
            )
            fundraiser.refresh_from_db()
            
            # Check if target reached (separate update to avoid race)
            if fundraiser.current_amount >= fundraiser.target_amount:
                Fundraiser.objects.filter(
                    pk=fundraiser.pk, 
                    current_amount__gte=F('target_amount')
                ).update(status='completed')
                fundraiser.refresh_from_db()
            
            return Response(DonationSerializer(donation).data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class EducationTabletViewSet(viewsets.ReadOnlyModelViewSet):
    """List education tablets - list view cached 10min"""
    queryset = EducationTablet.objects.filter(is_active=True)
    serializer_class = EducationTabletSerializer
    lookup_field = 'slug'
    
    @method_decorator(cache_page(get_cache_timeout('tablets')))
    def list(self, request, *args, **kwargs):
        return super().list(request, *args, **kwargs)
    
    def get_queryset(self):
        queryset = super().get_queryset()
        brand = self.request.query_params.get('brand')
        size = self.request.query_params.get('size')
        
        if brand:
            queryset = queryset.filter(brand=brand)
        if size:
            queryset = queryset.filter(size=size)
        
        return queryset


class DLightDeviceViewSet(viewsets.ReadOnlyModelViewSet):
    """List d.light devices for consumer financing - list view cached 10min"""
    queryset = DLightDevice.objects.filter(is_active=True)
    serializer_class = DLightDeviceSerializer
    lookup_field = 'slug'
    permission_classes = [AllowAny]
    
    @method_decorator(cache_page(get_cache_timeout('tablets')))
    def list(self, request, *args, **kwargs):
        return super().list(request, *args, **kwargs)
    
    def get_queryset(self):
        queryset = super().get_queryset()
        featured = self.request.query_params.get('featured')
        
        if featured and featured.lower() == 'true':
            queryset = queryset.filter(is_featured=True)
        
        return queryset.order_by('-is_featured', '-created_at')


class DLightApplicationViewSet(viewsets.ModelViewSet):
    """Handle D.light financing applications"""
    queryset = DLightApplication.objects.all()
    permission_classes = [AllowAny]  # Allow non-authenticated submissions
    lookup_field = 'application_id'
    
    def get_serializer_class(self):
        if self.action == 'create':
            return DLightApplicationCreateSerializer
        return DLightApplicationSerializer
    
    def get_queryset(self):
        """Users can only see their own applications, admins see all"""
        queryset = DLightApplication.objects.select_related('device', 'user')
        
        if not self.request.user.is_authenticated:
            return queryset.none()
        
        if self.request.user.is_staff or self.request.user.is_superuser:
            return queryset
        return queryset.filter(user=self.request.user)
    
    def perform_create(self, serializer):
        user = self.request.user if self.request.user.is_authenticated else None
        ip_address = get_client_ip(self.request)
        user_info = f"user {user.id}" if user else "anonymous user"
        security_logger.info(
            f"D.light application created by {user_info} from IP {ip_address}"
        )
        serializer.save(user=user)


@method_decorator(cache_page(get_cache_timeout('tablets')), name='dispatch')
class TabletSoftwareListView(generics.ListAPIView):
    """List available tablet software - CACHED 10min"""
    queryset = TabletSoftware.objects.all()
    serializer_class = TabletSoftwareSerializer
    permission_classes = [AllowAny]


class SchoolTabletOrderViewSet(viewsets.ModelViewSet):
    """Handle school tablet orders"""
    queryset = SchoolTabletOrder.objects.all()
    serializer_class = SchoolTabletOrderSerializer
    permission_classes = [IsAuthenticated]
    lookup_field = 'order_id'
    
    def get_queryset(self):
        return SchoolTabletOrder.objects.filter(user=self.request.user)


# ============ CART VIEWS ============

@method_decorator(csrf_exempt, name='dispatch')
class CartView(APIView):
    """Handle shopping cart"""
    permission_classes = [AllowAny]
    authentication_classes = [TokenAuthentication]
    
    def get_cart(self, request):
        if request.user.is_authenticated:
            cart, _ = Cart.objects.select_related('user').prefetch_related(
                'items__product__brand',
                'items__product__category',
                'items__variant',
                'items__education_tablet'
            ).get_or_create(user=request.user)
        else:
            session_key = request.session.session_key
            if not session_key:
                request.session.create()
                session_key = request.session.session_key
            cart, _ = Cart.objects.prefetch_related(
                'items__product__brand',
                'items__product__category',
                'items__variant',
                'items__education_tablet'
            ).get_or_create(session_key=session_key, user=None)
        return cart
    
    def get(self, request):
        cart = self.get_cart(request)
        serializer = CartSerializer(cart)
        return Response(serializer.data)
    
    def post(self, request):
        """Add item to cart"""
        try:
            cart = self.get_cart(request)
            serializer = CartItemCreateSerializer(data=request.data)
            
            if serializer.is_valid():
                quantity = serializer.validated_data.get('quantity', 1)
                
                # Check if this is an education tablet or a product
                if 'education_tablet_id' in serializer.validated_data:
                    tablet = get_object_or_404(EducationTablet, id=serializer.validated_data['education_tablet_id'])
                    
                    # Check if tablet already in cart
                    cart_item = CartItem.objects.filter(
                        cart=cart,
                        education_tablet=tablet
                    ).first()
                    
                    if cart_item:
                        cart_item.quantity += quantity
                        cart_item.save()
                    else:
                        CartItem.objects.create(
                            cart=cart,
                            education_tablet=tablet,
                            quantity=quantity
                        )
                else:
                    product = get_object_or_404(Product, id=serializer.validated_data['product_id'])
                    variant = None
                    variant_id = serializer.validated_data.get('variant_id')
                    if variant_id:
                        variant = get_object_or_404(ProductVariant, id=variant_id)
                    
                    cart_item, created = CartItem.objects.get_or_create(
                        cart=cart,
                        product=product,
                        variant=variant,
                        education_tablet=None,
                        defaults={'quantity': quantity}
                    )
                    
                    if not created:
                        cart_item.quantity += quantity
                        cart_item.save()
                
                return Response(CartSerializer(cart).data, status=status.HTTP_201_CREATED)
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
        except Exception as e:
            logger.error(f"Cart error: {str(e)}", exc_info=True)
            return Response({'error': 'An error occurred while updating the cart'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
    
    def delete(self, request):
        """Clear cart"""
        cart = self.get_cart(request)
        cart.items.all().delete()
        return Response({'message': 'Cart cleared'})


@method_decorator(csrf_exempt, name='dispatch')
class CartItemView(APIView):
    """Handle individual cart items"""
    permission_classes = [AllowAny]
    authentication_classes = [TokenAuthentication]
    
    def get_cart(self, request):
        if request.user.is_authenticated:
            cart, _ = Cart.objects.select_related('user').prefetch_related(
                'items__product__brand',
                'items__product__category',
                'items__variant',
                'items__education_tablet'
            ).get_or_create(user=request.user)
        else:
            session_key = request.session.session_key
            cart = Cart.objects.prefetch_related(
                'items__product__brand',
                'items__product__category',
                'items__variant',
                'items__education_tablet'
            ).filter(session_key=session_key, user=None).first()
        return cart
    
    def patch(self, request, item_id):
        """Update cart item quantity"""
        cart = self.get_cart(request)
        if not cart:
            return Response({'error': 'Cart not found'}, status=status.HTTP_404_NOT_FOUND)
        
        cart_item = get_object_or_404(CartItem, id=item_id, cart=cart)
        quantity = request.data.get('quantity', 1)
        
        if quantity <= 0:
            cart_item.delete()
        else:
            cart_item.quantity = quantity
            cart_item.save()
        
        return Response(CartSerializer(cart).data)
    
    def delete(self, request, item_id):
        """Remove item from cart"""
        cart = self.get_cart(request)
        if not cart:
            return Response({'error': 'Cart not found'}, status=status.HTTP_404_NOT_FOUND)
        
        cart_item = get_object_or_404(CartItem, id=item_id, cart=cart)
        cart_item.delete()
        
        return Response(CartSerializer(cart).data)


# ============ ORDER VIEWS ============

class OrderViewSet(viewsets.ModelViewSet):
    """Handle orders"""
    queryset = Order.objects.all()
    lookup_field = 'order_id'
    authentication_classes = [TokenAuthentication]
    throttle_classes = [SensitiveOperationThrottle]
    
    def get_serializer_class(self):
        if self.action == 'create':
            return OrderCreateSerializer
        return OrderSerializer
    
    def get_permissions(self):
        if self.action == 'create':
            return [AllowAny()]
        if self.action in ['destroy', 'update', 'partial_update']:
            return [IsOwnerOrAdmin()]
        return [IsAuthenticated()]
    
    def get_queryset(self):
        """Users can only see their own orders, admins see all"""
        # OPTIMIZATION: Prefetch order items with related products to avoid N+1 queries
        queryset = Order.objects.prefetch_related(
            'items__product__brand',
            'items__variant',
            'items__education_tablet'
        ).select_related('user')
        
        if self.request.user.is_staff or self.request.user.is_superuser:
            return queryset
        if self.request.user.is_authenticated:
            return queryset.filter(user=self.request.user)
        return Order.objects.none()
    
    def create(self, request):
        """Create order from cart"""
        serializer = OrderCreateSerializer(data=request.data)
        
        if not serializer.is_valid():
            return Response({
                'success': False,
                'error': {'code': 'VALIDATION_ERROR', 'details': serializer.errors}
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # Get cart
        if request.user.is_authenticated:
            cart = Cart.objects.filter(user=request.user).first()
        else:
            session_key = request.session.session_key
            cart = Cart.objects.filter(session_key=session_key, user=None).first()
        
        if not cart or cart.items.count() == 0:
            return Response({
                'success': False,
                'error': {'code': 'EMPTY_CART', 'message': 'Cart is empty'}
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # Handle agent attribution
        agent_code = serializer.validated_data.pop('agent_code', '') or ''
        attributed_agent_tep_id = ''
        
        if agent_code:
            # Normalize the agent code - remove dashes and make uppercase
            normalized_code = agent_code.replace('-', '').upper()
            
            # Find agent - prioritize exact affiliate_code match, then TEP ID
            # This prevents accidental attribution if TEP ID matches another's affiliate code
            agent = TepUser.objects.filter(
                affiliate_code=agent_code,
                role='agent', 
                status='active'
            ).first()
            
            if not agent:
                agent = TepUser.objects.filter(
                    affiliate_code=normalized_code,
                    role='agent', 
                    status='active'
                ).first()
            
            if not agent:
                agent = TepUser.objects.filter(
                    tep_id=agent_code.upper(),
                    role='agent', 
                    status='active'
                ).first()
            
            if agent:
                attributed_agent_tep_id = agent.tep_id
                # Note: Conversions are counted when order is APPROVED, not created
        
        # Create order
        user = request.user if request.user.is_authenticated else None
        order = serializer.save(
            user=user,
            subtotal=cart.total,
            total=cart.total,  # TODO: Add shipping calculation
            agent_code=agent_code,
            attributed_agent_tep_id=attributed_agent_tep_id
        )
        
        # Create order items
        for cart_item in cart.items.all():
            OrderItem.objects.create(
                order=order,
                product=cart_item.product,
                variant=cart_item.variant,
                education_tablet=cart_item.education_tablet,
                quantity=cart_item.quantity,
                unit_price=cart_item.unit_price
            )
        
        # Clear cart
        cart.items.all().delete()
        
        security_logger.info(
            f"Order {order.order_id} created by user {user.id if user else 'anonymous'} from IP {get_client_ip(request)}"
        )
        
        # TODO: Send confirmation emails
        # TODO: Integrate with DHL API
        
        return Response({
            'success': True,
            'data': OrderSerializer(order).data
        }, status=status.HTTP_201_CREATED)


# ============ TRADE-IN REQUESTS ============

class TradeInRequestView(APIView):
    """Handle trade-in requests"""
    permission_classes = [AllowAny]
    throttle_classes = [SensitiveOperationThrottle]  # Rate limit form submissions
    
    def post(self, request):
        serializer = TradeInRequestCreateSerializer(data=request.data)
        
        if not serializer.is_valid():
            return Response({
                'success': False,
                'error': {'code': 'VALIDATION_ERROR', 'details': serializer.errors}
            }, status=status.HTTP_400_BAD_REQUEST)
        
        data = serializer.validated_data
        
        # Validate inputs for potential injection
        text_fields = ['name', 'currentDevice', 'message']
        for field in text_fields:
            if field in data and data[field]:
                is_valid, error = InputValidator.validate_text_input(data[field])
                if not is_valid:
                    security_logger.warning(
                        f"Suspicious input in trade-in {field} from IP {get_client_ip(request)}: {error}"
                    )
                    return Response({
                        'success': False,
                        'error': {'code': 'INVALID_INPUT', 'message': error}
                    }, status=status.HTTP_400_BAD_REQUEST)
        
        # Get product and variant if provided
        product = None
        variant = None
        if data.get('product_id'):
            try:
                product = Product.objects.get(id=data['product_id'])
            except Product.DoesNotExist:
                pass
        
        if data.get('variant_id'):
            try:
                variant = ProductVariant.objects.get(id=data['variant_id'])
            except ProductVariant.DoesNotExist:
                pass
        
        # Create trade-in request
        trade_in = TradeInRequest.objects.create(
            name=InputValidator.sanitize_html(data['name']),
            email=data['email'],
            phone=data['phone'],
            current_device=InputValidator.sanitize_html(data['currentDevice']),
            device_condition=data['deviceCondition'],
            message=InputValidator.sanitize_html(data.get('message', '')),
            product=product,
            product_name=InputValidator.sanitize_html(data.get('product_name', '')),
            variant=variant,
            variant_name=InputValidator.sanitize_html(data.get('variant_name', ''))
        )
        
        logger.info(
            f"Trade-in request {trade_in.id} created from IP {get_client_ip(request)}"
        )
        
        # Send email to user
        try:
            user_email_subject = 'Trade-In Request Received - TepStore'
            user_email_body = f"""
Dear {trade_in.name},

Thank you for your trade-in request!

We have received your request to trade in your {trade_in.current_device} for the {trade_in.product_name or 'selected product'}.

Request Details:
- Your Device: {trade_in.current_device}
- Condition: {trade_in.get_device_condition_display()}
- Product You Want: {trade_in.product_name}
{f"- Variant: {trade_in.variant_name}" if trade_in.variant_name else ""}

Our team will review your request and contact you within 24-48 hours with an estimated trade-in value.

Best regards,
The TepStore Team
"""
            send_mail(
                user_email_subject,
                user_email_body,
                settings.DEFAULT_FROM_EMAIL,
                [trade_in.email],
                fail_silently=True
            )
        except Exception as e:
            logger.error(f"Error sending user email: {e}")
        
        # Send email to admin
        try:
            admin_email_subject = f'New Trade-In Request - {trade_in.name}'
            admin_email_body = f"""
New Trade-In Request Received!

Customer Details:
- Name: {trade_in.name}
- Email: {trade_in.email}
- Phone: {trade_in.phone}

Device Being Traded:
- Device: {trade_in.current_device}
- Condition: {trade_in.get_device_condition_display()}

Product Requested:
- Product: {trade_in.product_name}
{f"- Variant: {trade_in.variant_name}" if trade_in.variant_name else ""}

Additional Message:
{trade_in.message or 'None'}

---
View in admin: /admin/store/tradeinrequest/{trade_in.id}/change/
"""
            admin_email = getattr(settings, 'ADMIN_EMAIL', 'admin@tepstore.com')
            send_mail(
                admin_email_subject,
                admin_email_body,
                settings.DEFAULT_FROM_EMAIL,
                [admin_email],
                fail_silently=True
            )
        except Exception as e:
            logger.error(f"Error sending admin email: {e}")
        
        return Response({
            'success': True,
            'data': TradeInRequestSerializer(trade_in).data
        }, status=status.HTTP_201_CREATED)


# ============ AGENT PORTAL VIEWS ============

class IsApprovedAgent(BasePermission):
    """Permission check for approved agents only"""
    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        try:
            agent = request.user.agent_profile
            return agent.status == 'approved'
        except Agent.DoesNotExist:
            return False


class AgentRegisterView(generics.CreateAPIView):
    """Register a new agent (submit application)"""
    serializer_class = AgentRegistrationSerializer
    permission_classes = [AllowAny]
    
    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        if not serializer.is_valid():
            return Response({
                'success': False,
                'error': {'message': 'Validation failed', 'details': serializer.errors}
            }, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            agent = serializer.save()
            
            # Send notification email to admin
            try:
                admin_email = getattr(settings, 'ADMIN_EMAIL', 'admin@tepstore.com')
                send_mail(
                    f'New Agent Application - {agent.full_name}',
                    f"""
New agent application received!

Agent Details:
- Name: {agent.full_name}
- Phone: {agent.phone}
- Email: {agent.email}
- ID Number: {agent.id_number}
- Location: {agent.town}, {agent.county}

Agent ID: {agent.agent_id}

Please review in admin: /admin/store/agent/{agent.id}/change/
""",
                    settings.DEFAULT_FROM_EMAIL,
                    [admin_email],
                    fail_silently=True
                )
            except Exception as e:
                logger.error(f"Error sending agent application email: {e}")
            
            return Response({
                'success': True,
                'message': 'Your agent application has been submitted successfully. You will receive an email once approved.',
                'agent_id': agent.agent_id
            }, status=status.HTTP_201_CREATED)
            
        except Exception as e:
            logger.error(f"Agent registration error: {e}")
            return Response({
                'success': False,
                'error': {'message': 'Registration failed. Phone number may already be registered.'}
            }, status=status.HTTP_400_BAD_REQUEST)


class AgentLoginView(APIView):
    """Login for agents - returns agent status"""
    permission_classes = [AllowAny]
    
    def post(self, request):
        from django.contrib.auth import authenticate
        from rest_framework.authtoken.models import Token
        
        phone = request.data.get('phone')
        password = request.data.get('password')
        
        if not phone or not password:
            return Response({
                'success': False,
                'error': {'message': 'Phone and password are required'}
            }, status=status.HTTP_400_BAD_REQUEST)
        
        user = authenticate(username=phone, password=password)
        
        if not user:
            return Response({
                'success': False,
                'error': {'message': 'Invalid phone number or password'}
            }, status=status.HTTP_401_UNAUTHORIZED)
        
        # Check if user has agent profile
        try:
            agent = user.agent_profile
        except Agent.DoesNotExist:
            return Response({
                'success': False,
                'error': {'message': 'No agent account found. Please register as an agent.'}
            }, status=status.HTTP_404_NOT_FOUND)
        
        # Get or create token
        token, _ = Token.objects.get_or_create(user=user)
        
        return Response({
            'success': True,
            'token': token.key,
            'agent': AgentSerializer(agent).data
        })


class AgentProfileView(generics.RetrieveUpdateAPIView):
    """Get/Update current agent's profile"""
    serializer_class = AgentSerializer
    permission_classes = [IsAuthenticated]
    
    def get_object(self):
        try:
            return self.request.user.agent_profile
        except Agent.DoesNotExist:
            return None
    
    def retrieve(self, request, *args, **kwargs):
        agent = self.get_object()
        if not agent:
            return Response({
                'success': False,
                'error': {'message': 'Agent profile not found'}
            }, status=status.HTTP_404_NOT_FOUND)
        
        return Response({
            'success': True,
            'agent': AgentSerializer(agent).data
        })


class AgentDashboardView(APIView):
    """Dashboard statistics for agent"""
    permission_classes = [IsAuthenticated, IsApprovedAgent]
    
    def get(self, request):
        agent = request.user.agent_profile
        leads = agent.leads.all()
        
        # Calculate statistics
        from django.utils import timezone
        from datetime import timedelta
        
        now = timezone.now()
        first_of_month = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
        
        this_month_leads = leads.filter(created_at__gte=first_of_month)
        this_month_closed = leads.filter(status='closed_won', closed_date__gte=first_of_month)
        
        stats = {
            'total_leads': leads.count(),
            'new_leads': leads.filter(status='new').count(),
            'qualified_leads': leads.filter(status='qualified').count(),
            'closed_won': leads.filter(status='closed_won').count(),
            'closed_lost': leads.filter(status='closed_lost').count(),
            'total_deal_value': leads.filter(status='closed_won').aggregate(total=Sum('deal_value'))['total'] or 0,
            'total_commission': leads.filter(status='closed_won').aggregate(total=Sum('commission_earned'))['total'] or 0,
            'this_month_leads': this_month_leads.count(),
            'this_month_commission': this_month_closed.aggregate(total=Sum('commission_earned'))['total'] or 0,
        }
        
        return Response({
            'success': True,
            'data': stats
        })


class LeadViewSet(viewsets.ModelViewSet):
    """CRUD for leads - agents can only see their own leads"""
    permission_classes = [IsAuthenticated, IsApprovedAgent]
    
    def get_serializer_class(self):
        if self.action == 'create':
            return LeadCreateSerializer
        if self.action in ['update', 'partial_update']:
            return LeadUpdateSerializer
        return LeadSerializer
    
    def get_queryset(self):
        agent = self.request.user.agent_profile
        # OPTIMIZATION: Use select_related for foreign keys to avoid N+1 queries
        queryset = Lead.objects.filter(agent=agent).select_related('employer', 'device', 'agent')
        
        # Filter by status
        status_filter = self.request.query_params.get('status')
        if status_filter:
            queryset = queryset.filter(status=status_filter)
        
        # Filter by customer type
        customer_type = self.request.query_params.get('customer_type')
        if customer_type:
            queryset = queryset.filter(customer_type=customer_type)
        
        return queryset.order_by('-created_at')
    
    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        if not serializer.is_valid():
            return Response({
                'success': False,
                'error': {'message': 'Validation failed', 'details': serializer.errors}
            }, status=status.HTTP_400_BAD_REQUEST)
        
        agent = request.user.agent_profile
        lead = serializer.save(agent=agent)
        
        return Response({
            'success': True,
            'message': 'Lead created successfully',
            'data': LeadSerializer(lead).data
        }, status=status.HTTP_201_CREATED)
    
    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        
        if not serializer.is_valid():
            return Response({
                'success': False,
                'error': {'message': 'Validation failed', 'details': serializer.errors}
            }, status=status.HTTP_400_BAD_REQUEST)
        
        lead = serializer.save()
        
        return Response({
            'success': True,
            'message': 'Lead updated successfully',
            'data': LeadSerializer(lead).data
        })
    
    @action(detail=True, methods=['post'])
    def close_deal(self, request, pk=None):
        """Close a deal with deal value"""
        lead = self.get_object()
        deal_value = request.data.get('deal_value')
        
        if not deal_value:
            return Response({
                'success': False,
                'error': {'message': 'Deal value is required'}
            }, status=status.HTTP_400_BAD_REQUEST)
        
        lead.status = 'closed_won'
        lead.deal_value = deal_value
        lead.save()  # This triggers commission calculation in model save
        
        # Log the activity
        log_agent_activity(
            agent=lead.agent,
            action='lead_updated',
            description=f'Closed deal for lead {lead.lead_id} with value KES {deal_value}',
            lead=lead,
            request=request
        )
        
        return Response({
            'success': True,
            'message': 'Deal closed successfully!',
            'data': LeadSerializer(lead).data
        })
    
    @action(detail=True, methods=['post'])
    def submit_financing_intent(self, request, pk=None):
        """Submit financing intent for a lead"""
        lead = self.get_object()
        
        if not lead.device:
            return Response({
                'success': False,
                'error': {'message': 'Please select a device before submitting financing intent'}
            }, status=status.HTTP_400_BAD_REQUEST)
        
        if not lead.financing_type:
            return Response({
                'success': False,
                'error': {'message': 'Please select a financing type'}
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # Update status
        from django.utils import timezone
        lead.financing_intent_status = 'submitted'
        lead.financing_submitted_at = timezone.now()
        lead.save()
        
        # Log the activity
        log_agent_activity(
            agent=lead.agent,
            action='lead_submitted',
            description=f'Submitted financing intent for lead {lead.lead_id} - {lead.get_financing_type_display()}',
            lead=lead,
            request=request
        )
        
        return Response({
            'success': True,
            'message': 'Financing intent submitted successfully!',
            'data': LeadSerializer(lead).data
        })


# ============ HELPER FUNCTIONS ============

def log_agent_activity(agent, action, description, lead=None, request=None):
    """Helper to log agent activities"""
    ip_address = None
    user_agent = ''
    
    if request:
        ip_address = get_client_ip(request)
        user_agent = request.META.get('HTTP_USER_AGENT', '')[:500]
    
    AgentActivityLog.objects.create(
        agent=agent,
        action=action,
        description=description,
        lead=lead,
        ip_address=ip_address,
        user_agent=user_agent
    )


def get_or_create_agent_wallet(agent):
    """Get or create wallet for an agent"""
    wallet, created = AgentWallet.objects.get_or_create(agent=agent)
    if created:
        # Initialize settlement cycle
        from django.utils import timezone
        from datetime import timedelta
        now = timezone.now()
        wallet.current_cycle_start = now.date().replace(day=1)
        # End of month
        next_month = (now.replace(day=28) + timedelta(days=4)).replace(day=1)
        wallet.current_cycle_end = next_month - timedelta(days=1)
        wallet.next_settlement_date = next_month + timedelta(days=5)  # 5th of next month
        wallet.save()
    return wallet


# ============ WALLET VIEWS ============

class AgentWalletView(APIView):
    """Get agent wallet details"""
    permission_classes = [IsAuthenticated, IsApprovedAgent]
    
    def get(self, request):
        agent = request.user.agent_profile
        wallet = get_or_create_agent_wallet(agent)
        
        return Response({
            'success': True,
            'wallet': AgentWalletSerializer(wallet).data
        })


class AgentWalletSummaryView(APIView):
    """Dashboard summary tiles for wallet"""
    permission_classes = [IsAuthenticated, IsApprovedAgent]
    
    def get(self, request):
        agent = request.user.agent_profile
        wallet = get_or_create_agent_wallet(agent)
        
        # Get admin fees for current period
        from django.utils import timezone
        now = timezone.now()
        first_of_month = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
        
        admin_fees_this_period = wallet.transactions.filter(
            transaction_type='admin_fee',
            created_at__gte=first_of_month
        ).aggregate(total=Sum('amount'))['total'] or 0
        
        summary = {
            'total_earnings': wallet.total_earnings,
            'admin_fees_this_period': admin_fees_this_period,
            'net_available': wallet.available_balance,
            'next_settlement_date': wallet.next_settlement_date
        }
        
        return Response({
            'success': True,
            'data': summary
        })


class AgentTransactionsView(generics.ListAPIView):
    """List agent wallet transactions"""
    serializer_class = AgentTransactionSerializer
    permission_classes = [IsAuthenticated, IsApprovedAgent]
    
    def get_queryset(self):
        agent = self.request.user.agent_profile
        wallet = get_or_create_agent_wallet(agent)
        
        queryset = wallet.transactions.all()
        
        # Filter by type
        txn_type = self.request.query_params.get('type')
        if txn_type:
            queryset = queryset.filter(transaction_type=txn_type)
        
        # Filter by cycle
        cycle = self.request.query_params.get('cycle')
        if cycle:
            queryset = queryset.filter(settlement_cycle=cycle)
        
        return queryset
    
    def list(self, request, *args, **kwargs):
        queryset = self.get_queryset()
        serializer = self.get_serializer(queryset, many=True)
        return Response({
            'success': True,
            'transactions': serializer.data
        })


# ============ ACTIVITY LOG VIEWS ============

class AgentActivityLogView(generics.ListAPIView):
    """List agent activity logs"""
    serializer_class = AgentActivityLogSerializer
    permission_classes = [IsAuthenticated, IsApprovedAgent]
    
    def get_queryset(self):
        agent = self.request.user.agent_profile
        queryset = agent.activity_logs.all()
        
        # Filter by action
        action = self.request.query_params.get('action')
        if action:
            queryset = queryset.filter(action=action)
        
        return queryset[:100]  # Limit to last 100
    
    def list(self, request, *args, **kwargs):
        queryset = self.get_queryset()
        serializer = self.get_serializer(queryset, many=True)
        return Response({
            'success': True,
            'activities': serializer.data
        })


# ============ APPROVED EMPLOYERS VIEW ============

class ApprovedEmployersView(generics.ListAPIView):
    """List employers approved for salary check-off (for agents)"""
    serializer_class = EmployerSerializer
    permission_classes = [IsAuthenticated, IsApprovedAgent]
    
    def get_queryset(self):
        queryset = Employer.objects.filter(is_active=True, is_approved_for_checkoff=True)
        
        # Search
        search = self.request.query_params.get('search')
        if search:
            queryset = queryset.filter(name__icontains=search)
        
        return queryset
    
    def list(self, request, *args, **kwargs):
        queryset = self.get_queryset()
        serializer = self.get_serializer(queryset, many=True)
        return Response({
            'success': True,
            'employers': serializer.data
        })


# ============ ADMIN FEE CONFIG VIEW ============

class AdminFeeConfigView(APIView):
    """Get admin fee configuration (for disclosure during registration)"""
    permission_classes = [AllowAny]
    
    def get(self, request):
        config = AdminFeeConfig.get_active_config()
        if not config:
            return Response({
                'success': True,
                'config': {
                    'fee_amount': 1000,
                    'deduction_cadence': 'monthly',
                    'disclosure_text': 'A market access fee of KES 1,000 is deducted from your earnings each month.'
                }
            })
        
        return Response({
            'success': True,
            'config': AdminFeeConfigSerializer(config).data
        })


# ============ AGENT PRODUCTS VIEW ============

class AgentProductsView(generics.ListAPIView):
    """List products available for agent-assisted sales"""
    serializer_class = ProductListSerializer
    permission_classes = [IsAuthenticated, IsApprovedAgent]
    
    def get_queryset(self):
        queryset = Product.objects.filter(is_active=True)
        
        # Filter by type (msme, consumer, enterprise)
        product_type = self.request.query_params.get('type')
        if product_type == 'msme':
            queryset = queryset.filter(msme_eligible=True)
        elif product_type == 'consumer':
            queryset = queryset.filter(consumer_eligible=True)
        elif product_type == 'enterprise':
            queryset = queryset.filter(enterprise_eligible=True)
        
        # Filter by category
        category = self.request.query_params.get('category')
        if category:
            queryset = queryset.filter(category__slug=category)
        
        # Search
        search = self.request.query_params.get('search')
        if search:
            queryset = queryset.filter(name__icontains=search)
        
        return queryset
    
    def list(self, request, *args, **kwargs):
        queryset = self.get_queryset()
        serializer = self.get_serializer(queryset, many=True)
        return Response({
            'success': True,
            'products': serializer.data
        })


# =============================================================================
#                    TEP HIERARCHY VIEWS
# =============================================================================

from .models import (
    TepUser, AgentInviteLink, KYCSubmission, TepActivityLog, 
    TepWallet, TepWalletTransaction, TepLead, AgentEscalation
)
from .serializers import (
    TepUserSerializer, TepUserMinimalSerializer, TepUserCreateSerializer,
    AgentInviteLinkSerializer, AgentInviteLinkCreateSerializer,
    KYCSubmissionSerializer, AgentKYCSubmitSerializer, TeamLeaderKYCSubmitSerializer, KYCReviewSerializer,
    AdminKYCSubmitSerializer, CommunityManagerKYCSubmitSerializer,
    TepActivityLogSerializer, TepWalletSerializer,
    TepLeadSerializer, TepLeadCreateSerializer,
    AgentEscalationSerializer, AgentEscalationCreateSerializer,
    CommunityManagerDashboardSerializer, TeamLeaderDashboardSerializer, AgentDashboardSerializer
)


# ============ TEP CUSTOM PERMISSIONS ============

class IsTepUser(BasePermission):
    """Check if user has TEP profile"""
    def has_permission(self, request, view):
        return hasattr(request.user, 'tep_profile')


class IsTepActive(BasePermission):
    """Check if TEP user is active"""
    def has_permission(self, request, view):
        if not hasattr(request.user, 'tep_profile'):
            return False
        return request.user.tep_profile.status == 'active'


class IsSuperAdmin(BasePermission):
    """Check if user is Super Admin"""
    def has_permission(self, request, view):
        if not hasattr(request.user, 'tep_profile'):
            return False
        return request.user.tep_profile.role == 'super_admin'


class IsAdmin(BasePermission):
    """Check if user is Admin or Super Admin"""
    def has_permission(self, request, view):
        if not hasattr(request.user, 'tep_profile'):
            return False
        return request.user.tep_profile.role in ['super_admin', 'admin']


class IsAdminOrCM(BasePermission):
    """Check if user is Admin, Super Admin, or Community Manager"""
    def has_permission(self, request, view):
        if not hasattr(request.user, 'tep_profile'):
            return False
        return request.user.tep_profile.role in ['super_admin', 'admin', 'community_manager']


class IsCommunityManager(BasePermission):
    """Check if user is Community Manager"""
    def has_permission(self, request, view):
        if not hasattr(request.user, 'tep_profile'):
            return False
        return request.user.tep_profile.role == 'community_manager'


class IsTeamLeader(BasePermission):
    """Check if user is Team Leader"""
    def has_permission(self, request, view):
        if not hasattr(request.user, 'tep_profile'):
            return False
        return request.user.tep_profile.role == 'team_leader'


class IsTepAgent(BasePermission):
    """Check if user is Agent"""
    def has_permission(self, request, view):
        if not hasattr(request.user, 'tep_profile'):
            return False
        return request.user.tep_profile.role == 'agent'


# ============ TEP USER VIEWS ============

class TepUserViewSet(viewsets.ModelViewSet):
    """ViewSet for TEP user management"""
    serializer_class = TepUserSerializer
    permission_classes = [IsAuthenticated, IsTepActive]
    
    def get_queryset(self):
        tep_user = self.request.user.tep_profile
        
        # Role-based access
        if tep_user.role == 'super_admin':
            queryset = TepUser.objects.all()
        elif tep_user.role == 'admin':
            # Can see CMs and below, but not Super Admins
            queryset = TepUser.objects.exclude(role='super_admin')
        elif tep_user.role == 'community_manager':
            # Can see themselves and their downline
            queryset = TepUser.objects.filter(
                models.Q(tep_id=tep_user.tep_id) |
                models.Q(root_tep_id=tep_user.tep_id) |
                models.Q(parent_tep_id=tep_user.tep_id)
            )
        elif tep_user.role == 'team_leader':
            # Can see themselves and their agents
            queryset = TepUser.objects.filter(
                models.Q(tep_id=tep_user.tep_id) |
                models.Q(parent_tep_id=tep_user.tep_id)
            )
        else:
            # Agents can only see themselves
            queryset = TepUser.objects.filter(tep_id=tep_user.tep_id)
        
        # Apply role filter if provided
        role_filter = self.request.query_params.get('role')
        if role_filter:
            queryset = queryset.filter(role=role_filter)
        
        # Apply status filter if provided
        status_filter = self.request.query_params.get('status')
        if status_filter:
            queryset = queryset.filter(status=status_filter)
        
        # Apply tep_id filter if provided
        tep_id_filter = self.request.query_params.get('tep_id')
        if tep_id_filter:
            queryset = queryset.filter(tep_id=tep_id_filter)
        
        return queryset
    
    def get_serializer_class(self):
        if self.action == 'create':
            return TepUserCreateSerializer
        return TepUserSerializer
    
    def partial_update(self, request, *args, **kwargs):
        """Override to prevent self-suspension via PATCH"""
        instance = self.get_object()
        actor = request.user.tep_profile
        
        # Check if trying to suspend themselves
        if 'status' in request.data and request.data['status'] == 'suspended':
            if instance.id == actor.id:
                return Response(
                    {'success': False, 'error': 'You cannot suspend yourself'},
                    status=status.HTTP_403_FORBIDDEN
                )
            # Cannot suspend Super Admin
            if instance.role == 'super_admin':
                return Response(
                    {'success': False, 'error': 'Cannot suspend Super Admin'},
                    status=status.HTTP_403_FORBIDDEN
                )
        
        return super().partial_update(request, *args, **kwargs)
    
    @action(detail=False, methods=['get'])
    def me(self, request):
        """Get current user's profile"""
        tep_user = request.user.tep_profile
        serializer = TepUserSerializer(tep_user)
        return Response({'success': True, 'user': serializer.data})
    
    @action(detail=True, methods=['post'], permission_classes=[IsAuthenticated, IsAdminOrCM])
    def suspend(self, request, pk=None):
        """Suspend a TEP user"""
        tep_user = self.get_object()
        actor = request.user.tep_profile
        
        # Cannot suspend yourself
        if tep_user.id == actor.id:
            return Response(
                {'success': False, 'error': 'You cannot suspend yourself'},
                status=status.HTTP_403_FORBIDDEN
            )
        
        # Cannot suspend Super Admin
        if tep_user.role == 'super_admin':
            return Response(
                {'success': False, 'error': 'Cannot suspend Super Admin'},
                status=status.HTTP_403_FORBIDDEN
            )
        
        # CM can only suspend users in their downline
        if actor.role == 'community_manager':
            if tep_user.root_tep_id != actor.tep_id and tep_user.parent_tep_id != actor.tep_id:
                return Response(
                    {'success': False, 'error': 'You can only suspend users in your network'},
                    status=status.HTTP_403_FORBIDDEN
                )
        
        tep_user.status = 'suspended'
        tep_user.save()
        
        TepActivityLog.log_action(
            actor=actor,
            action='user_suspended',
            description=f"Suspended user {tep_user.tep_id}",
            affected=tep_user,
            request=request
        )
        
        return Response({'success': True, 'message': f'User {tep_user.tep_id} has been suspended'})
    
    @action(detail=True, methods=['post'], permission_classes=[IsAuthenticated, IsAdminOrCM])
    def reactivate(self, request, pk=None):
        """Reactivate a suspended TEP user"""
        tep_user = self.get_object()
        actor = request.user.tep_profile
        
        if tep_user.status != 'suspended':
            return Response(
                {'success': False, 'error': 'User is not suspended'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # CM can only reactivate users in their downline
        if actor.role == 'community_manager':
            if tep_user.root_tep_id != actor.tep_id and tep_user.parent_tep_id != actor.tep_id:
                return Response(
                    {'success': False, 'error': 'You can only reactivate users in your network'},
                    status=status.HTTP_403_FORBIDDEN
                )
        
        tep_user.status = 'active'
        tep_user.save()
        
        TepActivityLog.log_action(
            actor=actor,
            action='user_reactivated',
            description=f"Reactivated user {tep_user.tep_id}",
            affected=tep_user,
            request=request
        )
        
        return Response({'success': True, 'message': f'User {tep_user.tep_id} has been reactivated'})
    
    @action(detail=False, methods=['get'], permission_classes=[IsAuthenticated, IsCommunityManager])
    def team_leaders(self, request):
        """Get all team leaders under this CM"""
        cm = request.user.tep_profile
        team_leaders = TepUser.objects.filter(
            parent_tep_id=cm.tep_id,
            role='team_leader'
        )
        serializer = TepUserSerializer(team_leaders, many=True)
        return Response({'success': True, 'team_leaders': serializer.data})
    
    @action(detail=False, methods=['get'], permission_classes=[IsAuthenticated, IsCommunityManager])
    def all_agents(self, request):
        """Get all agents under this CM"""
        cm = request.user.tep_profile
        agents = TepUser.objects.filter(
            root_tep_id=cm.tep_id,
            role='agent'
        )
        serializer = TepUserSerializer(agents, many=True)
        return Response({'success': True, 'agents': serializer.data})
    
    @action(detail=False, methods=['get'], permission_classes=[IsAuthenticated, IsTeamLeader])
    def my_agents(self, request):
        """Get all agents under this Team Leader"""
        tl = request.user.tep_profile
        agents = TepUser.objects.filter(
            parent_tep_id=tl.tep_id,
            role='agent'
        )
        serializer = TepUserSerializer(agents, many=True)
        return Response(serializer.data)
    
    @action(detail=True, methods=['post'], permission_classes=[IsAuthenticated, IsTepActive])
    def toggle_kiosk(self, request, pk=None):
        """Toggle kiosk mode for an agent (ONLY CM can do this)"""
        agent = self.get_object()
        actor = request.user.tep_profile
        
        # Only agents can be put in kiosk mode
        if agent.role != 'agent':
            return Response(
                {'success': False, 'error': 'Only agents can be put in kiosk mode'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # ONLY Community Managers can toggle kiosk mode
        if actor.role != 'community_manager':
            return Response(
                {'success': False, 'error': 'Only Community Managers can toggle kiosk mode'},
                status=status.HTTP_403_FORBIDDEN
            )
        
        # CM can only toggle agents in their network
        if agent.root_tep_id != actor.tep_id:
            return Response(
                {'success': False, 'error': 'You can only manage agents in your network'},
                status=status.HTTP_403_FORBIDDEN
            )
        
        from django.utils import timezone
        
        # Toggle the mode
        agent.is_kiosk_mode = not agent.is_kiosk_mode
        if agent.is_kiosk_mode:
            agent.kiosk_enabled_at = timezone.now()
            agent.kiosk_enabled_by = actor
        else:
            agent.kiosk_enabled_at = None
            agent.kiosk_enabled_by = None
        agent.save()
        
        # Log the action
        TepActivityLog.log_action(
            actor=actor,
            action='user_updated',
            description=f"{'Enabled' if agent.is_kiosk_mode else 'Disabled'} kiosk mode for {agent.tep_id}",
            affected=agent,
            request=request
        )
        
        return Response({
            'success': True,
            'is_kiosk_mode': agent.is_kiosk_mode,
            'message': f"Kiosk mode {'enabled' if agent.is_kiosk_mode else 'disabled'} for {agent.full_name}"
        })


class TepUserHierarchyView(APIView):
    """View for getting hierarchy information"""
    permission_classes = [IsAuthenticated, IsTepActive]
    
    def get(self, request):
        tep_user = request.user.tep_profile
        
        response_data = {
            'success': True,
            'user': TepUserSerializer(tep_user).data,
            'hierarchy': {}
        }
        
        if tep_user.role in ['community_manager']:
            # Get team leaders
            team_leaders = TepUser.objects.filter(
                parent_tep_id=tep_user.tep_id,
                role='team_leader'
            )
            response_data['hierarchy']['team_leaders'] = TepUserMinimalSerializer(team_leaders, many=True).data
            
            # Get agents
            agents = TepUser.objects.filter(
                root_tep_id=tep_user.tep_id,
                role='agent'
            )
            response_data['hierarchy']['agents'] = TepUserMinimalSerializer(agents, many=True).data
            
        elif tep_user.role == 'team_leader':
            # Get agents
            agents = TepUser.objects.filter(
                parent_tep_id=tep_user.tep_id,
                role='agent'
            )
            response_data['hierarchy']['agents'] = TepUserMinimalSerializer(agents, many=True).data
            
            # Get parent CM
            parent_cm = TepUser.objects.filter(tep_id=tep_user.parent_tep_id).first()
            if parent_cm:
                response_data['hierarchy']['community_manager'] = TepUserMinimalSerializer(parent_cm).data
        
        elif tep_user.role == 'agent':
            # Get parent TL
            parent_tl = TepUser.objects.filter(tep_id=tep_user.parent_tep_id).first()
            if parent_tl:
                response_data['hierarchy']['team_leader'] = TepUserMinimalSerializer(parent_tl).data
            
            # Get root CM
            root_cm = TepUser.objects.filter(tep_id=tep_user.root_tep_id).first()
            if root_cm:
                response_data['hierarchy']['community_manager'] = TepUserMinimalSerializer(root_cm).data
        
        return Response(response_data)


# ============ INVITE LINK VIEWS ============

class AgentInviteLinkViewSet(viewsets.ModelViewSet):
    """ViewSet for managing invite links"""
    serializer_class = AgentInviteLinkSerializer
    permission_classes = [IsAuthenticated, IsTepActive, IsTeamLeader]
    
    def get_queryset(self):
        return AgentInviteLink.objects.filter(
            team_leader=self.request.user.tep_profile
        )
    
    def get_serializer_class(self):
        if self.action == 'create':
            return AgentInviteLinkCreateSerializer
        return AgentInviteLinkSerializer
    
    @action(detail=True, methods=['post'])
    def revoke(self, request, pk=None):
        """Revoke an invite link"""
        invite_link = self.get_object()
        
        if invite_link.status != 'active':
            return Response(
                {'success': False, 'error': 'Only active links can be revoked'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        invite_link.status = 'revoked'
        invite_link.save()
        
        TepActivityLog.log_action(
            actor=request.user.tep_profile,
            action='invite_revoked',
            description=f"Revoked invite link {invite_link.invite_code[:8]}...",
            request=request
        )
        
        return Response({'success': True, 'message': 'Invite link revoked'})
    
    @action(detail=False, methods=['get'])
    def stats(self, request):
        """Get invite link statistics"""
        team_leader = request.user.tep_profile
        links = AgentInviteLink.objects.filter(team_leader=team_leader)
        
        return Response({
            'success': True,
            'stats': {
                'total_created': links.count(),
                'active': links.filter(status='active').count(),
                'used': links.filter(status='used').count(),
                'expired': links.filter(status='expired').count(),
                'revoked': links.filter(status='revoked').count(),
                'remaining_slots': team_leader.remaining_invites
            }
        })


class InviteLinkValidateView(APIView):
    """Public view to validate invite link before agent registration"""
    permission_classes = [AllowAny]
    
    def get(self, request, invite_code):
        try:
            invite_link = AgentInviteLink.objects.get(invite_code=invite_code)
        except AgentInviteLink.DoesNotExist:
            return Response(
                {'success': False, 'valid': False, 'error': 'Invalid invite code'},
                status=status.HTTP_404_NOT_FOUND
            )
        
        if not invite_link.is_valid:
            error_messages = {
                'used': 'This invite link has already been used',
                'expired': 'This invite link has expired',
                'revoked': 'This invite link has been revoked'
            }
            return Response({
                'success': False,
                'valid': False,
                'error': error_messages.get(invite_link.status, 'This invite link is no longer valid')
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # Get team leader info for display
        team_leader = invite_link.team_leader
        
        return Response({
            'success': True,
            'valid': True,
            'team_leader': {
                'tep_id': team_leader.tep_id,
                'name': team_leader.full_name
            },
            'expires_at': invite_link.expires_at
        })


# ============ KYC SUBMISSION VIEWS ============

class KYCSubmissionViewSet(viewsets.ModelViewSet):
    """ViewSet for KYC submissions"""
    serializer_class = KYCSubmissionSerializer
    permission_classes = [IsAuthenticated, IsTepActive]
    
    def get_queryset(self):
        tep_user = self.request.user.tep_profile
        
        if tep_user.role == 'community_manager':
            # CM sees KYC submissions assigned to them
            return KYCSubmission.objects.filter(approver_tep_id=tep_user.tep_id)
        elif tep_user.role in ['super_admin', 'admin']:
            return KYCSubmission.objects.all()
        return KYCSubmission.objects.none()
    
    @action(detail=True, methods=['post'], permission_classes=[IsAuthenticated, IsTepActive])
    def review(self, request, pk=None):
        """Approve or reject KYC submission"""
        submission = self.get_object()
        reviewer = request.user.tep_profile
        
        # Super Admin and Admin can review any, CM can only review their own TL/Agent submissions
        if reviewer.role == 'community_manager':
            if submission.approver_tep_id != reviewer.tep_id:
                return Response(
                    {'success': False, 'error': 'You are not authorized to review this submission'},
                    status=status.HTTP_403_FORBIDDEN
                )
        elif reviewer.role not in ['super_admin', 'admin']:
            return Response(
                {'success': False, 'error': 'You do not have permission to review KYC submissions'},
                status=status.HTTP_403_FORBIDDEN
            )
        
        serializer = KYCReviewSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        
        action = serializer.validated_data['action']
        
        if action == 'approve':
            tep_user, temp_password = submission.approve(reviewer)
            
            # Create wallet for agents
            if tep_user.role == 'agent':
                TepWallet.objects.create(tep_user=tep_user)
            
            return Response({
                'success': True,
                'message': f'KYC approved. Account created for {tep_user.full_name}',
                'tep_id': tep_user.tep_id,
                'temporary_password': temp_password  # In production, send via secure channel
            })
        else:
            rejection_reason = serializer.validated_data['rejection_reason']
            submission.reject(reviewer, rejection_reason)
            
            return Response({
                'success': True,
                'message': 'KYC rejected',
                'rejection_reason': rejection_reason
            })
    
    @action(detail=False, methods=['get'])
    def pending(self, request):
        """Get pending KYC submissions"""
        queryset = self.get_queryset().filter(status='pending')
        serializer = KYCSubmissionSerializer(queryset, many=True)
        return Response({
            'success': True,
            'submissions': serializer.data
        })


class AgentSelfRegisterView(generics.CreateAPIView):
    """Public view for agent self-registration via invite link"""
    serializer_class = AgentKYCSubmitSerializer
    permission_classes = [AllowAny]
    
    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        submission = serializer.save()
        
        return Response({
            'success': True,
            'message': 'KYC submitted successfully. You will be notified once reviewed.',
            'submission_id': submission.submission_id
        }, status=status.HTTP_201_CREATED)


class AdminOnboardView(generics.CreateAPIView):
    """View for Super Admin to onboard new Admin"""
    serializer_class = AdminKYCSubmitSerializer
    permission_classes = [IsAuthenticated, IsSuperAdmin]
    
    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        submission = serializer.save()
        
        return Response({
            'success': True,
            'message': 'Admin KYC submitted. Review and approve to create account.',
            'submission_id': submission.submission_id
        }, status=status.HTTP_201_CREATED)


class CommunityManagerOnboardView(generics.CreateAPIView):
    """View for Admin to onboard new Community Manager"""
    serializer_class = CommunityManagerKYCSubmitSerializer
    permission_classes = [IsAuthenticated, IsAdmin]
    
    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        submission = serializer.save()
        
        return Response({
            'success': True,
            'message': 'Community Manager KYC submitted. Review and approve to create account.',
            'submission_id': submission.submission_id
        }, status=status.HTTP_201_CREATED)


class TeamLeaderOnboardView(generics.CreateAPIView):
    """View for CM to onboard new Team Leader"""
    serializer_class = TeamLeaderKYCSubmitSerializer
    permission_classes = [IsAuthenticated, IsCommunityManager]
    
    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        submission = serializer.save()
        
        return Response({
            'success': True,
            'message': 'Team Leader KYC submitted. Review and approve to create account.',
            'submission_id': submission.submission_id
        }, status=status.HTTP_201_CREATED)


# ============ TEP DASHBOARD VIEWS ============

class TepDashboardView(APIView):
    """Role-based dashboard view"""
    permission_classes = [IsAuthenticated, IsTepActive]
    
    def get(self, request):
        tep_user = request.user.tep_profile
        
        # Route to appropriate dashboard based on role
        if tep_user.role == 'community_manager':
            return self._cm_dashboard(tep_user)
        elif tep_user.role == 'team_leader':
            return self._tl_dashboard(tep_user)
        elif tep_user.role == 'agent':
            return self._agent_dashboard(tep_user)
        elif tep_user.role in ['super_admin', 'admin']:
            return self._admin_dashboard(tep_user)
        
        return Response({'success': False, 'error': 'Unknown role'}, status=400)
    
    def _cm_dashboard(self, cm):
        """Community Manager dashboard"""
        from django.db.models import Count, Sum
        
        team_leaders = TepUser.objects.filter(parent_tep_id=cm.tep_id, role='team_leader')
        agents = TepUser.objects.filter(root_tep_id=cm.tep_id, role='agent')
        leads = TepLead.objects.filter(community_manager_tep_id=cm.tep_id)
        pending_kyc = KYCSubmission.objects.filter(
            approver_tep_id=cm.tep_id,
            status='pending'
        )
        escalations = AgentEscalation.objects.filter(
            assigned_to_tep_id=cm.tep_id,
            status__in=['open', 'in_progress']
        )
        
        return Response({
            'success': True,
            'role': 'community_manager',
            'user': TepUserSerializer(cm).data,
            'stats': {
                'total_team_leaders': team_leaders.count(),
                'active_team_leaders': team_leaders.filter(status='active').count(),
                'total_agents': agents.count(),
                'active_agents': agents.filter(status='active').count(),
                'pending_kyc_count': pending_kyc.count(),
                'total_leads': leads.count(),
                'closed_leads': leads.filter(status='closed_won').count(),
                'total_revenue': leads.filter(status='closed_won').aggregate(
                    total=Sum('deal_value')
                )['total'] or 0,
                'open_escalations': escalations.count()
            },
            'pending_kyc': KYCSubmissionSerializer(pending_kyc[:5], many=True).data,
            'recent_escalations': AgentEscalationSerializer(escalations[:5], many=True).data
        })
    
    def _tl_dashboard(self, tl):
        """Team Leader dashboard"""
        from django.db.models import Sum, Q
        from decimal import Decimal
        from .models import Order, DLightApplication, FinancingApplication
        
        agents = TepUser.objects.filter(parent_tep_id=tl.tep_id, role='agent')
        leads = TepLead.objects.filter(team_leader_tep_id=tl.tep_id)
        active_invites = AgentInviteLink.objects.filter(
            team_leader=tl,
            status='active'
        )
        escalations = AgentEscalation.objects.filter(
            raised_by_tep_id=tl.tep_id,
            status__in=['open', 'in_progress']
        )
        
        # Get all agent TEP IDs and affiliate codes for sales tracking
        agent_tep_ids = list(agents.values_list('tep_id', flat=True))
        agent_affiliate_codes = list(agents.exclude(affiliate_code='').values_list('affiliate_code', flat=True))
        
        # 1. Shop Orders attributed to team's agents
        team_orders = Order.objects.filter(
            Q(attributed_agent_tep_id__in=agent_tep_ids) |
            Q(agent_code__in=agent_affiliate_codes)
        )
        shop_total = team_orders.count()
        shop_value = team_orders.aggregate(total=Sum('total'))['total'] or Decimal('0')
        shop_confirmed = team_orders.filter(status__in=['delivered', 'confirmed', 'shipped']).count()
        shop_pending = team_orders.filter(status='pending').count()
        
        # 2. D.light Applications from team's agents
        team_dlight = DLightApplication.objects.filter(
            Q(attributed_agent_tep_id__in=agent_tep_ids) |
            Q(agent_code__in=agent_affiliate_codes)
        )
        dlight_confirmed = team_dlight.filter(status__in=['approved', 'completed']).count()
        dlight_pending = team_dlight.filter(status='pending').count()
        dlight_value = Decimal('0')
        for app in team_dlight.filter(status__in=['approved', 'completed']):
            if app.device:
                dlight_value += app.device.price or Decimal('0')
        
        # 3. Financing Applications from team's agents
        team_financing = FinancingApplication.objects.filter(
            Q(attributed_agent_tep_id__in=agent_tep_ids) |
            Q(agent_code__in=agent_affiliate_codes)
        )
        financing_confirmed = team_financing.filter(status__in=['approved', 'confirmed', 'completed']).count()
        financing_pending = team_financing.filter(status='pending').count()
        financing_value = Decimal('0')
        for app in team_financing.filter(status__in=['approved', 'confirmed', 'completed']):
            if app.product:
                financing_value += app.product.current_price or Decimal('0')
        
        # Combined team sales stats
        total_sales = shop_confirmed + dlight_confirmed + financing_confirmed
        total_pending = shop_pending + dlight_pending + financing_pending
        total_value = float(shop_value) + float(dlight_value) + float(financing_value)
        
        return Response({
            'success': True,
            'role': 'team_leader',
            'user': TepUserSerializer(tl).data,
            'stats': {
                'total_agents': agents.count(),
                'active_agents': agents.filter(status='active').count(),
                'remaining_invite_slots': tl.remaining_invites,
                'active_invite_links': active_invites.count(),
                'total_leads': leads.count(),
                'closed_leads': leads.filter(status='closed_won').count(),
                'team_revenue': leads.filter(status='closed_won').aggregate(
                    total=Sum('deal_value')
                )['total'] or 0,
                'open_escalations': escalations.count(),
                # Team sales stats
                'total_sales': total_sales,
                'pending_sales': total_pending,
                'total_sales_value': total_value
            },
            'agents': TepUserMinimalSerializer(agents, many=True).data,
            'recent_leads': TepLeadSerializer(leads.order_by('-created_at')[:5], many=True).data
        })
    
    def _agent_dashboard(self, agent):
        """Agent dashboard"""
        leads = TepLead.objects.filter(agent_tep_id=agent.tep_id)
        wallet = TepWallet.objects.filter(tep_user=agent).first()
        
        return Response({
            'success': True,
            'role': 'agent',
            'user': TepUserSerializer(agent).data,
            'stats': {
                'total_leads': leads.count(),
                'new_leads': leads.filter(status='new').count(),
                'closed_won': leads.filter(status='closed_won').count(),
                'closed_lost': leads.filter(status='closed_lost').count(),
                'total_earnings': wallet.total_earnings if wallet else 0,
                'available_balance': wallet.available_balance if wallet else 0,
                'pending_balance': wallet.pending_balance if wallet else 0
            },
            'recent_leads': TepLeadSerializer(leads.order_by('-created_at')[:10], many=True).data,
            'wallet': TepWalletSerializer(wallet).data if wallet else None
        })
    
    def _admin_dashboard(self, admin):
        """Admin/Super Admin dashboard"""
        from django.db.models import Count, Sum
        from decimal import Decimal
        
        # Get network-wide sales stats from all models
        from .models import Order, DLightApplication, FinancingApplication
        
        # Total leads stats
        total_leads = TepLead.objects.count()
        new_leads = TepLead.objects.filter(status='new').count()
        closed_won_leads = TepLead.objects.filter(status='closed_won').count()
        leads_value = TepLead.objects.filter(status='closed_won').aggregate(
            total=Sum('deal_value')
        )['total'] or 0
        
        # 1. Shop Orders - ALL orders (network-wide)
        all_orders = Order.objects.all()
        shop_total = all_orders.count()
        shop_value = all_orders.aggregate(total=Sum('total'))['total'] or Decimal('0')
        shop_confirmed = all_orders.filter(status__in=['delivered', 'confirmed', 'shipped']).count()
        shop_pending = all_orders.filter(status='pending').count()
        
        # 2. D.light Applications - ALL applications
        dlight_apps = DLightApplication.objects.all()
        dlight_total = dlight_apps.count()
        dlight_confirmed = dlight_apps.filter(status__in=['approved', 'completed']).count()
        dlight_pending = dlight_apps.filter(status='pending').count()
        dlight_value = Decimal('0')
        for app in dlight_apps.filter(status__in=['approved', 'completed']):
            if app.device:
                dlight_value += app.device.price or Decimal('0')
        
        # 3. MSME Financing Applications - ALL applications
        financing_apps = FinancingApplication.objects.all()
        financing_total = financing_apps.count()
        financing_confirmed = financing_apps.filter(status__in=['approved', 'confirmed', 'completed']).count()
        financing_pending = financing_apps.filter(status='pending').count()
        financing_value = Decimal('0')
        for app in financing_apps.filter(status__in=['approved', 'confirmed', 'completed']):
            if app.product:
                financing_value += app.product.current_price or Decimal('0')
        
        # Combined stats (same logic as agent view)
        total_sales = shop_confirmed + dlight_confirmed + financing_confirmed
        total_pending = shop_pending + dlight_pending + financing_pending
        total_value = float(shop_value) + float(dlight_value) + float(financing_value)
        pending_value = all_orders.filter(status='pending').aggregate(total=Sum('total'))['total'] or Decimal('0')
        
        return Response({
            'success': True,
            'role': admin.role,
            'user': TepUserSerializer(admin).data,
            'stats': {
                'total_community_managers': TepUser.objects.filter(role='community_manager').count(),
                'total_team_leaders': TepUser.objects.filter(role='team_leader').count(),
                'total_agents': TepUser.objects.filter(role='agent').count(),
                'pending_kyc_count': KYCSubmission.objects.filter(status='pending').count(),
                'total_leads': total_leads,
                'new_leads': new_leads,
                'closed_won_leads': closed_won_leads,
                'leads_value': leads_value,
                'open_escalations': AgentEscalation.objects.filter(
                    status__in=['open', 'in_progress']
                ).count(),
                # Network-wide sales stats (same format as agent view)
                'total_sales': total_sales,  # Confirmed/completed sales
                'pending_sales': total_pending,  # Pending sales
                'completed_sales': total_sales,  # Same as total_sales
                'total_sales_value': total_value,  # Value of completed sales
                'pending_sales_value': float(pending_value)  # Value of pending sales
            }
        })


# ============ TEP LEAD VIEWS ============

class TepLeadViewSet(viewsets.ModelViewSet):
    """ViewSet for TEP leads"""
    serializer_class = TepLeadSerializer
    permission_classes = [IsAuthenticated, IsTepActive]
    
    def get_queryset(self):
        tep_user = self.request.user.tep_profile
        
        if tep_user.role == 'agent':
            return TepLead.objects.filter(agent_tep_id=tep_user.tep_id)
        elif tep_user.role == 'team_leader':
            return TepLead.objects.filter(team_leader_tep_id=tep_user.tep_id)
        elif tep_user.role == 'community_manager':
            return TepLead.objects.filter(community_manager_tep_id=tep_user.tep_id)
        elif tep_user.role in ['super_admin', 'admin']:
            return TepLead.objects.all()
        return TepLead.objects.none()
    
    def get_serializer_class(self):
        if self.action == 'create':
            return TepLeadCreateSerializer
        return TepLeadSerializer
    
    @action(detail=True, methods=['post'])
    def update_status(self, request, pk=None):
        """Update lead status"""
        lead = self.get_object()
        new_status = request.data.get('status')
        
        valid_statuses = ['new', 'contacted', 'qualified', 'negotiation', 'closed_won', 'closed_lost']
        if new_status not in valid_statuses:
            return Response(
                {'success': False, 'error': f'Invalid status. Must be one of: {valid_statuses}'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        old_status = lead.status
        lead.status = new_status
        
        if new_status == 'closed_won':
            from django.utils import timezone
            lead.closed_date = timezone.now()
        
        lead.save()
        
        TepActivityLog.log_action(
            actor=request.user.tep_profile,
            action='user_updated',
            description=f"Updated lead {lead.lead_id} status: {old_status} → {new_status}",
            metadata={'lead_id': lead.lead_id, 'old_status': old_status, 'new_status': new_status},
            request=request
        )
        
        return Response({
            'success': True,
            'lead': TepLeadSerializer(lead).data
        })


# ============ ESCALATION VIEWS ============

class AgentEscalationViewSet(viewsets.ModelViewSet):
    """ViewSet for agent escalations"""
    serializer_class = AgentEscalationSerializer
    permission_classes = [IsAuthenticated, IsTepActive]
    
    def get_queryset(self):
        tep_user = self.request.user.tep_profile
        
        if tep_user.role == 'team_leader':
            return AgentEscalation.objects.filter(raised_by_tep_id=tep_user.tep_id)
        elif tep_user.role == 'community_manager':
            return AgentEscalation.objects.filter(assigned_to_tep_id=tep_user.tep_id)
        elif tep_user.role in ['super_admin', 'admin']:
            return AgentEscalation.objects.all()
        return AgentEscalation.objects.none()
    
    def get_serializer_class(self):
        if self.action == 'create':
            return AgentEscalationCreateSerializer
        return AgentEscalationSerializer
    
    @action(detail=True, methods=['post'], permission_classes=[IsAuthenticated, IsCommunityManager])
    def resolve(self, request, pk=None):
        """Resolve an escalation"""
        escalation = self.get_object()
        resolution_notes = request.data.get('resolution_notes', '')
        
        if not resolution_notes:
            return Response(
                {'success': False, 'error': 'Resolution notes are required'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        from django.utils import timezone
        escalation.status = 'resolved'
        escalation.resolution_notes = resolution_notes
        escalation.resolved_at = timezone.now()
        escalation.save()
        
        TepActivityLog.log_action(
            actor=request.user.tep_profile,
            action='user_updated',
            description=f"Resolved escalation {escalation.escalation_id}",
            metadata={'escalation_id': escalation.escalation_id},
            request=request
        )
        
        return Response({
            'success': True,
            'escalation': AgentEscalationSerializer(escalation).data
        })


# ============ TEP ACTIVITY LOG VIEWS ============

class TepActivityLogView(generics.ListAPIView):
    """View for TEP activity logs"""
    serializer_class = TepActivityLogSerializer
    permission_classes = [IsAuthenticated, IsTepActive]
    
    def get_queryset(self):
        tep_user = self.request.user.tep_profile
        
        if tep_user.role in ['super_admin', 'admin']:
            return TepActivityLog.objects.all()
        elif tep_user.role == 'community_manager':
            # See logs for self and downline
            return TepActivityLog.objects.filter(
                models.Q(actor_tep_id=tep_user.tep_id) |
                models.Q(affected_tep_id__in=tep_user.get_all_descendants())
            )
        elif tep_user.role == 'team_leader':
            # See logs for self and agents
            agent_tep_ids = list(TepUser.objects.filter(
                parent_tep_id=tep_user.tep_id
            ).values_list('tep_id', flat=True))
            return TepActivityLog.objects.filter(
                models.Q(actor_tep_id=tep_user.tep_id) |
                models.Q(actor_tep_id__in=agent_tep_ids) |
                models.Q(affected_tep_id__in=agent_tep_ids)
            )
        else:
            # Agents see only their own logs
            return TepActivityLog.objects.filter(
                models.Q(actor_tep_id=tep_user.tep_id) |
                models.Q(affected_tep_id=tep_user.tep_id)
            )


# ============ AFFILIATE TRACKING ============

class AffiliateTrackClickView(APIView):
    """Track affiliate link clicks"""
    permission_classes = [AllowAny]
    
    def post(self, request):
        affiliate_code = request.data.get('affiliate_code', '')
        
        if not affiliate_code:
            return Response({'success': False, 'error': 'Affiliate code required'}, status=400)
        
        # Find agent by affiliate code
        agent = TepUser.objects.filter(affiliate_code=affiliate_code, role='agent', status='active').first()
        if agent:
            agent.affiliate_clicks += 1
            agent.save(update_fields=['affiliate_clicks'])
            return Response({'success': True, 'tracked': True})
        
        return Response({'success': True, 'tracked': False})


class AgentSalesStatsView(APIView):
    """Get sales stats for an agent"""
    permission_classes = [IsAuthenticated, IsTepActive]
    
    def get(self, request):
        tep_user = request.user.tep_profile
        
        if tep_user.role != 'agent':
            return Response({'success': False, 'error': 'Only agents can view sales stats'}, status=403)
        
        from django.db.models import Sum, Count
        from decimal import Decimal
        
        tep_id = tep_user.tep_id
        agent_code = tep_user.affiliate_code
        
        # 1. Shop Orders - attributed by tep_id (primary) or agent_code (fallback)
        attributed_orders = Order.objects.filter(
            models.Q(attributed_agent_tep_id=tep_id) | 
            models.Q(agent_code=agent_code)
        )
        shop_total = attributed_orders.count()
        shop_value = attributed_orders.aggregate(total=Sum('total'))['total'] or Decimal('0')
        shop_confirmed = attributed_orders.filter(status__in=['delivered', 'confirmed', 'shipped']).count()
        shop_pending = attributed_orders.filter(status='pending').count()
        
        # 2. D.light Applications - attributed by tep_id (primary) or agent_code (fallback)
        dlight_apps = DLightApplication.objects.filter(
            models.Q(attributed_agent_tep_id=tep_id) | 
            models.Q(agent_code=agent_code)
        )
        dlight_total = dlight_apps.count()
        dlight_confirmed = dlight_apps.filter(status__in=['approved', 'completed']).count()
        dlight_pending = dlight_apps.filter(status='pending').count()
        # Calculate D.light value from approved/completed apps
        dlight_value = Decimal('0')
        for app in dlight_apps.filter(status__in=['approved', 'completed']):
            if app.device:
                dlight_value += app.device.price or Decimal('0')
        
        # 3. MSME Financing Applications - attributed by tep_id (primary) or agent_code (fallback)
        financing_apps = FinancingApplication.objects.filter(
            models.Q(attributed_agent_tep_id=tep_id) | 
            models.Q(agent_code=agent_code)
        )
        financing_total = financing_apps.count()
        financing_confirmed = financing_apps.filter(status__in=['approved', 'confirmed', 'completed']).count()
        financing_pending = financing_apps.filter(status='pending').count()
        financing_value = Decimal('0')
        for app in financing_apps.filter(status__in=['approved', 'confirmed', 'completed']):
            if app.product:
                financing_value += app.product.current_price or Decimal('0')
        
        # Combined stats
        total_sales = shop_confirmed + dlight_confirmed + financing_confirmed
        total_pending = shop_pending + dlight_pending + financing_pending
        total_value = float(shop_value) + float(dlight_value) + float(financing_value)
        
        return Response({
            'success': True,
            'stats': {
                'affiliate_code': agent_code,
                'affiliate_clicks': tep_user.affiliate_clicks,
                'affiliate_conversions': tep_user.affiliate_conversions,
                'total_sales': total_sales,  # Only confirmed/approved sales
                'total_value': total_value,
                'completed_sales': total_sales,  # Same as total_sales (only confirmed)
                'pending_sales': total_pending,
                # Detailed breakdown
                'breakdown': {
                    'shop_orders': {
                        'total': shop_total,
                        'confirmed': shop_confirmed,
                        'pending': shop_pending,
                        'value': float(shop_value),
                    },
                    'dlight': {
                        'total': dlight_total,
                        'confirmed': dlight_confirmed,
                        'pending': dlight_pending,
                        'value': float(dlight_value),
                    },
                    'financing': {
                        'total': financing_total,
                        'confirmed': financing_confirmed,
                        'pending': financing_pending,
                        'value': float(financing_value),
                    },
                },
            }
        })


class AggregatedSalesStatsView(APIView):
    """Get aggregated sales stats for all agents under a CM/TL/Admin"""
    permission_classes = [IsAuthenticated, IsTepActive]
    
    def get(self, request):
        tep_user = request.user.tep_profile
        
        # Only CMs, TLs, Admins can access
        if tep_user.role not in ['community_manager', 'team_leader', 'admin', 'super_admin']:
            return Response({'success': False, 'error': 'Access denied'}, status=403)
        
        from django.db.models import Sum
        from decimal import Decimal
        
        # Get agents under this user based on role
        if tep_user.role == 'super_admin' or tep_user.role == 'admin':
            # Admins see all agents
            agents = TepUser.objects.filter(role='agent', status='active')
        elif tep_user.role == 'community_manager':
            # CMs see agents under their team leaders
            team_leaders = TepUser.objects.filter(parent=tep_user, role='team_leader')
            agents = TepUser.objects.filter(parent__in=team_leaders, role='agent', status='active')
        else:  # team_leader
            # TLs see their direct agents
            agents = TepUser.objects.filter(parent=tep_user, role='agent', status='active')
        
        # Calculate stats for each agent
        agent_stats = []
        total_clicks = 0
        total_conversions = 0
        total_pending = 0
        total_value = Decimal('0')
        
        for agent in agents:
            agent_code = agent.affiliate_code
            tep_id = agent.tep_id
            
            # Get orders for this agent
            attributed_orders = Order.objects.filter(
                models.Q(attributed_agent_tep_id=tep_id) | 
                models.Q(agent_code=agent_code)
            )
            
            agent_conversions = attributed_orders.filter(status__in=['delivered', 'confirmed', 'shipped']).count()
            agent_pending = attributed_orders.filter(status='pending').count()
            agent_value = attributed_orders.aggregate(total=Sum('total'))['total'] or Decimal('0')
            
            # Include D.light and Financing apps
            dlight_apps = DLightApplication.objects.filter(
                models.Q(attributed_agent_tep_id=tep_id) | 
                models.Q(agent_code=agent_code)
            )
            agent_conversions += dlight_apps.filter(status__in=['approved', 'completed']).count()
            agent_pending += dlight_apps.filter(status='pending').count()
            
            financing_apps = FinancingApplication.objects.filter(
                models.Q(attributed_agent_tep_id=tep_id) | 
                models.Q(agent_code=agent_code)
            )
            agent_conversions += financing_apps.filter(status__in=['approved', 'confirmed', 'completed']).count()
            agent_pending += financing_apps.filter(status='pending').count()
            
            agent_stats.append({
                'agent_id': agent.id,
                'agent_name': agent.full_name,
                'agent_tep_id': agent.tep_id,
                'affiliate_code': agent.affiliate_code or '',
                'link_clicks': agent.affiliate_clicks,
                'conversions': agent_conversions,
                'pending_orders': agent_pending,
                'total_value': float(agent_value),
            })
            
            total_clicks += agent.affiliate_clicks
            total_conversions += agent_conversions
            total_pending += agent_pending
            total_value += agent_value
        
        return Response({
            'success': True,
            'stats': {
                'total_link_clicks': total_clicks,
                'total_conversions': total_conversions,
                'total_pending': total_pending,
                'total_value': float(total_value),
                'agents': agent_stats,
            }
        })


# ============ TEP WALLET VIEWS ============

class TepWalletView(APIView):
    """Get TEP agent wallet details with transactions"""
    permission_classes = [IsAuthenticated, IsTepActive]
    
    def get(self, request):
        tep_user = request.user.tep_profile
        
        if tep_user.role != 'agent':
            return Response({'success': False, 'error': 'Only agents have wallets'}, status=403)
        
        # Get or create wallet
        wallet, created = TepWallet.objects.get_or_create(tep_user=tep_user)
        
        # Get recent transactions
        transactions = TepWalletTransaction.objects.filter(wallet=wallet).order_by('-created_at')[:50]
        
        return Response({
            'success': True,
            'wallet': {
                'id': wallet.id,
                'balance': float(wallet.available_balance),
                'total_earnings': float(wallet.total_earnings),
                'total_fees_deducted': float(wallet.total_fees_deducted),
                'total_withdrawn': float(wallet.total_withdrawn),
                'pending_balance': float(wallet.pending_balance),
                'admin_fee_applied_this_cycle': wallet.admin_fee_applied_this_cycle,
                'next_settlement_date': wallet.next_settlement_date.isoformat() if wallet.next_settlement_date else None,
                'last_updated': wallet.updated_at.isoformat(),
            },
            'transactions': [
                {
                    'id': tx.id,
                    'transaction_id': tx.transaction_id,
                    'type': tx.transaction_type,
                    'amount': float(tx.amount),
                    'balance_after': float(tx.balance_after),
                    'description': tx.description,
                    'status': tx.status,
                    'created_at': tx.created_at.isoformat(),
                }
                for tx in transactions
            ]
        })


class TepWalletSettlementView(APIView):
    """Request settlement/withdrawal of available balance"""
    permission_classes = [IsAuthenticated, IsTepActive]
    
    def post(self, request):
        tep_user = request.user.tep_profile
        
        if tep_user.role != 'agent':
            return Response({'success': False, 'error': 'Only agents can request settlement'}, status=403)
        
        wallet = TepWallet.objects.filter(tep_user=tep_user).first()
        if not wallet:
            return Response({'success': False, 'error': 'Wallet not found'}, status=404)
        
        amount = request.data.get('amount')
        if amount:
            amount = float(amount)
        
        result = wallet.request_settlement(amount)
        
        if result['success']:
            return Response({
                'success': True,
                'message': f"Settlement of KES {result['amount']:,.0f} requested",
                'wallet': {
                    'balance': float(wallet.available_balance),
                    'pending_balance': float(wallet.pending_balance),
                }
            })
        else:
            return Response({'success': False, 'error': result['error']}, status=400)


# ============ TEP LOGIN VIEW ============

class TepLoginView(APIView):
    """Login view for TEP users"""
    permission_classes = [AllowAny]
    
    def post(self, request):
        from django.contrib.auth import authenticate
        from django.contrib.auth.models import User
        from rest_framework.authtoken.models import Token
        
        username_or_email = request.data.get('username')
        password = request.data.get('password')
        
        if not username_or_email or not password:
            return Response(
                {'success': False, 'error': 'Username and password are required'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Try to find user by email first - look for user with TEP profile
        user = None
        try:
            # Find users with this email that have a TEP profile
            user_objs = User.objects.filter(email=username_or_email)
            user_obj = None
            for u in user_objs:
                if hasattr(u, 'tep_profile'):
                    user_obj = u
                    break
            
            if user_obj:
                user = authenticate(username=user_obj.username, password=password)
            else:
                # Try with username directly
                user = authenticate(username=username_or_email, password=password)
        except Exception:
            # Try with username directly
            user = authenticate(username=username_or_email, password=password)
        
        if not user:
            return Response(
                {'success': False, 'error': 'Invalid credentials'},
                status=status.HTTP_401_UNAUTHORIZED
            )
        
        if not hasattr(user, 'tep_profile'):
            return Response(
                {'success': False, 'error': 'User does not have TEP profile'},
                status=status.HTTP_403_FORBIDDEN
            )
        
        tep_user = user.tep_profile
        
        if tep_user.status != 'active':
            return Response(
                {'success': False, 'error': f'Account is {tep_user.get_status_display()}'},
                status=status.HTTP_403_FORBIDDEN
            )
        
        # Get or create token
        token, _ = Token.objects.get_or_create(user=user)
        
        # Log login
        TepActivityLog.log_action(
            actor=tep_user,
            action='user_login',
            description=f"User {tep_user.tep_id} logged in",
            request=request
        )
        
        return Response({
            'success': True,
            'token': token.key,
            'user': TepUserSerializer(tep_user).data
        })

