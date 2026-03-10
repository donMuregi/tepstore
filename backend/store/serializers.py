from rest_framework import serializers
from .models import (
    Category, Product, ProductImage, ProductVariant, Review, Brand,
    FinancingPlan, FinancingApplication,
    EnterpriseBundle, EnterpriseOrder,
    EducationBoard, ClassroomPackage, Fundraiser, DonationAmount, Donation,
    EducationTablet, TabletSoftware, SchoolTabletOrder, SchoolTabletOrderItem,
    Cart, CartItem, Order, OrderItem, HeroSlide, TradeInRequest, Employer, Bank, School, Policy,
    DLightDevice, DLightApplication, Agent, Lead, Agency, AgentWallet, AgentTransaction, AgentActivityLog, AdminFeeConfig
)


# ============ POLICY SERIALIZER ============

class PolicySerializer(serializers.ModelSerializer):
    policy_type_display = serializers.CharField(source='get_policy_type_display', read_only=True)
    
    class Meta:
        model = Policy
        fields = ['id', 'policy_type', 'policy_type_display', 'title', 'content', 'last_updated']


# ============ EMPLOYER SERIALIZER ============

class EmployerSerializer(serializers.ModelSerializer):
    class Meta:
        model = Employer
        fields = ['id', 'name', 'code', 'is_approved_for_checkoff']


# ============ BANK SERIALIZER ============

class BankSerializer(serializers.ModelSerializer):
    class Meta:
        model = Bank
        fields = ['id', 'name', 'code', 'logo', 'branch']


# ============ SCHOOL SERIALIZER ============

class SchoolSerializer(serializers.ModelSerializer):
    class Meta:
        model = School
        fields = ['id', 'name', 'location', 'county', 'school_type']


# ============ HERO SLIDE SERIALIZER ============

class HeroSlideSerializer(serializers.ModelSerializer):
    class Meta:
        model = HeroSlide
        fields = [
            'id', 'title', 'highlight', 'badge_text', 'description',
            'primary_button_text', 'primary_button_link',
            'secondary_button_text', 'secondary_button_link',
            'image', 'card_icon', 'card_label', 'card_price', 'card_subtext',
            'background_color', 'order', 'is_active'
        ]


# ============ BASE SERIALIZERS ============

class BrandSerializer(serializers.ModelSerializer):
    class Meta:
        model = Brand
        fields = ['id', 'name', 'slug', 'logo']


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ['id', 'name', 'slug', 'category_type', 'description', 'image']


class ProductImageSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProductImage
        fields = ['id', 'image', 'alt_text', 'is_primary']


class ProductVariantSerializer(serializers.ModelSerializer):
    final_price = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True)
    
    class Meta:
        model = ProductVariant
        fields = ['id', 'name', 'storage', 'color', 'ram', 'price_adjustment', 'stock', 'sku', 'final_price']


class ReviewSerializer(serializers.ModelSerializer):
    user = serializers.StringRelatedField(read_only=True)

    class Meta:
        model = Review
        fields = ['id', 'user', 'rating', 'comment', 'created_at']
        read_only_fields = ['user']


class ProductListSerializer(serializers.ModelSerializer):
    category = CategorySerializer(read_only=True)
    brand = BrandSerializer(read_only=True)
    current_price = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True)
    in_stock = serializers.BooleanField(read_only=True)

    class Meta:
        model = Product
        fields = [
            'id', 'name', 'slug', 'price', 'sale_price', 'current_price',
            'category', 'brand', 'product_type', 'image', 'in_stock', 
            'is_featured', 'is_unique_variant'
        ]


class ProductDetailSerializer(serializers.ModelSerializer):
    category = CategorySerializer(read_only=True)
    brand = BrandSerializer(read_only=True)
    images = ProductImageSerializer(many=True, read_only=True)
    variants = ProductVariantSerializer(many=True, read_only=True)
    reviews = ReviewSerializer(many=True, read_only=True)
    current_price = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True)
    in_stock = serializers.BooleanField(read_only=True)
    average_rating = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = [
            'id', 'name', 'slug', 'description', 'specifications', 'price', 'sale_price',
            'current_price', 'category', 'brand', 'product_type', 'image', 'images', 
            'variants', 'stock', 'in_stock', 'is_featured', 'is_unique_variant',
            'reviews', 'average_rating', 'created_at', 'updated_at'
        ]

    def get_average_rating(self, obj):
        reviews = obj.reviews.all()
        if reviews:
            return sum(r.rating for r in reviews) / len(reviews)
        return None


# ============ MSME FINANCING SERIALIZERS ============

class FinancingPlanSerializer(serializers.ModelSerializer):
    class Meta:
        model = FinancingPlan
        fields = ['id', 'months', 'interest_rate', 'is_active']


class FinancingApplicationSerializer(serializers.ModelSerializer):
    product = ProductListSerializer(read_only=True)
    variant = ProductVariantSerializer(read_only=True)
    financing_plan = FinancingPlanSerializer(read_only=True)
    education_product_details = serializers.SerializerMethodField()
    
    class Meta:
        model = FinancingApplication
        fields = [
            'id', 'application_id', 'application_type', 'product', 'variant',
            'financing_plan', 'full_name', 'id_number', 'kra_pin',
            'employer_name', 'staff_number', 'preferred_bank',
            'status', 'approved_amount', 'monthly_payment', 'created_at',
            'financing_category', 'education_product_type', 'education_product_id',
            'school_name', 'education_product_details'
        ]
        read_only_fields = ['application_id', 'status', 'approved_amount', 'monthly_payment']
    
    def get_education_product_details(self, obj):
        """Return education product details if this is an education application"""
        if obj.financing_category != 'education' or not obj.education_product_id:
            return None
        
        if obj.education_product_type == 'tablet':
            from store.models import EducationTablet
            tablet = EducationTablet.objects.filter(id=obj.education_product_id).first()
            if tablet:
                return {
                    'id': tablet.id,
                    'name': tablet.name,
                    'price': str(tablet.price),
                    'image': tablet.image.url if tablet.image else None,
                    'brand': tablet.brand,
                    'size': tablet.size,
                    'type': 'tablet'
                }
        elif obj.education_product_type == 'board':
            from store.models import EducationBoard
            board = EducationBoard.objects.filter(id=obj.education_product_id).first()
            if board:
                return {
                    'id': board.id,
                    'name': board.name,
                    'price': str(board.price),
                    'image': board.image.url if board.image else None,
                    'size': board.size,
                    'type': 'board'
                }
        return None


