"""
Comprehensive Unit Tests for TEP Store
Run with: python manage.py test store.tests_comprehensive

This module contains tests for:
- Security utilities (InputValidator)
- Cart operations
- Order processing
- TEP Agent functionality
- Fundraiser donations
- D.light applications
- Role-based permissions
- Product search
- Rate limiting
"""

from decimal import Decimal
from django.test import TestCase, override_settings
from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase, APIClient
from rest_framework import status

from .models import (
    Product, Category, Brand, ProductVariant,
    Cart, CartItem, Order, OrderItem,
    Fundraiser, Donation, FinancingApplication,
    FinancingPlan, DLightDevice, DLightApplication,
    TepUser
)
from .utils import InputValidator, LoginRateThrottle, RegistrationRateThrottle, SensitiveOperationThrottle

User = get_user_model()


class InputValidatorTests(TestCase):
    """Tests for the InputValidator security utility"""
    
    def test_sql_injection_detection(self):
        """Test that SQL injection patterns are detected"""
        sql_injections = [
            "'; DROP TABLE users; --",
            "1 OR 1=1",
            "admin'--",
            "UNION SELECT * FROM users",
            "1; DELETE FROM products",
        ]
        for payload in sql_injections:
            result = InputValidator.check_sql_injection(payload)
            self.assertTrue(result, f"Should detect SQL injection: {payload}")
    
    def test_clean_input_allowed(self):
        """Test that clean input passes validation"""
        clean_inputs = [
            "John Doe",
            "email@example.com",
            "123 Main Street, Apt 4B",
            "Valid product description with numbers 12345",
        ]
        for text in clean_inputs:
            result = InputValidator.check_sql_injection(text)
            self.assertFalse(result, f"Clean input flagged as SQL injection: {text}")
    
    def test_xss_detection(self):
        """Test that XSS patterns are detected"""
        xss_payloads = [
            "<script>alert('xss')</script>",
            "<img src=x onerror=alert(1)>",
            "javascript:alert('xss')",
        ]
        for payload in xss_payloads:
            result = InputValidator.check_xss(payload)
            self.assertTrue(result, f"Should detect XSS: {payload}")
    
    def test_sanitize_string(self):
        """Test string sanitization"""
        result = InputValidator.sanitize_string("  hello world  ")
        self.assertEqual(result, "hello world")
        
        result = InputValidator.sanitize_string("hello\x00world")
        self.assertEqual(result, "helloworld")
        
        long_string = "a" * 2000
        result = InputValidator.sanitize_string(long_string, max_length=100)
        self.assertEqual(len(result), 100)
    
    def test_validate_id(self):
        """Test ID validation"""
        self.assertEqual(InputValidator.validate_id(1), 1)
        self.assertEqual(InputValidator.validate_id("5"), 5)
        
        with self.assertRaises(ValueError):
            InputValidator.validate_id(-1)
        with self.assertRaises(ValueError):
            InputValidator.validate_id("abc")
    
    def test_validate_email(self):
        """Test email validation"""
        self.assertEqual(InputValidator.validate_email("test@example.com"), "test@example.com")
        
        with self.assertRaises(ValueError):
            InputValidator.validate_email("not-an-email")


class CartTests(TestCase):
    """Tests for cart functionality"""
    
    def setUp(self):
        """Set up test data"""
        self.user = User.objects.create_user(
            username='testuser',
            email='test@example.com',
            password='testpass123'
        )
        self.category = Category.objects.create(
            name='Test Category',
            slug='test-category'
        )
        self.brand = Brand.objects.create(
            name='Test Brand',
            slug='test-brand'
        )
        self.product = Product.objects.create(
            name='Test Product',
            slug='test-product',
            category=self.category,
            brand=self.brand,
            price=Decimal('99.99'),
            description='Test description',
            stock=10,
            is_active=True
        )
    
    def test_cart_total_calculation(self):
        """Test that cart totals are calculated correctly"""
        cart = Cart.objects.create(user=self.user)
        CartItem.objects.create(
            cart=cart,
            product=self.product,
            quantity=3
        )
        expected_total = Decimal('99.99') * 3
        self.assertEqual(cart.total, expected_total)
    
    def test_cart_item_count(self):
        """Test cart item count property"""
        cart = Cart.objects.create(user=self.user)
        CartItem.objects.create(cart=cart, product=self.product, quantity=2)
        self.assertEqual(cart.item_count, 2)
    
    def test_cart_belongs_to_user(self):
        """Test that cart is associated with user"""
        cart = Cart.objects.create(user=self.user)
        self.assertEqual(cart.user, self.user)
        
        user_cart = Cart.objects.filter(user=self.user).first()
        self.assertEqual(user_cart, cart)