class FinancingApplicationCreateSerializer(serializers.ModelSerializer):
    # Accept both naming conventions
    product_id = serializers.IntegerField(write_only=True, required=False)
    product = serializers.IntegerField(write_only=True, required=False, source='product_id_alt')
    variant_id = serializers.IntegerField(write_only=True, required=False)
    financing_plan_id = serializers.IntegerField(write_only=True, required=False)
    financing_plan = serializers.IntegerField(write_only=True, required=False, source='financing_plan_id_alt')
    
    # Alternative field names from frontend - allow_blank=True to accept empty strings
    customer_first_name = serializers.CharField(write_only=True, required=False, allow_blank=True)
    customer_last_name = serializers.CharField(write_only=True, required=False, allow_blank=True)
    customer_email = serializers.EmailField(write_only=True, required=False, allow_blank=True)
    customer_phone = serializers.CharField(write_only=True, required=False, allow_blank=True)
    customer_national_id = serializers.CharField(write_only=True, required=False, allow_blank=True)
    financing_type = serializers.CharField(write_only=True, required=False, allow_blank=True)
    employer = serializers.IntegerField(write_only=True, required=False, allow_null=True)
    company_name = serializers.CharField(write_only=True, required=False, allow_blank=True)
    agent_code = serializers.CharField(write_only=True, required=False, allow_blank=True)
    notes = serializers.CharField(write_only=True, required=False, allow_blank=True)
    
    # Education product support
    education_product_type = serializers.CharField(write_only=True, required=False)
    education_product_id = serializers.IntegerField(write_only=True, required=False)
    bank_name = serializers.CharField(write_only=True, required=False, allow_blank=True)
    school_name = serializers.CharField(write_only=True, required=False, allow_blank=True)
    financing_category = serializers.CharField(write_only=True, required=False, allow_blank=True)
    
    class Meta:
        model = FinancingApplication
        fields = [
            'application_type', 'product_id', 'product', 'variant_id', 'financing_plan_id', 'financing_plan',
            'full_name', 'id_number', 'kra_pin',
            'employer_name', 'staff_number', 'preferred_bank',
            # New frontend fields
            'customer_first_name', 'customer_last_name', 'customer_email', 'customer_phone',
            'customer_national_id', 'financing_type', 'employer', 'company_name', 'agent_code', 'notes',
            'education_product_type', 'education_product_id', 'bank_name', 'school_name', 'financing_category'
        ]
        extra_kwargs = {
            'application_type': {'required': False},
            'full_name': {'required': False},
            'id_number': {'required': False},
        }
    
    def create(self, validated_data):
        request = self.context.get('request')
        user = request.user if request and request.user.is_authenticated else None
        
        # Handle product_id from different sources
        product_id = validated_data.pop('product_id', None) or validated_data.pop('product_id_alt', None)
        variant_id = validated_data.pop('variant_id', None)
        financing_plan_id = validated_data.pop('financing_plan_id', None) or validated_data.pop('financing_plan_id_alt', None)
        
        # Handle frontend naming conventions
        customer_first_name = validated_data.pop('customer_first_name', '')
        customer_last_name = validated_data.pop('customer_last_name', '')
        customer_email = validated_data.pop('customer_email', '')
        customer_phone = validated_data.pop('customer_phone', '')
        customer_national_id = validated_data.pop('customer_national_id', '')
        financing_type = validated_data.pop('financing_type', 'individual')
        employer_id = validated_data.pop('employer', None)
        company_name = validated_data.pop('company_name', '')
        agent_code = validated_data.pop('agent_code', '')
        notes = validated_data.pop('notes', '')
        education_product_type = validated_data.pop('education_product_type', None)
        education_product_id = validated_data.pop('education_product_id', None)
        bank_name = validated_data.pop('bank_name', '')
        school_name = validated_data.pop('school_name', '')
        financing_category = validated_data.pop('financing_category', None)  # Can be 'msme', 'education', or 'telco'
        
        # Fill customer details from authenticated user if not provided
        if user:
            validated_data['user'] = user
            if not customer_first_name:
                customer_first_name = user.first_name or user.username
            if not customer_last_name:
                customer_last_name = user.last_name or ''
            if not customer_email:
                customer_email = user.email or ''
            if not customer_phone and hasattr(user, 'profile') and user.profile:
                customer_phone = user.profile.phone or ''
            if not customer_national_id and hasattr(user, 'profile') and user.profile:
                # Try to get from profile if exists
                pass
        
        # Build full_name if not provided
        if not validated_data.get('full_name') and (customer_first_name or customer_last_name):
            validated_data['full_name'] = f"{customer_first_name} {customer_last_name}".strip()
        
        # Ensure we have at least a name
        if not validated_data.get('full_name'):
            if user:
                validated_data['full_name'] = user.username
            else:
                raise serializers.ValidationError({'full_name': 'Name is required'})
        
        # Set id_number from customer_national_id
        if not validated_data.get('id_number') and customer_national_id:
            validated_data['id_number'] = customer_national_id
        
        # Set application_type based on financing_type
        if not validated_data.get('application_type'):
            if financing_type == 'salary-checkoff':
                validated_data['application_type'] = 'salaried'
            elif financing_type == 'bank':
                validated_data['application_type'] = 'individual'
            else:
                validated_data['application_type'] = 'individual'
        
        # Get product - either from product_id or education product
        if product_id:
            validated_data['product'] = Product.objects.get(id=product_id)
            # Only set default financing_category if not explicitly provided
            if not financing_category:
                validated_data['financing_category'] = 'msme'
            else:
                validated_data['financing_category'] = financing_category
        elif education_product_id:
            # For education products, we need to find a matching regular product or handle differently
            # For now, try to get the first product as a placeholder
            try:
                validated_data['product'] = Product.objects.first()
            except Product.DoesNotExist:
                raise serializers.ValidationError("No product found")
            # Set education-specific fields
            validated_data['financing_category'] = 'education'
            validated_data['education_product_type'] = education_product_type
            validated_data['education_product_id'] = education_product_id
            if school_name:
                validated_data['school_name'] = school_name
        else:
            raise serializers.ValidationError({"product_id": "Product is required"})
        
        if variant_id:
            validated_data['variant'] = ProductVariant.objects.get(id=variant_id)
        
        if financing_plan_id:
            validated_data['financing_plan'] = FinancingPlan.objects.get(id=financing_plan_id)
        else:
            # Use default plan
            validated_data['financing_plan'] = FinancingPlan.objects.first()
        
        # Set employer if provided
        if employer_id:
            validated_data['employer'] = Employer.objects.get(id=employer_id)
        
        # Set preferred_bank from bank_name
        if bank_name:
            validated_data['preferred_bank'] = bank_name
        
        # Set organization_name from company_name
        if company_name:
            validated_data['organization_name'] = company_name
        
        # Look up agent by agent_code and set attributed_agent_tep_id
        from store.models import TepUser
        from django.db import models as db_models
        if agent_code:
            validated_data['agent_code'] = agent_code
            # Normalize the agent code - remove dashes and make uppercase
            normalized_code = agent_code.replace('-', '').upper()
            try:
                # Find agent by affiliate code, TEP ID, or normalized code
                tep_user = TepUser.objects.filter(
                    db_models.Q(affiliate_code=agent_code) |
                    db_models.Q(affiliate_code=normalized_code) |
                    db_models.Q(tep_id=agent_code.upper()),
                    role='agent', 
                    status='active'
                ).first()
                if tep_user:
                    validated_data['attributed_agent_tep_id'] = tep_user.tep_id
                    # Note: Conversions are counted when application is APPROVED, not created
                else:
                    # Agent code provided but not found - keep agent_code but no tep_id
                    validated_data['attributed_agent_tep_id'] = None
            except Exception:
                # Agent code provided but error looking up - keep agent_code but no tep_id
                validated_data['attributed_agent_tep_id'] = None
        else:
            # No agent referral
            validated_data['agent_code'] = None
            validated_data['attributed_agent_tep_id'] = None
        
        return super().create(validated_data)


# ============ ENTERPRISE SERIALIZERS ============

class EnterpriseBundleSerializer(serializers.ModelSerializer):
    product = ProductListSerializer(read_only=True)
    
    class Meta:
        model = EnterpriseBundle
        fields = [
            'id', 'product', 'name', 'data_gb', 'minutes', 'sms',
            'minimum_quantity', 'price_per_device', 'additional_perks', 'is_active'
        ]


class EnterpriseOrderSerializer(serializers.ModelSerializer):
    bundle = EnterpriseBundleSerializer(read_only=True)
    
    class Meta:
        model = EnterpriseOrder
        fields = [
            'id', 'order_id', 'bundle', 'quantity', 'company_name',
            'company_registration', 'contact_person', 'contact_email', 'contact_phone',
            'preferred_bank', 'approved_amount', 'total_amount',
            'delivery_address', 'delivery_town', 'lead_time_days',
            'status', 'created_at'
        ]
        read_only_fields = ['order_id', 'approved_amount', 'status']


class EnterpriseOrderCreateSerializer(serializers.ModelSerializer):
    bundle_id = serializers.IntegerField(write_only=True)
    
    class Meta:
        model = EnterpriseOrder
        fields = [
            'bundle_id', 'quantity', 'company_name', 'company_registration',
            'contact_person', 'contact_email', 'contact_phone',
            'preferred_bank', 'delivery_address', 'delivery_town'
        ]
    
    def create(self, validated_data):
        bundle_id = validated_data.pop('bundle_id')
        bundle = EnterpriseBundle.objects.get(id=bundle_id)
        validated_data['bundle'] = bundle
        validated_data['total_amount'] = bundle.price_per_device * validated_data['quantity']
        return super().create(validated_data)


# ============ EDUCATION SERIALIZERS ============

class EducationBoardSerializer(serializers.ModelSerializer):
    class Meta:
        model = EducationBoard
        fields = [
            'id', 'name', 'slug', 'description', 'image', 'price',
            'installation_included', 'specifications', 'is_active'
        ]


class ClassroomPackageSerializer(serializers.ModelSerializer):
    class Meta:
        model = ClassroomPackage
        fields = [
            'id', 'name', 'slug', 'description', 'boards_included',
            'price', 'installation_included', 'is_active'
        ]


class DonationAmountSerializer(serializers.ModelSerializer):
    class Meta:
        model = DonationAmount
        fields = ['id', 'amount_usd']


class DonationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Donation
        fields = [
            'id', 'donation_id', 'donor_name', 'donor_email', 'donor_phone',
            'amount', 'payment_method', 'is_anonymous', 'message',
            'status', 'created_at'
        ]
        read_only_fields = ['donation_id', 'status']


class FundraiserListSerializer(serializers.ModelSerializer):
    creator = serializers.StringRelatedField(read_only=True)
    progress_percentage = serializers.FloatField(read_only=True)
    donor_count = serializers.SerializerMethodField()
    
    class Meta:
        model = Fundraiser
        fields = [
            'id', 'fundraiser_id', 'fundraiser_type', 'school_name',
            'school_location', 'target_amount', 'current_amount',
            'progress_percentage', 'donor_count', 'share_link',
            'status', 'creator', 'created_at', 'end_date'
        ]
    
    def get_donor_count(self, obj):
        return obj.donations.filter(status='completed').count()


class FundraiserDetailSerializer(serializers.ModelSerializer):
    creator = serializers.StringRelatedField(read_only=True)
    board = EducationBoardSerializer(read_only=True)
    classroom_package = ClassroomPackageSerializer(read_only=True)
    progress_percentage = serializers.FloatField(read_only=True)
    donations = DonationSerializer(many=True, read_only=True)
    leaderboard = serializers.SerializerMethodField()
    
    class Meta:
        model = Fundraiser
        fields = [
            'id', 'fundraiser_id', 'fundraiser_type', 'school_name',
            'school_location', 'school_description', 'board', 'classroom_package',
            'target_amount', 'current_amount', 'progress_percentage',
            'share_link', 'status', 'creator', 'donations', 'leaderboard',
            'created_at', 'end_date'
        ]
    
    def get_leaderboard(self, obj):
        donations = obj.donations.filter(status='completed', is_anonymous=False).order_by('-amount')[:10]
        return [{'name': d.donor_name, 'amount': d.amount} for d in donations]


class FundraiserCreateSerializer(serializers.ModelSerializer):
    board_id = serializers.IntegerField(write_only=True, required=False)
    classroom_package_id = serializers.IntegerField(write_only=True, required=False)
    
    class Meta:
        model = Fundraiser
        fields = [
            'fundraiser_type', 'school_name', 'school_location',
            'school_description', 'board_id', 'classroom_package_id', 'end_date'
        ]
    
    def create(self, validated_data):
        import secrets
        
        board_id = validated_data.pop('board_id', None)
        classroom_package_id = validated_data.pop('classroom_package_id', None)
        
        if board_id:
            board = EducationBoard.objects.get(id=board_id)
            validated_data['board'] = board
            validated_data['target_amount'] = board.price
        
        if classroom_package_id:
            package = ClassroomPackage.objects.get(id=classroom_package_id)
            validated_data['classroom_package'] = package
            validated_data['target_amount'] = package.price
        
        validated_data['share_link'] = secrets.token_urlsafe(8)
        validated_data['creator'] = self.context['request'].user
        
        return super().create(validated_data)


class EducationTabletSerializer(serializers.ModelSerializer):
    class Meta:
        model = EducationTablet
        fields = [
            'id', 'name', 'slug', 'brand', 'size', 'description',
            'specifications', 'image', 'price', 'stock', 'is_active'
        ]


class DLightDeviceSerializer(serializers.ModelSerializer):
    calculated_monthly = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True)
    
    class Meta:
        model = DLightDevice
        fields = [
            'id', 'name', 'slug', 'model_number', 'description', 'specifications',
            'image', 'price', 'monthly_payment', 'payment_duration', 'stock',
            'is_active', 'is_featured', 'calculated_monthly', 'created_at'
        ]


class DLightApplicationSerializer(serializers.ModelSerializer):
    device = DLightDeviceSerializer(read_only=True)
    
    class Meta:
        model = DLightApplication
        fields = [
            'id', 'application_id', 'device', 'customer_first_name', 'customer_last_name',
            'customer_phone', 'customer_email', 'customer_national_id', 'agent_code',
            'status', 'notes', 'created_at'
        ]
        read_only_fields = ['application_id', 'status']


class DLightApplicationCreateSerializer(serializers.ModelSerializer):
    device_id = serializers.IntegerField(write_only=True)
    customer_first_name = serializers.CharField(required=False, allow_blank=True)
    customer_last_name = serializers.CharField(required=False, allow_blank=True)
    customer_phone = serializers.CharField(required=False, allow_blank=True)
    customer_email = serializers.EmailField(required=False, allow_blank=True)
    customer_national_id = serializers.CharField(required=False, allow_blank=True)
    agent_code = serializers.CharField(required=False, allow_blank=True, allow_null=True)
    financing_type = serializers.CharField(required=False, allow_blank=True)
    employer_id = serializers.IntegerField(required=False, allow_null=True)
    notes = serializers.CharField(required=False, allow_blank=True)
    
    class Meta:
        model = DLightApplication
        fields = [
            'device_id', 'customer_first_name', 'customer_last_name',
            'customer_phone', 'customer_email', 'customer_national_id',
            'agent_code', 'financing_type', 'employer_id', 'notes'
        ]
    
    def create(self, validated_data):
        from store.models import TepUser
        
        request = self.context.get('request')
        user = request.user if request and request.user.is_authenticated else None
        
        device_id = validated_data.pop('device_id')
        validated_data['device'] = DLightDevice.objects.get(id=device_id)
        
        # Remove extra fields not on model
        validated_data.pop('financing_type', None)
        validated_data.pop('employer_id', None)
        
        # Fill customer details from authenticated user if not provided
        if user:
            validated_data['user'] = user
            if not validated_data.get('customer_first_name'):
                validated_data['customer_first_name'] = user.first_name or user.username
            if not validated_data.get('customer_last_name'):
                validated_data['customer_last_name'] = user.last_name or ''
            if not validated_data.get('customer_email'):
                validated_data['customer_email'] = user.email or ''
            if not validated_data.get('customer_phone'):
                # Try to get phone from profile
                if hasattr(user, 'profile') and user.profile:
                    validated_data['customer_phone'] = user.profile.phone or ''
        
        # Ensure we have at least a first name
        if not validated_data.get('customer_first_name'):
            raise serializers.ValidationError({'customer_first_name': 'First name is required'})
        if not validated_data.get('customer_last_name'):
            validated_data['customer_last_name'] = ''  # Allow empty last name
        
        # Look up agent by agent_code and set attributed_agent_tep_id
        agent_code = validated_data.get('agent_code', '')
        if agent_code:
            try:
                tep_user = TepUser.objects.get(affiliate_code=agent_code, role='agent', status='active')
                validated_data['attributed_agent_tep_id'] = tep_user.tep_id
            except TepUser.DoesNotExist:
                # Agent code provided but not found - keep agent_code but no tep_id
                validated_data['attributed_agent_tep_id'] = None
        else:
            # No agent referral
            validated_data['agent_code'] = None
            validated_data['attributed_agent_tep_id'] = None
        
        return super().create(validated_data)