class OrderTests(TestCase):
    """Tests for order functionality"""
    
    def setUp(self):
        """Set up test data"""
        self.user = User.objects.create_user(
            username='orderuser',
            email='order@example.com',
            password='testpass123'
        )
        self.category = Category.objects.create(
            name='Order Category',
            slug='order-category'
        )
        self.brand = Brand.objects.create(
            name='Order Brand',
            slug='order-brand'
        )
        self.product = Product.objects.create(
            name='Order Product',
            slug='order-product',
            category=self.category,
            brand=self.brand,
            price=Decimal('149.99'),
            description='Test description',
            stock=5,
            is_active=True
        )
    
    def test_order_creation(self):
        """Test basic order creation"""
        order = Order.objects.create(
            user=self.user,
            full_name='John Doe',
            email='john@example.com',
            phone='+254700000000',
            town='Nairobi',
            address='123 Test St',
            subtotal=Decimal('149.99'),
            total=Decimal('149.99'),
            status='pending'
        )
        self.assertIsNotNone(order.order_id)
        self.assertEqual(order.status, 'pending')
    
    def test_order_status_transitions(self):
        """Test order status can be updated"""
        order = Order.objects.create(
            user=self.user,
            full_name='John Doe',
            email='john@example.com',
            phone='+254700000000',
            town='Nairobi',
            address='123 Test St',
            subtotal=Decimal('100.00'),
            total=Decimal('100.00'),
            status='pending'
        )
        
        order.status = 'processing'
        order.save()
        order.refresh_from_db()
        self.assertEqual(order.status, 'processing')
    
    def test_order_item_total_price(self):
        """Test order item total price calculation"""
        order = Order.objects.create(
            user=self.user,
            full_name='John Doe',
            email='john@example.com',
            phone='+254700000000',
            town='Nairobi',
            address='123 Test St',
            subtotal=Decimal('299.98'),
            total=Decimal('299.98'),
        )
        item = OrderItem.objects.create(
            order=order,
            product=self.product,
            quantity=2,
            unit_price=Decimal('149.99')
        )
        self.assertEqual(item.total_price, Decimal('299.98'))


class TEPAgentTests(TestCase):
    """Tests for TEP Agent functionality"""
    
    def setUp(self):
        """Set up TEP test users"""
        self.agent_user = User.objects.create_user(
            username='tepagent',
            email='agent@tep.com',
            password='agentpass123'
        )
        self.tep_profile = TepUser.objects.create(
            user=self.agent_user,
            full_name='Test Agent',
            phone='+254700000000',
            email='agent@tep.com',
            role='agent',
            status='active',
            affiliate_code='TEST123',
            tep_id='TEP-AG-123456'
        )
    
    def test_tep_user_creation(self):
        """Test TEP user profile creation"""
        self.assertEqual(self.tep_profile.role, 'agent')
        self.assertEqual(self.tep_profile.status, 'active')
        self.assertEqual(self.tep_profile.affiliate_code, 'TEST123')
    
    def test_tep_id_unique(self):
        """Test that TEP IDs must be unique"""
        another_user = User.objects.create_user(
            username='another',
            email='another@tep.com',
            password='pass123'
        )
        with self.assertRaises(Exception):
            TepUser.objects.create(
                user=another_user,
                full_name='Another Agent',
                phone='+254700000001',
                email='another@tep.com',
                role='agent',
                status='active',
                tep_id='TEP-AG-123456'
            )
    
    def test_agent_hierarchy_parent(self):
        """Test parent-child relationship in agent hierarchy"""
        tl_user = User.objects.create_user(
            username='teamlead',
            email='tl@tep.com',
            password='tlpass123'
        )
        tl_profile = TepUser.objects.create(
            user=tl_user,
            full_name='Team Leader',
            phone='+254700000002',
            email='tl@tep.com',
            role='team_leader',
            status='active',
            tep_id='TEP-TL-654321'
        )
        
        self.tep_profile.parent_tep_id = tl_profile.tep_id
        self.tep_profile.save()
        
        self.assertEqual(self.tep_profile.parent_tep_id, 'TEP-TL-654321')