class TabletSoftwareSerializer(serializers.ModelSerializer):
    class Meta:
        model = TabletSoftware
        fields = ['id', 'name', 'slug', 'description', 'price', 'is_default']


class SchoolTabletOrderItemSerializer(serializers.ModelSerializer):
    tablet = EducationTabletSerializer(read_only=True)
    software = TabletSoftwareSerializer(many=True, read_only=True)
    total_price = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    
    class Meta:
        model = SchoolTabletOrderItem
        fields = ['id', 'tablet', 'software', 'quantity', 'unit_price', 'total_price']


class SchoolTabletOrderSerializer(serializers.ModelSerializer):
    items = SchoolTabletOrderItemSerializer(many=True, read_only=True)
    
    class Meta:
        model = SchoolTabletOrder
        fields = [
            'id', 'order_id', 'school_name', 'school_email', 'school_phone',
            'school_address', 'status', 'total_amount', 'items', 'created_at'
        ]
        read_only_fields = ['order_id', 'status', 'total_amount']


# ============ CART & CHECKOUT SERIALIZERS ============

class CartItemSerializer(serializers.ModelSerializer):
    product = ProductListSerializer(read_only=True)
    variant = ProductVariantSerializer(read_only=True)
    education_tablet = EducationTabletSerializer(read_only=True)
    unit_price = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True)
    total_price = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True)
    item_name = serializers.CharField(read_only=True)
    item_type = serializers.SerializerMethodField()
    
    class Meta:
        model = CartItem
        fields = ['id', 'product', 'variant', 'education_tablet', 'quantity', 'unit_price', 'total_price', 'item_name', 'item_type']
    
    def get_item_type(self, obj):
        if obj.education_tablet:
            return 'education_tablet'
        return 'product'


class CartSerializer(serializers.ModelSerializer):
    items = CartItemSerializer(many=True, read_only=True)
    total = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    item_count = serializers.IntegerField(read_only=True)
    
    class Meta:
        model = Cart
        fields = ['id', 'cart_id', 'items', 'total', 'item_count']


class CartItemCreateSerializer(serializers.Serializer):
    product_id = serializers.IntegerField(required=False)
    variant_id = serializers.IntegerField(required=False, allow_null=True)
    education_tablet_id = serializers.IntegerField(required=False)
    quantity = serializers.IntegerField(min_value=1, default=1)
    
    def validate(self, data):
        if not data.get('product_id') and not data.get('education_tablet_id'):
            raise serializers.ValidationError("Either product_id or education_tablet_id is required")
        if data.get('product_id') and data.get('education_tablet_id'):
            raise serializers.ValidationError("Cannot add both product and education tablet in the same request")
        return data


class OrderItemSerializer(serializers.ModelSerializer):
    product = ProductListSerializer(read_only=True)
    variant = ProductVariantSerializer(read_only=True)
    education_tablet = EducationTabletSerializer(read_only=True)
    total_price = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True)
    
    class Meta:
        model = OrderItem
        fields = ['id', 'product', 'variant', 'education_tablet', 'quantity', 'unit_price', 'total_price']


class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True, read_only=True)
    
    class Meta:
        model = Order
        fields = [
            'id', 'order_id', 'full_name', 'email', 'phone',
            'town', 'address', 'subtotal', 'shipping_cost', 'total',
            'status', 'payment_status', 'payment_method',
            'mpesa_receipt_number', 'tracking_number',
            'items', 'created_at'
        ]
        read_only_fields = ['order_id', 'subtotal', 'total', 'status', 'payment_status', 'tracking_number', 'mpesa_receipt_number']


class OrderCreateSerializer(serializers.ModelSerializer):
    agent_code = serializers.CharField(max_length=30, required=False, allow_blank=True)
    payment_method = serializers.ChoiceField(
        choices=['mpesa', 'cash'], default='cash', required=False
    )
    mpesa_phone = serializers.CharField(max_length=15, required=False, allow_blank=True)
    
    class Meta:
        model = Order
        fields = ['full_name', 'email', 'phone', 'town', 'address', 'agent_code', 'payment_method', 'mpesa_phone']


# ============ TRADE-IN SERIALIZER ============

class TradeInRequestSerializer(serializers.ModelSerializer):
    class Meta:
        model = TradeInRequest
        fields = [
            'id', 'name', 'email', 'phone', 
            'current_device', 'device_condition', 'message',
            'product', 'product_name', 'variant', 'variant_name',
            'status', 'estimated_value', 'created_at'
        ]
        read_only_fields = ['id', 'status', 'estimated_value', 'created_at']


class TradeInRequestCreateSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=200)
    email = serializers.EmailField()
    phone = serializers.CharField(max_length=50)
    currentDevice = serializers.CharField(max_length=200)
    deviceCondition = serializers.CharField(max_length=20)
    message = serializers.CharField(required=False, allow_blank=True)
    product_id = serializers.IntegerField(required=False, allow_null=True)
    product_name = serializers.CharField(max_length=200, required=False, allow_blank=True)
    variant_id = serializers.IntegerField(required=False, allow_null=True)
    variant_name = serializers.CharField(max_length=200, required=False, allow_blank=True)


# ============ AGENT SERIALIZERS ============

class AgentSerializer(serializers.ModelSerializer):
    """Full agent profile serializer
    
    OPTIMIZATION: Uses annotated fields when available (from views that annotate the queryset)
    to avoid N+1 queries. Falls back to method-based computation for single object retrieval.
    """
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    total_leads = serializers.SerializerMethodField()
    closed_deals = serializers.SerializerMethodField()
    total_commission = serializers.SerializerMethodField()
    community_manager_name = serializers.SerializerMethodField()
    agency_name = serializers.SerializerMethodField()
    agency = serializers.SerializerMethodField()  # Return full agency object
    
    class Meta:
        model = Agent
        fields = [
            'id', 'agent_id', 'full_name', 'phone', 'email', 'passport_photo',
            'county', 'town', 'zone',
            'community_manager', 'community_manager_name', 'agency',
            'status', 'status_display', 'commission_rate',
            'approval_date', 'created_at',
            'total_leads', 'closed_deals', 'total_commission'
        ]
        read_only_fields = ['agent_id', 'status', 'approval_date', 'created_at', 'community_manager', 'zone']
    
    def get_total_leads(self, obj):
        # Use annotated value if available, otherwise compute
        if hasattr(obj, '_total_leads'):
            return obj._total_leads
        return obj.leads.count()
    
    def get_closed_deals(self, obj):
        # Use annotated value if available, otherwise compute
        if hasattr(obj, '_closed_deals'):
            return obj._closed_deals
        return obj.leads.filter(status='closed_won').count()
    
    def get_total_commission(self, obj):
        # Use annotated value if available, otherwise compute
        if hasattr(obj, '_total_commission'):
            return obj._total_commission or 0
        from django.db.models import Sum
        result = obj.leads.filter(status='closed_won').aggregate(total=Sum('commission_earned'))
        return result['total'] or 0
    
    def get_community_manager_name(self, obj):
        if obj.community_manager:
            return f"{obj.community_manager.first_name} {obj.community_manager.last_name}".strip() or obj.community_manager.username
        return None
    
    def get_agency_name(self, obj):
        if obj.agency:
            return obj.agency.name
        return None
    
    def get_agency(self, obj):
        if obj.agency:
            return {
                'id': obj.agency.id,
                'name': obj.agency.name,
                'region': obj.agency.region
            }
        return None