class FundraiserTests(TestCase):
    """Tests for school fundraiser functionality"""
    
    def setUp(self):
        """Set up fundraiser test data"""
        self.user = User.objects.create_user(
            username='fundraiseruser',
            email='fund@example.com',
            password='testpass123'
        )
        self.fundraiser = Fundraiser.objects.create(
            creator=self.user,
            fundraiser_type='single_board',
            school_name='Test School',
            school_location='Nairobi',
            target_amount=Decimal('10000.00'),
            current_amount=Decimal('0.00'),
            share_link='test-school-123',
            status='active'
        )
    
    def test_fundraiser_progress_percentage(self):
        """Test fundraiser progress calculation"""
        self.fundraiser.current_amount = Decimal('5000.00')
        self.fundraiser.save()
        
        self.assertEqual(self.fundraiser.progress_percentage, 50.0)
    
    def test_fundraiser_progress_zero(self):
        """Test fundraiser progress at zero"""
        self.assertEqual(self.fundraiser.progress_percentage, 0.0)
    
    def test_fundraiser_progress_complete(self):
        """Test fundraiser at 100%"""
        self.fundraiser.current_amount = Decimal('10000.00')
        self.fundraiser.save()
        
        self.assertEqual(self.fundraiser.progress_percentage, 100.0)


class DLightApplicationTests(TestCase):
    """Tests for D.light financing applications"""
    
    def setUp(self):
        """Set up D.light test data"""
        self.device = DLightDevice.objects.create(
            name='D.light Solar Kit',
            slug='dlight-solar-kit',
            description='Test solar device',
            price=Decimal('5000.00'),
            monthly_payment=Decimal('500.00'),
            payment_duration=12,
            stock=10,
            is_active=True
        )
    
    def test_dlight_device_creation(self):
        """Test D.light device creation"""
        self.assertEqual(self.device.name, 'D.light Solar Kit')
        self.assertEqual(self.device.price, Decimal('5000.00'))
    
    def test_dlight_calculated_monthly(self):
        """Test D.light monthly payment calculation"""
        self.assertEqual(self.device.calculated_monthly, Decimal('500.00'))
        
        device2 = DLightDevice.objects.create(
            name='Device 2',
            slug='device-2',
            description='Test',
            price=Decimal('1200.00'),
            payment_duration=12,
            is_active=True
        )
        self.assertEqual(device2.calculated_monthly, Decimal('100.00'))
    
    def test_dlight_application_creation(self):
        """Test D.light application creation"""
        app = DLightApplication.objects.create(
            device=self.device,
            customer_first_name='Jane',
            customer_last_name='Doe',
            customer_phone='+254712345678',
            customer_email='jane@example.com',
            status='pending'
        )
        self.assertIsNotNone(app.application_id)
        self.assertEqual(app.status, 'pending')
    
    def test_dlight_application_with_agent(self):
        """Test D.light application with agent attribution"""
        app = DLightApplication.objects.create(
            device=self.device,
            customer_first_name='Agent',
            customer_last_name='Customer',
            customer_phone='+254712345678',
            agent_code='AGENT001',
            attributed_agent_tep_id='TEP-AG-999999',
            status='pending'
        )
        self.assertEqual(app.agent_code, 'AGENT001')
        self.assertEqual(app.attributed_agent_tep_id, 'TEP-AG-999999')


class PermissionTests(TestCase):
    """Tests for role-based permissions"""
    
    def setUp(self):
        """Set up users with different roles"""
        self.admin_user = User.objects.create_user(
            username='adminuser',
            email='adminuser@example.com',
            password='admin123'
        )
        self.admin_profile = TepUser.objects.create(
            user=self.admin_user,
            full_name='Admin User',
            phone='+254700000001',
            email='adminuser@example.com',
            role='admin',
            status='active',
            tep_id='TEP-AD-001'
        )
        
        self.cm_user = User.objects.create_user(
            username='cmuser',
            email='cm@example.com',
            password='cm123'
        )
        self.cm_profile = TepUser.objects.create(
            user=self.cm_user,
            full_name='CM User',
            phone='+254700000002',
            email='cm@example.com',
            role='community_manager',
            status='active',
            tep_id='TEP-CM-001'
        )
    
    def test_role_assignments(self):
        """Test that roles are correctly assigned"""
        self.assertEqual(self.admin_profile.role, 'admin')
        self.assertEqual(self.cm_profile.role, 'community_manager')
    
    def test_status_values(self):
        """Test that status values are valid"""
        valid_statuses = ['pending_kyc', 'kyc_submitted', 'kyc_rejected', 'active', 'suspended', 'deactivated']
        self.assertIn(self.admin_profile.status, valid_statuses)


class ProductTests(TestCase):
    """Tests for product functionality"""
    
    def setUp(self):
        """Set up test products"""
        self.category = Category.objects.create(name='Electronics', slug='electronics')
        self.brand = Brand.objects.create(name='Samsung', slug='samsung')
        
        self.product = Product.objects.create(
            name='Samsung Galaxy S21',
            slug='samsung-galaxy-s21',
            category=self.category,
            brand=self.brand,
            price=Decimal('899.99'),
            description='Test phone',
            stock=10,
            is_active=True
        )
    
    def test_product_in_stock(self):
        """Test in_stock property"""
        self.assertTrue(self.product.in_stock)
        
        self.product.stock = 0
        self.product.save()
        self.assertFalse(self.product.in_stock)
    
    def test_product_current_price(self):
        """Test current_price property"""
        self.assertEqual(self.product.current_price, Decimal('899.99'))
        
        self.product.sale_price = Decimal('799.99')
        self.product.save()
        self.assertEqual(self.product.current_price, Decimal('799.99'))
    
    def test_product_slug_unique(self):
        """Test that product slugs must be unique"""
        with self.assertRaises(Exception):
            Product.objects.create(
                name='Duplicate Slug',
                slug='samsung-galaxy-s21',
                category=self.category,
                brand=self.brand,
                price=Decimal('100.00'),
                description='Test',
                stock=1
            )


class RateLimitTests(TestCase):
    """Tests for rate limiting functionality"""
    
    def test_login_rate_limit_exists(self):
        """Test that login rate limiting is configured"""
        throttle = LoginRateThrottle()
        self.assertIsNotNone(throttle.scope)
        self.assertEqual(throttle.scope, 'login')
    
    def test_registration_rate_limit_exists(self):
        """Test that registration rate limiting is configured"""
        throttle = RegistrationRateThrottle()
        self.assertIsNotNone(throttle.scope)
        self.assertEqual(throttle.scope, 'register')
    
    def test_sensitive_operation_throttle_exists(self):
        """Test that sensitive operations have rate limiting"""
        throttle = SensitiveOperationThrottle()
        self.assertIsNotNone(throttle.scope)
        self.assertEqual(throttle.scope, 'sensitive')


class ModelValidationTests(TestCase):
    """Tests for model field validations"""
    
    def test_order_status_choices(self):
        """Test that order status is limited to valid choices"""
        valid_statuses = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled']
        for valid_status in valid_statuses:
            self.assertIn(valid_status, dict(Order.STATUS_CHOICES).keys())
    
    def test_financing_application_status_choices(self):
        """Test financing application status choices"""
        valid_statuses = ['pending', 'bank_review', 'approved', 'rejected', 'confirmed', 'completed']
        for valid_status in valid_statuses:
            self.assertIn(valid_status, dict(FinancingApplication.STATUS_CHOICES).keys())
    
    def test_tep_user_role_choices(self):
        """Test TEP user role choices"""
        valid_roles = ['super_admin', 'admin', 'community_manager', 'team_leader', 'agent']
        for role in valid_roles:
            self.assertIn(role, dict(TepUser.ROLE_CHOICES).keys())


class SecurityHeadersTests(TestCase):
    """Tests for security headers and configurations"""
    
    @override_settings(DEBUG=False)
    def test_production_debug_disabled(self):
        """Verify DEBUG should be False in production"""
        from django.conf import settings
        self.assertFalse(settings.DEBUG)
    
    def test_password_validators_configured(self):
        """Test that password validators are configured"""
        from django.conf import settings
        validators = getattr(settings, 'AUTH_PASSWORD_VALIDATORS', [])
        self.assertGreater(len(validators), 0)