class AgentRegistrationSerializer(serializers.ModelSerializer):
    """Serializer for agent registration/application"""
    password = serializers.CharField(write_only=True, min_length=6)
    
    class Meta:
        model = Agent
        fields = ['full_name', 'phone', 'email', 'passport_photo', 'id_number', 'county', 'town', 'password']
    
    def create(self, validated_data):
        from django.contrib.auth.models import User
        
        password = validated_data.pop('password')
        email = validated_data.get('email')
        phone = validated_data.get('phone')
        
        # Create user account with phone as username
        user = User.objects.create_user(
            username=phone,
            email=email,
            password=password,
            first_name=validated_data.get('full_name', '').split()[0] if validated_data.get('full_name') else '',
            last_name=' '.join(validated_data.get('full_name', '').split()[1:]) if validated_data.get('full_name') else ''
        )
        
        # Create agent profile
        agent = Agent.objects.create(user=user, **validated_data)
        return agent


class AgentPublicSerializer(serializers.ModelSerializer):
    """Limited agent info for public display"""
    class Meta:
        model = Agent
        fields = ['agent_id', 'full_name', 'status']


# ============ LEAD SERIALIZERS ============

class LeadSerializer(serializers.ModelSerializer):
    """Full lead serializer"""
    customer_type_display = serializers.CharField(source='get_customer_type_display', read_only=True)
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    financing_type_display = serializers.CharField(source='get_financing_type_display', read_only=True)
    financing_intent_status_display = serializers.CharField(source='get_financing_intent_status_display', read_only=True)
    agent_name = serializers.CharField(source='agent.full_name', read_only=True)
    device_name = serializers.SerializerMethodField()
    employer_details = serializers.SerializerMethodField()
    
    class Meta:
        model = Lead
        fields = [
            'id', 'lead_id', 'agent', 'agent_name',
            'customer_type', 'customer_type_display',
            'organisation_name', 'number_of_employees',
            'contact_name', 'contact_phone', 'contact_email', 'contact_position', 'contact_national_id',
            'employer', 'employer_name', 'employer_details',
            'device', 'device_name', 'device_quantity',
            'financing_type', 'financing_type_display',
            'financing_intent_status', 'financing_intent_status_display', 'financing_submitted_at',
            'status', 'status_display', 'notes',
            'deal_value', 'commission_earned', 'closed_date',
            'products_interested',
            'created_at', 'updated_at'
        ]
        read_only_fields = ['lead_id', 'agent', 'commission_earned', 'closed_date', 'created_at', 'updated_at']
    
    def get_device_name(self, obj):
        if obj.device:
            return obj.device.name
        return None
    
    def get_employer_details(self, obj):
        if obj.employer:
            return {
                'id': obj.employer.id,
                'name': obj.employer.name,
                'is_approved_for_checkoff': obj.employer.is_approved_for_checkoff
            }
        return None


class LeadCreateSerializer(serializers.ModelSerializer):
    """Serializer for creating new leads"""
    class Meta:
        model = Lead
        fields = [
            'customer_type',
            'organisation_name', 'number_of_employees',
            'contact_name', 'contact_phone', 'contact_email', 'contact_position', 'contact_national_id',
            'employer', 'employer_name',
            'device', 'device_quantity',
            'financing_type',
            'notes', 'products_interested'
        ]
    
    def validate(self, data):
        customer_type = data.get('customer_type')
        financing_type = data.get('financing_type')
        
        # Validation based on customer type
        if customer_type == 'employer':
            if not data.get('organisation_name'):
                raise serializers.ValidationError({'organisation_name': 'Organisation name is required for employers'})
            if not data.get('number_of_employees'):
                raise serializers.ValidationError({'number_of_employees': 'Number of employees is required for employers'})
        
        if customer_type == 'employee':
            if not data.get('employer') and not data.get('employer_name'):
                raise serializers.ValidationError({'employer': 'Employer is required for employees'})
        
        # Validate salary check-off requires approved employer
        if financing_type == 'salary_checkoff':
            employer = data.get('employer')
            if employer and not employer.is_approved_for_checkoff:
                raise serializers.ValidationError({'employer': 'This employer is not approved for salary check-off financing'})
        
        return data


class LeadUpdateSerializer(serializers.ModelSerializer):
    """Serializer for updating leads (status, deal value)"""
    class Meta:
        model = Lead
        fields = ['status', 'notes', 'deal_value', 'products_interested']


class LeadDashboardSerializer(serializers.Serializer):
    """Dashboard statistics for agent"""
    total_leads = serializers.IntegerField()
    new_leads = serializers.IntegerField()
    qualified_leads = serializers.IntegerField()
    closed_won = serializers.IntegerField()
    closed_lost = serializers.IntegerField()
    total_deal_value = serializers.DecimalField(max_digits=12, decimal_places=2)
    total_commission = serializers.DecimalField(max_digits=10, decimal_places=2)
    this_month_leads = serializers.IntegerField()
    this_month_commission = serializers.DecimalField(max_digits=10, decimal_places=2)


# ============ WALLET & TRANSACTION SERIALIZERS ============

class AgentTransactionSerializer(serializers.ModelSerializer):
    """Serializer for agent wallet transactions"""
    transaction_type_display = serializers.CharField(source='get_transaction_type_display', read_only=True)
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    lead_id = serializers.CharField(source='lead.lead_id', read_only=True)
    
    class Meta:
        model = AgentTransaction
        fields = [
            'id', 'transaction_id', 'transaction_type', 'transaction_type_display',
            'amount', 'description', 'status', 'status_display',
            'lead', 'lead_id', 'settlement_cycle',
            'created_at'
        ]
        read_only_fields = ['transaction_id', 'created_at']


class AgentWalletSerializer(serializers.ModelSerializer):
    """Serializer for agent wallet"""
    recent_transactions = serializers.SerializerMethodField()
    
    class Meta:
        model = AgentWallet
        fields = [
            'id', 'total_earnings', 'total_fees_deducted', 'total_withdrawn',
            'available_balance', 'pending_balance',
            'current_cycle_start', 'current_cycle_end', 'next_settlement_date',
            'admin_fee_applied_this_cycle', 'last_admin_fee_date',
            'recent_transactions'
        ]
        read_only_fields = [
            'total_earnings', 'total_fees_deducted', 'total_withdrawn',
            'available_balance', 'pending_balance'
        ]
    
    def get_recent_transactions(self, obj):
        transactions = obj.transactions.all()[:10]
        return AgentTransactionSerializer(transactions, many=True).data


class AgentWalletSummarySerializer(serializers.Serializer):
    """Summary for dashboard tiles"""
    total_earnings = serializers.DecimalField(max_digits=12, decimal_places=2)
    admin_fees_this_period = serializers.DecimalField(max_digits=10, decimal_places=2)
    net_available = serializers.DecimalField(max_digits=12, decimal_places=2)
    next_settlement_date = serializers.DateField(allow_null=True)


# ============ ACTIVITY LOG SERIALIZERS ============

class AgentActivityLogSerializer(serializers.ModelSerializer):
    """Serializer for agent activity logs"""
    action_display = serializers.CharField(source='get_action_display', read_only=True)
    lead_id = serializers.CharField(source='lead.lead_id', read_only=True)
    
    class Meta:
        model = AgentActivityLog
        fields = [
            'id', 'action', 'action_display', 'description',
            'lead', 'lead_id', 'ip_address', 'created_at'
        ]


# ============ ADMIN FEE CONFIG SERIALIZER ============

class AdminFeeConfigSerializer(serializers.ModelSerializer):
    """Serializer for admin fee configuration (for disclosure)"""
    class Meta:
        model = AdminFeeConfig
        fields = ['fee_amount', 'deduction_cadence', 'disclosure_text']


# ============ AGENCY SERIALIZER ============

class AgencySerializer(serializers.ModelSerializer):
    """Serializer for agencies"""
    agent_count = serializers.SerializerMethodField()
    
    class Meta:
        model = Agency
        fields = ['id', 'code', 'name', 'contact_person', 'contact_email', 'agent_count']
    
    def get_agent_count(self, obj):
        return obj.agents.filter(status='approved').count()


# =============================================================================
#                    TEP HIERARCHY SERIALIZERS
# =============================================================================

from .models import (
    TepUser, AgentInviteLink, KYCSubmission, TepActivityLog, 
    TepWallet, TepLead, AgentEscalation
)


class TepUserMinimalSerializer(serializers.ModelSerializer):
    """Minimal TEP user info for references"""
    role_display = serializers.CharField(source='get_role_display', read_only=True)
    
    class Meta:
        model = TepUser
        fields = ['tep_id', 'full_name', 'role', 'role_display', 'status']


class TepUserSerializer(serializers.ModelSerializer):
    """Full TEP user serializer"""
    role_display = serializers.CharField(source='get_role_display', read_only=True)
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    parent = TepUserMinimalSerializer(read_only=True)
    root = TepUserMinimalSerializer(read_only=True)
    agent_count = serializers.IntegerField(read_only=True)
    remaining_invites = serializers.IntegerField(read_only=True)
    can_invite_more_agents = serializers.BooleanField(read_only=True)
    
    class Meta:
        model = TepUser
        fields = [
            'id', 'tep_id', 'role', 'role_display', 'status', 'status_display',
            'full_name', 'email', 'phone',
            'passport_photo', 'national_id_number', 'national_id_front', 'national_id_back',
            'parent_tep_id', 'root_tep_id', 'parent', 'root',
            'is_agency', 'agency_name', 'agency_registration_number',
            'max_agents', 'agent_count', 'remaining_invites', 'can_invite_more_agents',
            'is_kiosk_mode', 'kiosk_enabled_at',
            'affiliate_code', 'affiliate_clicks', 'affiliate_conversions',
            'kyc_submitted_at', 'kyc_approved_at',
            'created_at', 'updated_at'
        ]
        read_only_fields = ['tep_id', 'parent_tep_id', 'root_tep_id', 'affiliate_code', 'created_at', 'updated_at']


class TepUserCreateSerializer(serializers.ModelSerializer):
    """Serializer for creating TEP users (Super Admin/Admin/CM)"""
    class Meta:
        model = TepUser
        fields = [
            'role', 'full_name', 'email', 'phone',
            'passport_photo', 'national_id_number', 'national_id_front', 'national_id_back',
            'is_agency', 'agency_name', 'agency_registration_number',
            'parent_tep_id'
        ]
    
    def validate_role(self, value):
        # Only allow creating CM and above through direct creation
        if value not in ['super_admin', 'admin', 'community_manager']:
            raise serializers.ValidationError(
                "Team Leaders and Agents must be onboarded through the proper workflow."
            )
        return value
    
    def create(self, validated_data):
        request = self.context.get('request')
        creator = request.user.tep_profile if request and hasattr(request.user, 'tep_profile') else None
        
        # Set parent_tep_id based on creator
        role = validated_data.get('role')
        if role == 'admin' and creator:
            validated_data['parent_tep_id'] = creator.tep_id
        elif role == 'community_manager' and creator:
            validated_data['parent_tep_id'] = creator.tep_id
            validated_data['root_tep_id'] = None  # CM is their own root
        
        # Create Django user
        from django.contrib.auth.models import User
        import secrets
        
        email = validated_data['email']
        phone = validated_data['phone']
        temp_password = secrets.token_urlsafe(12)
        
        username = f"tep_{phone}"
        django_user = User.objects.create_user(
            username=username,
            email=email,
            password=temp_password
        )
        
        validated_data['user'] = django_user
        validated_data['status'] = 'active'  # Direct creation = already approved
        
        tep_user = TepUser.objects.create(**validated_data)
        
        # Log the action
        if creator:
            TepActivityLog.log_action(
                actor=creator,
                action='user_created',
                description=f"Created {tep_user.get_role_display()} account for {tep_user.full_name}",
                affected=tep_user
            )
        
        return tep_user


class AgentInviteLinkSerializer(serializers.ModelSerializer):
    """Serializer for invite links"""
    team_leader = TepUserMinimalSerializer(read_only=True)
    used_by = TepUserMinimalSerializer(read_only=True)
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    is_valid = serializers.BooleanField(read_only=True)
    invite_url = serializers.CharField(read_only=True)
    
    class Meta:
        model = AgentInviteLink
        fields = [
            'id', 'invite_code', 'team_leader', 'team_leader_tep_id',
            'community_manager_tep_id', 'status', 'status_display',
            'is_valid', 'invite_url', 'used_by', 'used_at', 'expires_at', 'created_at'
        ]
        read_only_fields = ['invite_code', 'team_leader_tep_id', 'community_manager_tep_id']


class AgentInviteLinkCreateSerializer(serializers.Serializer):
    """Serializer for creating invite links"""
    expires_in_days = serializers.IntegerField(default=7, min_value=1, max_value=30)
    
    def validate(self, data):
        request = self.context.get('request')
        if not request or not hasattr(request.user, 'tep_profile'):
            raise serializers.ValidationError("User must have TEP profile")
        
        tep_user = request.user.tep_profile
        
        if tep_user.role != 'team_leader':
            raise serializers.ValidationError("Only Team Leaders can create invite links")
        
        if not tep_user.can_invite_more_agents:
            raise serializers.ValidationError(
                f"You have reached your maximum agent limit ({tep_user.max_agents})"
            )
        
        return data
    
    def create(self, validated_data):
        from django.utils import timezone
        from datetime import timedelta
        
        request = self.context.get('request')
        team_leader = request.user.tep_profile
        
        expires_at = timezone.now() + timedelta(days=validated_data['expires_in_days'])
        
        invite_link = AgentInviteLink.objects.create(
            team_leader=team_leader,
            expires_at=expires_at
        )
        
        # Log the action
        TepActivityLog.log_action(
            actor=team_leader,
            action='invite_created',
            description=f"Created invite link expiring {expires_at}",
            metadata={'invite_code': invite_link.invite_code}
        )
        
        return invite_link


class KYCSubmissionSerializer(serializers.ModelSerializer):
    """Full KYC submission serializer"""
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    submission_type_display = serializers.CharField(source='get_submission_type_display', read_only=True)
    reviewed_by = TepUserMinimalSerializer(read_only=True)
    created_tep_user = TepUserMinimalSerializer(read_only=True)
    
    class Meta:
        model = KYCSubmission
        fields = [
            'id', 'submission_id', 'submission_type', 'submission_type_display',
            'full_name', 'email', 'phone',
            'passport_photo', 'national_id_number', 'national_id_front', 'national_id_back',
            'parent_tep_id', 'approver_tep_id',
            'status', 'status_display', 'reviewed_by', 'reviewed_at',
            'rejection_reason', 'resubmission_notes',
            'created_tep_user', 'submitted_at', 'updated_at'
        ]
        read_only_fields = ['submission_id', 'status', 'reviewed_by', 'reviewed_at']


class AgentKYCSubmitSerializer(serializers.ModelSerializer):
    """Serializer for agent self-registration via invite link"""
    invite_code = serializers.CharField(write_only=True)
    
    class Meta:
        model = KYCSubmission
        fields = [
            'invite_code', 'full_name', 'email', 'phone',
            'passport_photo', 'national_id_number', 'national_id_front', 'national_id_back'
        ]
    
    def validate_invite_code(self, value):
        try:
            invite_link = AgentInviteLink.objects.get(invite_code=value)
        except AgentInviteLink.DoesNotExist:
            raise serializers.ValidationError("Invalid invite code")
        
        if not invite_link.is_valid:
            if invite_link.status == 'used':
                raise serializers.ValidationError("This invite link has already been used")
            elif invite_link.status == 'expired':
                raise serializers.ValidationError("This invite link has expired")
            elif invite_link.status == 'revoked':
                raise serializers.ValidationError("This invite link has been revoked")
            else:
                raise serializers.ValidationError("This invite link is no longer valid")
        
        return value
    
    def create(self, validated_data):
        invite_code = validated_data.pop('invite_code')
        invite_link = AgentInviteLink.objects.get(invite_code=invite_code)
        
        # Create KYC submission
        submission = KYCSubmission.objects.create(
            submission_type='agent',
            invite_link=invite_link,
            parent_tep_id=invite_link.team_leader_tep_id,
            approver_tep_id=invite_link.community_manager_tep_id,
            **validated_data
        )
        
        # Mark invite link as used now that KYC is submitted
        invite_link.mark_as_used(agent=None)  # Agent not created yet, will update when approved
        
        # Log the action
        TepActivityLog.log_action(
            actor={'tep_id': 'SYSTEM', 'role': 'system'},
            action='kyc_submitted',
            description=f"Agent KYC submitted: {submission.full_name}",
            metadata={
                'submission_id': submission.submission_id,
                'invite_code': invite_code,
                'team_leader_tep_id': invite_link.team_leader_tep_id
            }
        )
        
        return submission


class AdminKYCSubmitSerializer(serializers.ModelSerializer):
    """Serializer for Admin onboarding by Super Admin"""
    class Meta:
        model = KYCSubmission
        fields = [
            'full_name', 'email', 'phone',
            'passport_photo', 'national_id_number', 'national_id_front', 'national_id_back'
        ]
    
    def create(self, validated_data):
        request = self.context.get('request')
        super_admin = request.user.tep_profile
        
        if super_admin.role != 'super_admin':
            raise serializers.ValidationError("Only Super Admin can onboard Admins")
        
        # Create KYC submission
        submission = KYCSubmission.objects.create(
            submission_type='admin',
            parent_tep_id=super_admin.tep_id,
            approver_tep_id=super_admin.tep_id,  # Super Admin approves admin submissions
            **validated_data
        )
        
        # Log the action
        TepActivityLog.log_action(
            actor=super_admin,
            action='admin_onboarded',
            description=f"Admin KYC submitted: {submission.full_name}",
            metadata={'submission_id': submission.submission_id}
        )
        
        return submission


class CommunityManagerKYCSubmitSerializer(serializers.ModelSerializer):
    """Serializer for Community Manager onboarding by Admin"""
    class Meta:
        model = KYCSubmission
        fields = [
            'full_name', 'email', 'phone',
            'passport_photo', 'national_id_number', 'national_id_front', 'national_id_back'
        ]
    
    def create(self, validated_data):
        request = self.context.get('request')
        admin = request.user.tep_profile
        
        if admin.role != 'admin':
            raise serializers.ValidationError("Only Admin can onboard Community Managers")
        
        # Create KYC submission
        submission = KYCSubmission.objects.create(
            submission_type='community_manager',
            parent_tep_id=admin.tep_id,
            approver_tep_id=admin.tep_id,  # Admin approves their own CM submissions
            **validated_data
        )
        
        # Log the action
        TepActivityLog.log_action(
            actor=admin,
            action='cm_onboarded',
            description=f"Community Manager KYC submitted: {submission.full_name}",
            metadata={'submission_id': submission.submission_id}
        )
        
        return submission


class TeamLeaderKYCSubmitSerializer(serializers.ModelSerializer):
    """Serializer for Team Leader onboarding by Community Manager"""
    class Meta:
        model = KYCSubmission
        fields = [
            'full_name', 'email', 'phone',
            'passport_photo', 'national_id_number', 'national_id_front', 'national_id_back'
        ]
    
    def create(self, validated_data):
        request = self.context.get('request')
        cm = request.user.tep_profile
        
        if cm.role != 'community_manager':
            raise serializers.ValidationError("Only Community Managers can onboard Team Leaders")
        
        # Create KYC submission
        submission = KYCSubmission.objects.create(
            submission_type='team_leader',
            parent_tep_id=cm.tep_id,
            approver_tep_id=cm.tep_id,  # CM approves their own TL submissions
            **validated_data
        )
        
        # Log the action
        TepActivityLog.log_action(
            actor=cm,
            action='tl_onboarded',
            description=f"Team Leader KYC submitted: {submission.full_name}",
            metadata={'submission_id': submission.submission_id}
        )
        
        return submission


class KYCReviewSerializer(serializers.Serializer):
    """Serializer for KYC review (approve/reject)"""
    action = serializers.ChoiceField(choices=['approve', 'reject'])
    rejection_reason = serializers.CharField(required=False, allow_blank=True)
    
    def validate(self, data):
        if data['action'] == 'reject' and not data.get('rejection_reason'):
            raise serializers.ValidationError({
                'rejection_reason': 'Rejection reason is required when rejecting KYC'
            })
        return data


class TepActivityLogSerializer(serializers.ModelSerializer):
    """Serializer for activity logs"""
    action_display = serializers.CharField(source='get_action_display', read_only=True)
    user_name = serializers.SerializerMethodField()
    user_role = serializers.CharField(source='actor_role', read_only=True)
    
    class Meta:
        model = TepActivityLog
        fields = [
            'id', 'actor_tep_id', 'actor_role', 'affected_tep_id',
            'action', 'action_display', 'description', 'metadata',
            'ip_address', 'created_at', 'user_name', 'user_role'
        ]
    
    def get_user_name(self, obj):
        """Get the name of the actor"""
        try:
            tep_user = TepUser.objects.get(tep_id=obj.actor_tep_id)
            return tep_user.user.get_full_name() or tep_user.user.username
        except TepUser.DoesNotExist:
            return obj.actor_tep_id


class TepWalletSerializer(serializers.ModelSerializer):
    """Serializer for TEP wallets"""
    tep_user = TepUserMinimalSerializer(read_only=True)
    
    class Meta:
        model = TepWallet
        fields = [
            'id', 'tep_user', 'total_earnings', 'total_fees_deducted',
            'total_withdrawn', 'available_balance', 'pending_balance',
            'current_cycle_start', 'current_cycle_end', 'next_settlement_date',
            'created_at', 'updated_at'
        ]


class TepLeadSerializer(serializers.ModelSerializer):
    """Full TEP lead serializer"""
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    customer_type_display = serializers.CharField(source='get_customer_type_display', read_only=True)
    financing_type_display = serializers.CharField(source='get_financing_type_display', read_only=True)
    agent = TepUserMinimalSerializer(read_only=True)
    team_leader = TepUserMinimalSerializer(read_only=True)
    community_manager = TepUserMinimalSerializer(read_only=True)
    employer_data = EmployerSerializer(source='employer', read_only=True)
    device_data = serializers.SerializerMethodField()
    # Aliased fields for frontend compatibility
    customer_name = serializers.CharField(source='contact_name', read_only=True)
    customer_phone = serializers.CharField(source='contact_phone', read_only=True)
    customer_email = serializers.CharField(source='contact_email', read_only=True)
    product_interest = serializers.SerializerMethodField()
    estimated_value = serializers.DecimalField(source='deal_value', max_digits=12, decimal_places=2, read_only=True)
    priority = serializers.SerializerMethodField()
    
    class Meta:
        model = TepLead
        fields = [
            'id', 'lead_id', 'agent_tep_id', 'team_leader_tep_id', 'community_manager_tep_id',
            'agent', 'team_leader', 'community_manager',
            'customer_type', 'customer_type_display',
            'organisation_name', 'number_of_employees',
            'contact_name', 'contact_phone', 'contact_email', 'contact_position', 'contact_national_id',
            # Aliased fields for frontend
            'customer_name', 'customer_phone', 'customer_email', 'product_interest', 'estimated_value', 'priority',
            'employer', 'employer_name', 'employer_data',
            'device', 'device_data', 'device_quantity',
            'financing_type', 'financing_type_display',
            'status', 'status_display', 'notes',
            'deal_value', 'commission_earned', 'closed_date',
            'created_at', 'updated_at'
        ]
        read_only_fields = ['lead_id', 'agent_tep_id', 'team_leader_tep_id', 'community_manager_tep_id']
    
    def get_device_data(self, obj):
        if obj.device:
            return {
                'id': obj.device.id,
                'name': obj.device.name,
                'price': str(obj.device.price),
                'image': obj.device.images.filter(is_primary=True).first().image.url if obj.device.images.filter(is_primary=True).exists() else None
            }
        return None
    
    def get_product_interest(self, obj):
        """Return device name as product interest"""
        if obj.device:
            return obj.device.name
        return None
    
    def get_priority(self, obj):
        """Return priority based on deal value"""
        if obj.deal_value:
            if obj.deal_value >= 100000:
                return 'high'
            elif obj.deal_value >= 50000:
                return 'medium'
        return 'low'


class TepLeadCreateSerializer(serializers.ModelSerializer):
    """Serializer for creating TEP leads"""
    class Meta:
        model = TepLead
        fields = [
            'customer_type', 'organisation_name', 'number_of_employees',
            'contact_name', 'contact_phone', 'contact_email', 'contact_position', 'contact_national_id',
            'employer', 'employer_name',
            'device', 'device_quantity',
            'financing_type', 'notes'
        ]
    
    def create(self, validated_data):
        request = self.context.get('request')
        agent = request.user.tep_profile
        
        if agent.role != 'agent':
            raise serializers.ValidationError("Only agents can create leads")
        
        # Set attribution via TEP IDs
        validated_data['agent_tep_id'] = agent.tep_id
        validated_data['team_leader_tep_id'] = agent.parent_tep_id
        validated_data['community_manager_tep_id'] = agent.root_tep_id
        
        lead = TepLead.objects.create(**validated_data)
        
        # Log the action
        TepActivityLog.log_action(
            actor=agent,
            action='user_updated',
            description=f"Created lead: {lead.contact_name}",
            metadata={'lead_id': lead.lead_id}
        )
        
        return lead


class AgentEscalationSerializer(serializers.ModelSerializer):
    """Serializer for agent escalations"""
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    priority_display = serializers.CharField(source='get_priority_display', read_only=True)
    raised_by = serializers.SerializerMethodField()
    agent = serializers.SerializerMethodField()
    assigned_to = serializers.SerializerMethodField()
    
    class Meta:
        model = AgentEscalation
        fields = [
            'id', 'escalation_id', 'raised_by_tep_id', 'agent_tep_id', 'assigned_to_tep_id',
            'raised_by', 'agent', 'assigned_to',
            'subject', 'description', 'priority', 'priority_display',
            'status', 'status_display', 'resolution_notes', 'resolved_at',
            'created_at', 'updated_at'
        ]
        read_only_fields = ['escalation_id']
    
    def get_raised_by(self, obj):
        user = TepUser.objects.filter(tep_id=obj.raised_by_tep_id).first()
        return TepUserMinimalSerializer(user).data if user else None
    
    def get_agent(self, obj):
        user = TepUser.objects.filter(tep_id=obj.agent_tep_id).first()
        return TepUserMinimalSerializer(user).data if user else None
    
    def get_assigned_to(self, obj):
        user = TepUser.objects.filter(tep_id=obj.assigned_to_tep_id).first()
        return TepUserMinimalSerializer(user).data if user else None


class AgentEscalationCreateSerializer(serializers.ModelSerializer):
    """Serializer for creating escalations"""
    class Meta:
        model = AgentEscalation
        fields = ['agent_tep_id', 'subject', 'description', 'priority']
    
    def validate_agent_tep_id(self, value):
        agent = TepUser.objects.filter(tep_id=value, role='agent').first()
        if not agent:
            raise serializers.ValidationError("Invalid agent TEP ID")
        
        request = self.context.get('request')
        team_leader = request.user.tep_profile
        
        # Verify agent is under this team leader
        if agent.parent_tep_id != team_leader.tep_id:
            raise serializers.ValidationError("You can only escalate issues for your own agents")
        
        return value
    
    def create(self, validated_data):
        request = self.context.get('request')
        team_leader = request.user.tep_profile
        
        if team_leader.role != 'team_leader':
            raise serializers.ValidationError("Only Team Leaders can create escalations")
        
        # Set attribution
        validated_data['raised_by_tep_id'] = team_leader.tep_id
        validated_data['assigned_to_tep_id'] = team_leader.parent_tep_id  # CM
        
        escalation = AgentEscalation.objects.create(**validated_data)
        
        # Log the action
        TepActivityLog.log_action(
            actor=team_leader,
            action='agent_escalated',
            description=f"Escalated issue: {escalation.subject}",
            affected=TepUser.objects.filter(tep_id=validated_data['agent_tep_id']).first(),
            metadata={'escalation_id': escalation.escalation_id}
        )
        
        return escalation


# ============ TEP DASHBOARD SERIALIZERS ============

class TepDashboardSerializer(serializers.Serializer):
    """Dashboard data based on user role"""
    user = TepUserSerializer()
    stats = serializers.DictField()
    recent_activity = TepActivityLogSerializer(many=True)


class CommunityManagerDashboardSerializer(serializers.Serializer):
    """CM-specific dashboard data"""
    total_team_leaders = serializers.IntegerField()
    active_team_leaders = serializers.IntegerField()
    total_agents = serializers.IntegerField()
    active_agents = serializers.IntegerField()
    pending_kyc_count = serializers.IntegerField()
    total_leads = serializers.IntegerField()
    closed_leads = serializers.IntegerField()
    total_revenue = serializers.DecimalField(max_digits=12, decimal_places=2)
    open_escalations = serializers.IntegerField()


class TeamLeaderDashboardSerializer(serializers.Serializer):
    """TL-specific dashboard data"""
    total_agents = serializers.IntegerField()
    active_agents = serializers.IntegerField()
    remaining_invite_slots = serializers.IntegerField()
    active_invite_links = serializers.IntegerField()
    total_leads = serializers.IntegerField()
    closed_leads = serializers.IntegerField()
    team_revenue = serializers.DecimalField(max_digits=12, decimal_places=2)
    open_escalations = serializers.IntegerField()


class AgentDashboardSerializer(serializers.Serializer):
    """Agent-specific dashboard data"""
    total_leads = serializers.IntegerField()
    new_leads = serializers.IntegerField()
    closed_won = serializers.IntegerField()
    closed_lost = serializers.IntegerField()
    total_earnings = serializers.DecimalField(max_digits=12, decimal_places=2)
    available_balance = serializers.DecimalField(max_digits=12, decimal_places=2)
    pending_balance = serializers.DecimalField(max_digits=12, decimal_places=2)

