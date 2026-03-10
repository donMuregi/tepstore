from django.db import models
from django.contrib.auth.models import User
from decimal import Decimal
import uuid


class Policy(models.Model):
    """Store policies managed through admin"""
    POLICY_TYPES = [
        ('privacy', 'Privacy Policy'),
        ('terms', 'Terms of Service'),
        ('cookies', 'Cookie Policy'),
        ('returns', 'Return Policy'),
        ('shipping', 'Shipping Policy'),
        ('refund', 'Refund Policy'),
        ('warranty', 'Warranty Policy'),
    ]
    
    policy_type = models.CharField(
        max_length=20, 
        choices=POLICY_TYPES, 
        unique=True,
        help_text="Type of policy - each type can only have one entry"
    )
    title = models.CharField(max_length=200, help_text="Page title")
    content = models.TextField(help_text="Policy content (supports HTML)")
    last_updated = models.DateField(help_text="Date the policy was last updated")
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        ordering = ['policy_type']
        verbose_name = 'Policy'
        verbose_name_plural = 'Policies'
    
    def __str__(self):
        return self.get_policy_type_display()


class Employer(models.Model):
    """Employers for salaried employee financing"""
    name = models.CharField(max_length=200)
    code = models.CharField(max_length=50, unique=True, blank=True, null=True, help_text="Unique employer code")
    address = models.TextField(blank=True)
    contact_person = models.CharField(max_length=200, blank=True)
    contact_email = models.EmailField(blank=True)
    contact_phone = models.CharField(max_length=20, blank=True)
    is_active = models.BooleanField(default=True)
    is_approved_for_checkoff = models.BooleanField(
        default=False, 
        help_text="Whether this employer is approved for salary check-off financing"
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        ordering = ['name']
        verbose_name = 'Employer'
        verbose_name_plural = 'Employers'
    
    def __str__(self):
        return self.name


class Bank(models.Model):
    """Partner banks for financing applications"""
    name = models.CharField(max_length=200)
    code = models.CharField(max_length=50, unique=True, blank=True, null=True, help_text="Bank code (e.g., KCB, EQUITY)")
    logo = models.ImageField(upload_to='banks/', blank=True, null=True)
    branch = models.CharField(max_length=200, blank=True, help_text="Main branch")
    contact_email = models.EmailField(blank=True)
    contact_phone = models.CharField(max_length=20, blank=True)
    api_endpoint = models.URLField(blank=True, help_text="Bank API endpoint for credit checks")
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        ordering = ['name']
        verbose_name = 'Partner Bank'
        verbose_name_plural = 'Partner Banks'
    
    def __str__(self):
        return self.name


class HeroSlide(models.Model):
    """Hero slider slides for homepage"""
    ICON_CHOICES = [
        ('phone', 'Phone/Mobile'),
        ('building', 'Building/Enterprise'),
        ('computer', 'Computer/Education'),
        ('shopping', 'Shopping Bag'),
    ]
    
    COLOR_CHOICES = [
        ('green', 'Green'),
        ('blue', 'Blue'),
        ('orange', 'Orange'),
        ('pink', 'Pink'),
        ('purple', 'Purple'),
        ('teal', 'Teal'),
        ('red', 'Red'),
        ('indigo', 'Indigo'),
        ('amber', 'Amber'),
        ('cyan', 'Cyan'),
    ]
    
    title = models.CharField(max_length=100, help_text="First line of heading (e.g., 'Your Gateway to')")
    highlight = models.CharField(max_length=100, help_text="Highlighted text (e.g., 'Smart Technology')")
    badge_text = models.CharField(max_length=100, help_text="Badge text above title")
    description = models.TextField(help_text="Description paragraph")
    
    primary_button_text = models.CharField(max_length=50)
    primary_button_link = models.CharField(max_length=200)
    secondary_button_text = models.CharField(max_length=50)
    secondary_button_link = models.CharField(max_length=200)
    
    image = models.ImageField(upload_to='hero_slides/', help_text="Hero image (recommended: 800x600px)")
    
    card_icon = models.CharField(max_length=20, choices=ICON_CHOICES, default='phone')
    card_label = models.CharField(max_length=50, help_text="e.g., 'Starting from'")
    card_price = models.CharField(max_length=50, help_text="e.g., 'Ksh 2,999'")
    card_subtext = models.CharField(max_length=100, help_text="e.g., '/month with financing'")
    
    background_color = models.CharField(
        max_length=20, 
        choices=COLOR_CHOICES, 
        default='green',
        help_text="Background color theme for this slide"
    )
    
    order = models.PositiveIntegerField(default=0, help_text="Display order (lower = first)")
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        ordering = ['order', '-created_at']
        verbose_name = 'Hero Slide'
        verbose_name_plural = 'Hero Slides'
    
    def __str__(self):
        return f"{self.title} {self.highlight}"


class Category(models.Model):
    """Product categories for organizing products"""
    CATEGORY_TYPES = [
        ('msme', 'MSMEs Financing'),
        ('enterprise', 'Enterprise Solutions'),
        ('education', 'Educational Solutions'),
        ('shop', 'Shop Direct'),
    ]
    
    name = models.CharField(max_length=100)
    slug = models.SlugField(unique=True)
    category_type = models.CharField(max_length=20, choices=CATEGORY_TYPES, default='shop')
    description = models.TextField(blank=True)
    image = models.ImageField(upload_to='categories/', blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name_plural = 'Categories'
        ordering = ['name']

    def __str__(self):
        return self.name


class Brand(models.Model):
    """Phone/device brands"""
    name = models.CharField(max_length=100)
    slug = models.SlugField(unique=True)
    logo = models.ImageField(upload_to='brands/', blank=True, null=True)
    
    def __str__(self):
        return self.name


class Product(models.Model):
    """Base product model for all product types"""
    PRODUCT_TYPES = [
        ('msme', 'MSMEs Financing'),
        ('enterprise', 'Enterprise Solutions'),
        ('education_board', 'Education Board'),
        ('education_tablet', 'Education Tablet'),
        ('shop', 'Shop Direct'),
    ]
    
    name = models.CharField(max_length=200)
    slug = models.SlugField(unique=True)
    brand = models.ForeignKey(Brand, on_delete=models.SET_NULL, null=True, blank=True, related_name='products')
    description = models.TextField()
    specifications = models.TextField(blank=True, default='')
    price = models.DecimalField(max_digits=10, decimal_places=2)
    sale_price = models.DecimalField(max_digits=10, decimal_places=2, blank=True, null=True)
    category = models.ForeignKey(Category, on_delete=models.CASCADE, related_name='products')
    product_type = models.CharField(max_length=20, choices=PRODUCT_TYPES, default='shop')
    image = models.ImageField(upload_to='products/')
    stock = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)
    is_featured = models.BooleanField(default=False)
    is_unique_variant = models.BooleanField(default=False, help_text="For Shop Direct unique variants")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return self.name

    @property
    def in_stock(self):
        return self.stock > 0

    @property
    def current_price(self):
        return self.sale_price if self.sale_price else self.price


class ProductVariant(models.Model):
    """Product variants (storage, color, etc.)"""
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name='variants')
    name = models.CharField(max_length=100)  # e.g., "128GB - Black"
    storage = models.CharField(max_length=50, blank=True)  # e.g., "128GB"
    color = models.CharField(max_length=50, blank=True)
    ram = models.CharField(max_length=50, blank=True)
    price_adjustment = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    stock = models.PositiveIntegerField(default=0)
    sku = models.CharField(max_length=100, unique=True)
    
    def __str__(self):
        return f"{self.product.name} - {self.name}"
    
    @property
    def final_price(self):
        return self.product.current_price + self.price_adjustment


class ProductImage(models.Model):
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name='images')
    image = models.ImageField(upload_to='products/')
    alt_text = models.CharField(max_length=200, blank=True)
    is_primary = models.BooleanField(default=False)

    def __str__(self):
        return f"Image for {self.product.name}"


# ============ MSME FINANCING ============

class FinancingPlan(models.Model):
    """Financing plans available for MSME products"""
    months = models.PositiveIntegerField()  # 3, 6, 9, 12
    interest_rate = models.DecimalField(max_digits=5, decimal_places=2)  # Percentage
    is_active = models.BooleanField(default=True)
    
    class Meta:
        ordering = ['months']
    
    def __str__(self):
        return f"{self.months} months @ {self.interest_rate}%"
    
    def calculate_monthly_payment(self, price):
        """Calculate monthly payment for a given price"""
        total = price * (1 + self.interest_rate / 100)
        return total / self.months


class FinancingApplication(models.Model):
    """BNPL Financing applications"""
    APPLICATION_TYPES = [
        ('individual', 'Individual'),
        ('chama', 'Chama/Group'),
        ('corporate', 'Corporate'),
        ('salaried', 'Salaried Worker'),
    ]
    
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('bank_review', 'Bank Review'),
        ('approved', 'Approved'),
        ('rejected', 'Rejected'),
        ('confirmed', 'Confirmed'),
        ('completed', 'Completed'),
    ]
    
    application_id = models.UUIDField(default=uuid.uuid4, editable=False, unique=True)
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='financing_applications', null=True, blank=True)
    application_type = models.CharField(max_length=20, choices=APPLICATION_TYPES)
    product = models.ForeignKey(Product, on_delete=models.CASCADE)
    variant = models.ForeignKey(ProductVariant, on_delete=models.CASCADE, null=True, blank=True)
    financing_plan = models.ForeignKey(FinancingPlan, on_delete=models.CASCADE)
    
    # Individual fields
    id_number = models.CharField(max_length=50, blank=True)
    full_name = models.CharField(max_length=200)
    kra_pin = models.CharField(max_length=50, blank=True)
    
    # Employer selection (for Individual applicants)
    employer = models.ForeignKey(Employer, on_delete=models.SET_NULL, null=True, blank=True, related_name='financing_applications')
    employer_name = models.CharField(max_length=200, blank=True, help_text="Used if employer not in list")
    staff_number = models.CharField(max_length=100, blank=True)
    
    # Bank selection (for all types - Individual without employer, Chama, Corporate)
    bank = models.ForeignKey('Bank', on_delete=models.SET_NULL, null=True, blank=True, related_name='financing_applications')
    preferred_bank = models.CharField(max_length=100, blank=True, help_text="Legacy field")
    
    # Chama/Corporate fields
    organization_name = models.CharField(max_length=200, blank=True)
    registration_number = models.CharField(max_length=100, blank=True)
    certificate = models.FileField(upload_to='financing_certificates/', blank=True, null=True)
    
    # Application status
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending')
    choice_bank_reference = models.CharField(max_length=100, blank=True, null=True, help_text="Choice Bank KYC reference for status polling")
    bank_response = models.JSONField(default=dict, blank=True)
    approved_amount = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    monthly_payment = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    
    # Agent attribution (both nullable - only populated if referred by agent)
    agent_code = models.CharField(max_length=50, blank=True, null=True, help_text="TEP agent affiliate code (optional)")
    attributed_agent_tep_id = models.CharField(max_length=30, blank=True, null=True, help_text="TEP ID of attributed agent")
    
    # Education product fields (for education financing applications)
    FINANCING_CATEGORY_CHOICES = [
        ('msme', 'MSME Business'),
        ('education', 'Education'),
        ('telco', 'Telco Contract'),
    ]
    financing_category = models.CharField(max_length=20, choices=FINANCING_CATEGORY_CHOICES, default='msme')
    education_product_type = models.CharField(max_length=20, blank=True, null=True, help_text="tablet or board")
    education_product_id = models.IntegerField(blank=True, null=True, help_text="ID of education tablet or board")
    school_name = models.CharField(max_length=200, blank=True)
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['status']),
            models.Index(fields=['agent_code']),
            models.Index(fields=['attributed_agent_tep_id']),
            models.Index(fields=['financing_category']),
            models.Index(fields=['application_type']),
            models.Index(fields=['created_at']),
        ]
    
    def __str__(self):
        return f"Application {self.application_id} - {self.full_name}"
    
    @property
    def education_product(self):
        """Return the education product if this is an education application"""
        if self.financing_category != 'education' or not self.education_product_id:
            return None
        if self.education_product_type == 'tablet':
            return EducationTablet.objects.filter(id=self.education_product_id).first()
        elif self.education_product_type == 'board':
            return EducationBoard.objects.filter(id=self.education_product_id).first()
        return None


# ============ ENTERPRISE SOLUTIONS ============

class EnterpriseBundle(models.Model):
    """DAAS bundles for enterprise customers"""
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name='enterprise_bundles')
    name = models.CharField(max_length=200)
    data_gb = models.PositiveIntegerField(default=60)  # Minimum 60GB
    minutes = models.PositiveIntegerField(default=400)  # Minimum 400 minutes
    sms = models.PositiveIntegerField(default=0)
    minimum_quantity = models.PositiveIntegerField(default=5)
    price_per_device = models.DecimalField(max_digits=10, decimal_places=2)
    additional_perks = models.JSONField(default=list, blank=True)
    is_active = models.BooleanField(default=True)
    
    def __str__(self):
        return f"{self.name} - {self.product.name}"


class EnterpriseOrder(models.Model):
    """Enterprise/Corporate orders"""
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('credit_check', 'Credit Check'),
        ('approved', 'Approved'),
        ('rejected', 'Rejected'),
        ('confirmed', 'Confirmed'),
        ('processing', 'Processing'),
        ('shipped', 'Shipped'),
        ('delivered', 'Delivered'),
    ]
    
    order_id = models.UUIDField(default=uuid.uuid4, editable=False, unique=True)
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='enterprise_orders', null=True, blank=True)
    bundle = models.ForeignKey(EnterpriseBundle, on_delete=models.CASCADE)
    quantity = models.PositiveIntegerField()
    
    # Company details
    company_name = models.CharField(max_length=200)
    company_registration = models.CharField(max_length=100)
    contact_person = models.CharField(max_length=200)
    contact_email = models.EmailField()
    contact_phone = models.CharField(max_length=20)
    
    # Bank/Credit details
    preferred_bank = models.CharField(max_length=100, default='Equity')
    approved_amount = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    
    # Order totals
    total_amount = models.DecimalField(max_digits=12, decimal_places=2)
    
    # Delivery
    delivery_address = models.TextField()
    delivery_town = models.CharField(max_length=100)
    lead_time_days = models.PositiveIntegerField(default=7)
    
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending')
    bank_response = models.JSONField(default=dict, blank=True)
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    def __str__(self):
        return f"Enterprise Order {self.order_id} - {self.company_name}"
    
    def calculate_total(self):
        return self.bundle.price_per_device * self.quantity


# ============ EDUCATIONAL SOLUTIONS ============

class EducationBoard(models.Model):
    """Smart boards for education fundraising"""
    name = models.CharField(max_length=200)
    slug = models.SlugField(unique=True)
    description = models.TextField()
    image = models.ImageField(upload_to='education/boards/')
    price = models.DecimalField(max_digits=10, decimal_places=2)
    installation_included = models.BooleanField(default=False)
    specifications = models.TextField(blank=True, default='')
    is_active = models.BooleanField(default=True)
    
    def __str__(self):
        return self.name


class ClassroomPackage(models.Model):
    """Classroom packages (2 boards + installation)"""
    name = models.CharField(max_length=200)
    slug = models.SlugField(unique=True)
    description = models.TextField()
    boards_included = models.PositiveIntegerField(default=2)
    price = models.DecimalField(max_digits=10, decimal_places=2)
    installation_included = models.BooleanField(default=True)
    is_active = models.BooleanField(default=True)
    
    def __str__(self):
        return self.name


class School(models.Model):
    """Pre-approved schools for fundraising"""
    name = models.CharField(max_length=300)
    location = models.CharField(max_length=200, blank=True)
    county = models.CharField(max_length=100, blank=True)
    school_type = models.CharField(max_length=50, blank=True, help_text="e.g., Primary, Secondary, Mixed")
    is_approved = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        ordering = ['name']
        verbose_name = 'School'
        verbose_name_plural = 'Schools'
    
    def __str__(self):
        if self.location:
            return f"{self.name} - {self.location}"
        return self.name


class Fundraiser(models.Model):
    """Alumni fundraisers for education boards"""
    FUNDRAISER_TYPES = [
        ('single_board', 'Single Board Sponsorship'),
        ('classroom', 'Classroom Package'),
    ]
    
    STATUS_CHOICES = [
        ('active', 'Active'),
        ('completed', 'Completed'),
        ('cancelled', 'Cancelled'),
    ]
    
    fundraiser_id = models.UUIDField(default=uuid.uuid4, editable=False, unique=True)
    creator = models.ForeignKey(User, on_delete=models.CASCADE, related_name='fundraisers')
    fundraiser_type = models.CharField(max_length=20, choices=FUNDRAISER_TYPES)
    
    # School details - link to School model
    school = models.ForeignKey(School, on_delete=models.SET_NULL, null=True, blank=True, related_name='fundraisers')
    school_name = models.CharField(max_length=200)  # Keep for backward compatibility
    school_location = models.CharField(max_length=200)
    school_description = models.TextField(blank=True)
    
    # Target
    board = models.ForeignKey(EducationBoard, on_delete=models.SET_NULL, null=True, blank=True)
    classroom_package = models.ForeignKey(ClassroomPackage, on_delete=models.SET_NULL, null=True, blank=True)
    target_amount = models.DecimalField(max_digits=10, decimal_places=2)
    current_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    
    # Sharing
    share_link = models.CharField(max_length=100, unique=True)
    
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='active')
    created_at = models.DateTimeField(auto_now_add=True)
    end_date = models.DateField(null=True, blank=True)
    
    def __str__(self):
        return f"Fundraiser for {self.school_name} by {self.creator.username}"
    
    @property
    def progress_percentage(self):
        if self.target_amount > 0:
            return (self.current_amount / self.target_amount) * 100
        return 0


class DonationAmount(models.Model):
    """Preset donation amounts in USD"""
    amount_usd = models.DecimalField(max_digits=10, decimal_places=2)
    is_active = models.BooleanField(default=True)
    
    class Meta:
        ordering = ['amount_usd']
    
    def __str__(self):
        return f"${self.amount_usd}"


class Donation(models.Model):
    """Individual donations to fundraisers"""
    PAYMENT_METHODS = [
        ('mpesa', 'M-Pesa'),
        ('card', 'Card Payment'),
        ('bank', 'Bank Transfer'),
    ]
    
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('completed', 'Completed'),
        ('failed', 'Failed'),
    ]
    
    donation_id = models.UUIDField(default=uuid.uuid4, editable=False, unique=True)
    fundraiser = models.ForeignKey(Fundraiser, on_delete=models.CASCADE, related_name='donations')
    donor_name = models.CharField(max_length=200)
    donor_email = models.EmailField(blank=True)
    donor_phone = models.CharField(max_length=20, blank=True)
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    payment_method = models.CharField(max_length=20, choices=PAYMENT_METHODS)
    is_anonymous = models.BooleanField(default=False)
    message = models.TextField(blank=True)
    
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending')
    transaction_id = models.CharField(max_length=100, blank=True)
    
    created_at = models.DateTimeField(auto_now_add=True)
    
    def __str__(self):
        return f"Donation of ${self.amount} to {self.fundraiser.school_name}"


class EducationTablet(models.Model):
    """Tablets for schools"""
    BRANDS = [
        ('lenovo', 'Lenovo'),
        ('samsung', 'Samsung'),
        ('faiba', 'Faiba'),
    ]
    
    SIZES = [
        ('11', '11"'),
        ('12', '12"'),
    ]
    
    name = models.CharField(max_length=200)
    slug = models.SlugField(unique=True)
    brand = models.CharField(max_length=20, choices=BRANDS)
    size = models.CharField(max_length=5, choices=SIZES)
    description = models.TextField()
    specifications = models.TextField(blank=True, default='')
    image = models.ImageField(upload_to='education/tablets/')
    price = models.DecimalField(max_digits=10, decimal_places=2)
    stock = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)
    
    def __str__(self):
        return f"{self.name} ({self.size})"


class DLightDevice(models.Model):
    """d.light devices for consumer financing (entry-level smartphones)"""
    name = models.CharField(max_length=200)
    slug = models.SlugField(unique=True)
    model_number = models.CharField(max_length=100, blank=True)
    description = models.TextField()
    specifications = models.TextField(blank=True, default='', help_text="Device specifications in JSON or formatted text")
    image = models.ImageField(upload_to='dlight/')
    price = models.DecimalField(max_digits=10, decimal_places=2)
    monthly_payment = models.DecimalField(max_digits=10, decimal_places=2, blank=True, null=True, help_text="Monthly salary deduction amount")
    payment_duration = models.PositiveIntegerField(default=12, help_text="Payment duration in months")
    stock = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)
    is_featured = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        verbose_name = 'd.light Device'
        verbose_name_plural = 'd.light Devices'
        ordering = ['-created_at']
    
    def __str__(self):
        return self.name
    
    @property
    def calculated_monthly(self):
        """Calculate monthly payment if not set"""
        if self.monthly_payment:
            return self.monthly_payment
        return self.price / self.payment_duration


class DLightApplication(models.Model):
    """D.light financing applications"""
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('processing', 'Processing'),
        ('approved', 'Approved'),
        ('rejected', 'Rejected'),
        ('completed', 'Completed'),
    ]
    
    application_id = models.UUIDField(default=uuid.uuid4, editable=False, unique=True)
    device = models.ForeignKey(DLightDevice, on_delete=models.CASCADE, related_name='applications')
    user = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='dlight_applications')
    
    # Customer details
    customer_first_name = models.CharField(max_length=100)
    customer_last_name = models.CharField(max_length=100, blank=True)
    customer_phone = models.CharField(max_length=20, blank=True)
    customer_email = models.EmailField(blank=True)
    customer_national_id = models.CharField(max_length=20, blank=True)
    
    # Agent attribution (both nullable - only populated if referred by agent)
    agent_code = models.CharField(max_length=50, blank=True, null=True, help_text="TEP agent affiliate code (optional)")
    attributed_agent_tep_id = models.CharField(max_length=30, blank=True, null=True, help_text="TEP ID of attributed agent")
    
    # Application status
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending')
    notes = models.TextField(blank=True)
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['status']),
            models.Index(fields=['agent_code']),
            models.Index(fields=['attributed_agent_tep_id']),
            models.Index(fields=['created_at']),
        ]
    
    def __str__(self):
        return f"D.light Application {self.application_id} - {self.customer_first_name} {self.customer_last_name}"


class TabletSoftware(models.Model):
    """Software options for education tablets"""
    name = models.CharField(max_length=200)
    slug = models.SlugField(unique=True)
    description = models.TextField()
    price = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    is_default = models.BooleanField(default=False)
    
    def __str__(self):
        return self.name


class SchoolTabletOrder(models.Model):
    """School orders for tablets"""
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('confirmed', 'Confirmed'),
        ('processing', 'Processing'),
        ('shipped', 'Shipped'),
        ('delivered', 'Delivered'),
    ]
    
    order_id = models.UUIDField(default=uuid.uuid4, editable=False, unique=True)
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='school_tablet_orders')
    
    # School details
    school_name = models.CharField(max_length=200)
    school_email = models.EmailField()
    school_phone = models.CharField(max_length=20)
    school_address = models.TextField()
    
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending')
    total_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    def __str__(self):
        return f"Tablet Order {self.order_id} - {self.school_name}"


class SchoolTabletOrderItem(models.Model):
    """Items in a school tablet order"""
    order = models.ForeignKey(SchoolTabletOrder, on_delete=models.CASCADE, related_name='items')
    tablet = models.ForeignKey(EducationTablet, on_delete=models.CASCADE)
    software = models.ManyToManyField(TabletSoftware, blank=True)
    quantity = models.PositiveIntegerField(default=1)
    unit_price = models.DecimalField(max_digits=10, decimal_places=2)
    
    def __str__(self):
        return f"{self.quantity}x {self.tablet.name}"
    
    @property
    def total_price(self):
        software_total = sum(s.price for s in self.software.all())
        return (self.unit_price + software_total) * self.quantity


# ============ SHOP DIRECT & CART ============

class Cart(models.Model):
    """Shopping cart"""
    cart_id = models.UUIDField(default=uuid.uuid4, editable=False, unique=True)
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='carts', null=True, blank=True)
    session_key = models.CharField(max_length=100, blank=True)  # For guest users
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    def __str__(self):
        return f"Cart {self.cart_id}"
    
    @property
    def total(self):
        return sum(item.total_price for item in self.items.all())
    
    @property
    def item_count(self):
        return sum(item.quantity for item in self.items.all())


class CartItem(models.Model):
    """Items in a cart - supports both products and education tablets"""
    cart = models.ForeignKey(Cart, on_delete=models.CASCADE, related_name='items')
    product = models.ForeignKey(Product, on_delete=models.CASCADE, null=True, blank=True)
    variant = models.ForeignKey(ProductVariant, on_delete=models.CASCADE, null=True, blank=True)
    education_tablet = models.ForeignKey(EducationTablet, on_delete=models.CASCADE, null=True, blank=True)
    quantity = models.PositiveIntegerField(default=1)
    
    class Meta:
        # Remove unique_together constraint since we now have multiple item types
        pass
    
    def __str__(self):
        if self.education_tablet:
            return f"{self.quantity}x {self.education_tablet.name}"
        return f"{self.quantity}x {self.product.name}"
    
    @property
    def unit_price(self):
        if self.education_tablet:
            return self.education_tablet.price
        if self.variant:
            return self.variant.final_price
        return self.product.current_price
    
    @property
    def total_price(self):
        return self.unit_price * self.quantity
    
    @property
    def item_name(self):
        """Get the name of the item regardless of type"""
        if self.education_tablet:
            return self.education_tablet.name
        return self.product.name
    
    @property
    def item_image(self):
        """Get the image of the item regardless of type"""
        if self.education_tablet:
            return self.education_tablet.image
        return self.product.image


class Order(models.Model):
    """Shop Direct orders"""
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('confirmed', 'Confirmed'),
        ('processing', 'Processing'),
        ('shipped', 'Shipped'),
        ('delivered', 'Delivered'),
        ('cancelled', 'Cancelled'),
    ]
    
    PAYMENT_STATUS = [
        ('pending', 'Pending'),
        ('paid', 'Paid'),
        ('failed', 'Failed'),
        ('refunded', 'Refunded'),
    ]
    
    order_id = models.UUIDField(default=uuid.uuid4, editable=False, unique=True)
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='orders', null=True, blank=True)
    
    # Agent attribution (for assisted sales)
    agent_code = models.CharField(max_length=30, blank=True, help_text="TEP agent affiliate code")
    attributed_agent_tep_id = models.CharField(max_length=30, blank=True, help_text="TEP ID of attributed agent")
    
    # Customer details
    full_name = models.CharField(max_length=200)
    email = models.EmailField()
    phone = models.CharField(max_length=20)
    
    # Delivery details
    town = models.CharField(max_length=100)
    address = models.TextField()
    
    # Order totals
    subtotal = models.DecimalField(max_digits=12, decimal_places=2)
    shipping_cost = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    total = models.DecimalField(max_digits=12, decimal_places=2)
    
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending')
    payment_status = models.CharField(max_length=20, choices=PAYMENT_STATUS, default='pending')
    
    # Payment tracking
    PAYMENT_METHOD_CHOICES = [
        ('mpesa', 'M-Pesa'),
        ('cash', 'Cash on Delivery'),
    ]
    payment_method = models.CharField(max_length=20, choices=PAYMENT_METHOD_CHOICES, default='cash', blank=True)
    mpesa_checkout_request_id = models.CharField(max_length=100, blank=True, help_text="Safaricom STK Push CheckoutRequestID")
    mpesa_receipt_number = models.CharField(max_length=50, blank=True, help_text="M-Pesa transaction receipt number")
    mpesa_phone = models.CharField(max_length=15, blank=True, help_text="Phone number used for M-Pesa payment")
    
    # Tracking
    tracking_number = models.CharField(max_length=100, blank=True)
    dhl_tracking_id = models.CharField(max_length=100, blank=True)
    
    notes = models.TextField(blank=True)
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    def __str__(self):
        return f"Order {self.order_id}"


class OrderItem(models.Model):
    """Items in an order"""
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name='items')
    product = models.ForeignKey(Product, on_delete=models.CASCADE, null=True, blank=True)
    variant = models.ForeignKey(ProductVariant, on_delete=models.SET_NULL, null=True, blank=True)
    education_tablet = models.ForeignKey(EducationTablet, on_delete=models.CASCADE, null=True, blank=True)
    quantity = models.PositiveIntegerField(default=1)
    unit_price = models.DecimalField(max_digits=10, decimal_places=2)
    
    def __str__(self):
        if self.product:
            return f"{self.quantity}x {self.product.name}"
        elif self.education_tablet:
            return f"{self.quantity}x {self.education_tablet.name}"
        return f"{self.quantity}x Unknown Item"
    
    @property
    def total_price(self):
        return self.unit_price * self.quantity


class Review(models.Model):
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name='reviews')
    user = models.ForeignKey(User, on_delete=models.CASCADE)
    rating = models.PositiveIntegerField(choices=[(i, i) for i in range(1, 6)])
    comment = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('product', 'user')
        ordering = ['-created_at']

    def __str__(self):
        return f"Review by {self.user.username} for {self.product.name}"


class TradeInRequest(models.Model):
    """Trade-in requests from Shop Direct products"""
    CONDITION_CHOICES = [
        ('excellent', 'Excellent - Like New'),
        ('good', 'Good - Minor Scratches'),
        ('fair', 'Fair - Visible Wear'),
        ('poor', 'Poor - Functional but Damaged'),
    ]
    
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('reviewing', 'Under Review'),
        ('approved', 'Approved'),
        ('rejected', 'Rejected'),
        ('completed', 'Completed'),
    ]
    
    # Contact info
    name = models.CharField(max_length=200)
    email = models.EmailField()
    phone = models.CharField(max_length=50)
    
    # Device being traded in
    current_device = models.CharField(max_length=200)
    device_condition = models.CharField(max_length=20, choices=CONDITION_CHOICES, default='good')
    message = models.TextField(blank=True)
    
    # Product they want
    product = models.ForeignKey(Product, on_delete=models.SET_NULL, null=True, blank=True, related_name='trade_in_requests')
    product_name = models.CharField(max_length=200, blank=True)
    variant = models.ForeignKey(ProductVariant, on_delete=models.SET_NULL, null=True, blank=True)
    variant_name = models.CharField(max_length=200, blank=True)
    
    # Admin fields
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending')
    estimated_value = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    admin_notes = models.TextField(blank=True)
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        ordering = ['-created_at']
        verbose_name = 'Trade-In Request'
        verbose_name_plural = 'Trade-In Requests'
    
    def __str__(self):
        return f"Trade-in: {self.name} - {self.current_device}"


# ============ AGENT PORTAL MODELS ============

class Agency(models.Model):
    """Agencies that manage groups of agents"""
    name = models.CharField(max_length=200)
    code = models.CharField(max_length=20, unique=True, help_text="Unique agency code")
    contact_person = models.CharField(max_length=200, blank=True)
    contact_email = models.EmailField(blank=True)
    contact_phone = models.CharField(max_length=20, blank=True)
    address = models.TextField(blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        ordering = ['name']
        verbose_name = 'Agency'
        verbose_name_plural = 'Agencies'
    
    def __str__(self):
        return f"{self.code} - {self.name}"


class Agent(models.Model):
    """Approved agents who can onboard customers"""
    STATUS_CHOICES = [
        ('pending', 'Pending Approval'),
        ('approved', 'Approved'),
        ('suspended', 'Suspended'),
        ('rejected', 'Rejected'),
    ]
    
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='agent_profile')
    agent_id = models.CharField(max_length=20, unique=True, editable=False)
    
    # KYC Information
    full_name = models.CharField(max_length=200)
    phone = models.CharField(max_length=20)
    email = models.EmailField()
    passport_photo = models.ImageField(upload_to='agents/passport/')
    id_number = models.CharField(max_length=50, blank=True, help_text="National ID or Passport number")
    
    # Location
    county = models.CharField(max_length=100, blank=True)
    town = models.CharField(max_length=100, blank=True)
    
    # Assignment - Community Manager, Agency, Zone
    community_manager = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, blank=True,
        related_name='managed_agents',
        help_text="Community Manager overseeing this agent"
    )
    agency = models.ForeignKey(
        Agency, on_delete=models.SET_NULL, null=True, blank=True,
        related_name='agents',
        help_text="Agency this agent belongs to"
    )
    zone = models.CharField(max_length=100, blank=True, help_text="Geographic or organizational zone")
    
    # Status
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending')
    approval_date = models.DateTimeField(null=True, blank=True)
    approved_by = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, blank=True, 
        related_name='approved_agents'
    )
    rejection_reason = models.TextField(blank=True)
    
    # Commission settings
    commission_rate = models.DecimalField(
        max_digits=5, decimal_places=2, default=5.00,
        help_text="Commission percentage on closed deals"
    )
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        ordering = ['-created_at']
        verbose_name = 'Agent'
        verbose_name_plural = 'Agents'
    
    def save(self, *args, **kwargs):
        if not self.agent_id:
            # Generate agent ID: AGT-XXXXXX
            import random
            self.agent_id = f"AGT-{random.randint(100000, 999999)}"
        super().save(*args, **kwargs)
    
    def __str__(self):
        return f"{self.agent_id} - {self.full_name}"
    
    @property
    def is_approved(self):
        return self.status == 'approved'


class Lead(models.Model):
    """Leads/customers onboarded by agents"""
    CUSTOMER_TYPE_CHOICES = [
        ('employer', 'Employer/Organisation'),
        ('employee', 'Employee'),
        ('self_employed', 'Self Employed'),
    ]
    
    STATUS_CHOICES = [
        ('new', 'New Lead'),
        ('contacted', 'Contacted'),
        ('qualified', 'Qualified'),
        ('negotiation', 'In Negotiation'),
        ('closed_won', 'Closed - Won'),
        ('closed_lost', 'Closed - Lost'),
    ]
    
    FINANCING_TYPE_CHOICES = [
        ('salary_checkoff', 'Salary Check-off'),
        ('bank_msme', 'Bank Financing - MSME'),
        ('cash', 'Cash Purchase'),
    ]
    
    FINANCING_INTENT_STATUS_CHOICES = [
        ('pending', 'Pending Submission'),
        ('submitted', 'Submitted to Partner'),
        ('under_review', 'Under Review'),
        ('approved', 'Approved'),
        ('rejected', 'Rejected'),
    ]
    
    lead_id = models.CharField(max_length=20, unique=True, editable=False)
    agent = models.ForeignKey(Agent, on_delete=models.CASCADE, related_name='leads')
    
    # Customer Type
    customer_type = models.CharField(max_length=20, choices=CUSTOMER_TYPE_CHOICES)
    
    # Organisation details (for employer/employee)
    organisation_name = models.CharField(max_length=200, blank=True)
    number_of_employees = models.IntegerField(null=True, blank=True)
    
    # Contact Person details
    contact_name = models.CharField(max_length=200)
    contact_phone = models.CharField(max_length=20)
    contact_email = models.EmailField(blank=True)
    contact_position = models.CharField(max_length=100, blank=True, help_text="Job title/position")
    contact_national_id = models.CharField(max_length=50, blank=True, help_text="National ID number")
    
    # For employees - their employer
    employer = models.ForeignKey(
        Employer, on_delete=models.SET_NULL, null=True, blank=True,
        related_name='employee_leads',
        help_text="Selected employer for salary check-off"
    )
    employer_name = models.CharField(max_length=200, blank=True, help_text="Employer name if customer is an employee")
    
    # Device Selection
    device = models.ForeignKey(
        'Product', on_delete=models.SET_NULL, null=True, blank=True,
        related_name='leads',
        help_text="Selected device for this lead"
    )
    device_quantity = models.PositiveIntegerField(default=1)
    
    # Financing Intent
    financing_type = models.CharField(
        max_length=20, choices=FINANCING_TYPE_CHOICES, 
        blank=True, help_text="Type of financing requested"
    )
    financing_intent_status = models.CharField(
        max_length=20, choices=FINANCING_INTENT_STATUS_CHOICES,
        default='pending', help_text="Status of financing intent"
    )
    financing_submitted_at = models.DateTimeField(null=True, blank=True)
    
    # Lead status
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='new')
    notes = models.TextField(blank=True)
    
    # Deal details (when closed)
    deal_value = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    commission_earned = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    closed_date = models.DateTimeField(null=True, blank=True)
    
    # Products of interest
    products_interested = models.TextField(blank=True, help_text="Products the lead is interested in")
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        ordering = ['-created_at']
        verbose_name = 'Lead'
        verbose_name_plural = 'Leads'
    
    def save(self, *args, **kwargs):
        if not self.lead_id:
            # Generate lead ID: LEAD-XXXXXX
            import random
            self.lead_id = f"LEAD-{random.randint(100000, 999999)}"
        
        # Calculate commission when deal is closed
        if self.status == 'closed_won' and self.deal_value and not self.commission_earned:
            self.commission_earned = self.deal_value * (self.agent.commission_rate / 100)
            if not self.closed_date:
                from django.utils import timezone
                self.closed_date = timezone.now()
        
        super().save(*args, **kwargs)
    
    def __str__(self):
        return f"{self.lead_id} - {self.contact_name} ({self.get_customer_type_display()})"


class AgentWallet(models.Model):
    """Wallet for tracking agent earnings and balances"""
    agent = models.OneToOneField(Agent, on_delete=models.CASCADE, related_name='wallet')
    
    # Balance fields
    total_earnings = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    total_fees_deducted = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    total_withdrawn = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    available_balance = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    pending_balance = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    
    # Settlement tracking
    current_cycle_start = models.DateField(null=True, blank=True)
    current_cycle_end = models.DateField(null=True, blank=True)
    next_settlement_date = models.DateField(null=True, blank=True)
    
    # Admin fee tracking
    admin_fee_applied_this_cycle = models.BooleanField(default=False)
    last_admin_fee_date = models.DateTimeField(null=True, blank=True)
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        verbose_name = 'Agent Wallet'
        verbose_name_plural = 'Agent Wallets'
    
    def __str__(self):
        return f"Wallet - {self.agent.agent_id}"
    
    def recalculate_balance(self):
        """Recalculate available balance from transactions"""
        from django.db.models import Sum
        
        credits = self.transactions.filter(
            transaction_type__in=['commission', 'bonus', 'refund']
        ).aggregate(total=Sum('amount'))['total'] or Decimal('0')
        
        debits = self.transactions.filter(
            transaction_type__in=['admin_fee', 'withdrawal', 'penalty']
        ).aggregate(total=Sum('amount'))['total'] or Decimal('0')
        
        self.total_earnings = credits
        self.total_fees_deducted = self.transactions.filter(
            transaction_type='admin_fee'
        ).aggregate(total=Sum('amount'))['total'] or Decimal('0')
        self.total_withdrawn = self.transactions.filter(
            transaction_type='withdrawal'
        ).aggregate(total=Sum('amount'))['total'] or Decimal('0')
        self.available_balance = credits - debits
        self.save()


class AgentTransaction(models.Model):
    """Individual transactions in agent wallet"""
    TRANSACTION_TYPE_CHOICES = [
        ('commission', 'Commission'),
        ('bonus', 'Bonus'),
        ('admin_fee', 'Admin Fee'),
        ('withdrawal', 'Withdrawal'),
        ('refund', 'Refund'),
        ('penalty', 'Penalty'),
    ]
    
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('completed', 'Completed'),
        ('failed', 'Failed'),
        ('reversed', 'Reversed'),
    ]
    
    wallet = models.ForeignKey(AgentWallet, on_delete=models.CASCADE, related_name='transactions')
    transaction_id = models.CharField(max_length=30, unique=True, editable=False)
    
    transaction_type = models.CharField(max_length=20, choices=TRANSACTION_TYPE_CHOICES)
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    description = models.CharField(max_length=255)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='completed')
    
    # Reference to related objects
    lead = models.ForeignKey(Lead, on_delete=models.SET_NULL, null=True, blank=True, related_name='transactions')
    
    # Settlement cycle tracking
    settlement_cycle = models.CharField(max_length=20, blank=True, help_text="e.g., 2026-01 for January 2026")
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        ordering = ['-created_at']
        verbose_name = 'Agent Transaction'
        verbose_name_plural = 'Agent Transactions'
    
    def save(self, *args, **kwargs):
        if not self.transaction_id:
            import random
            self.transaction_id = f"TXN-{random.randint(1000000, 9999999)}"
        super().save(*args, **kwargs)
    
    def __str__(self):
        return f"{self.transaction_id} - {self.get_transaction_type_display()} - KES {self.amount}"


class AgentActivityLog(models.Model):
    """Audit log for agent actions"""
    ACTION_CHOICES = [
        ('login', 'Login'),
        ('logout', 'Logout'),
        ('lead_created', 'Lead Created'),
        ('lead_updated', 'Lead Updated'),
        ('lead_submitted', 'Lead Submitted for Financing'),
        ('device_selected', 'Device Selected for Lead'),
        ('profile_updated', 'Profile Updated'),
        ('withdrawal_requested', 'Withdrawal Requested'),
    ]
    
    agent = models.ForeignKey(Agent, on_delete=models.CASCADE, related_name='activity_logs')
    action = models.CharField(max_length=30, choices=ACTION_CHOICES)
    description = models.TextField(blank=True)
    
    # Related object references
    lead = models.ForeignKey(Lead, on_delete=models.SET_NULL, null=True, blank=True)
    
    # Request metadata
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    user_agent = models.CharField(max_length=500, blank=True)
    
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        ordering = ['-created_at']
        verbose_name = 'Agent Activity Log'
        verbose_name_plural = 'Agent Activity Logs'
    
    def __str__(self):
        return f"{self.agent.agent_id} - {self.get_action_display()} - {self.created_at}"


class AdminFeeConfig(models.Model):
    """Configuration for admin fee deduction"""
    fee_amount = models.DecimalField(
        max_digits=10, decimal_places=2, default=1000,
        help_text="Admin fee amount in KES"
    )
    deduction_cadence = models.CharField(
        max_length=20,
        choices=[
            ('monthly', 'Monthly (1st of month)'),
            ('first_earnings', 'First Earnings of Cycle'),
        ],
        default='monthly'
    )
    is_active = models.BooleanField(default=True)
    
    # Disclosure text for onboarding
    disclosure_text = models.TextField(
        default="A market access fee of KES 1,000 is deducted from your earnings each month.",
        help_text="Text shown to agents during onboarding"
    )
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        verbose_name = 'Admin Fee Configuration'
        verbose_name_plural = 'Admin Fee Configuration'
    
    def __str__(self):
        return f"Admin Fee: KES {self.fee_amount} ({self.get_deduction_cadence_display()})"
    
    @classmethod
    def get_active_config(cls):
        return cls.objects.filter(is_active=True).first()

# =============================================================================
#                    TEP AGENT HIERARCHY SYSTEM
# =============================================================================

class TepUser(models.Model):
    """
    Base model for all TEP hierarchy users.
    Implements TEP ID system with parent-child attribution.
    """
    ROLE_CHOICES = [
        ('super_admin', 'Super Admin'),
        ('admin', 'Admin'),
        ('community_manager', 'Community Manager'),
        ('team_leader', 'Team Leader'),
        ('agent', 'Agent'),
    ]
    
    STATUS_CHOICES = [
        ('pending_kyc', 'Pending KYC'),
        ('kyc_submitted', 'KYC Submitted'),
        ('kyc_rejected', 'KYC Rejected'),
        ('active', 'Active'),
        ('suspended', 'Suspended'),
        ('deactivated', 'Deactivated'),
    ]
    
    # Core identification
    user = models.OneToOneField(
        User, on_delete=models.CASCADE, 
        related_name='tep_profile',
        null=True, blank=True,
        help_text="Django user account for login"
    )
    tep_id = models.CharField(
        max_length=30, unique=True, editable=False,
        help_text="Unique TEP identifier (auto-generated)"
    )
    role = models.CharField(max_length=20, choices=ROLE_CHOICES)
    
    # Hierarchical attribution (via TEP IDs)
    parent_tep_id = models.CharField(
        max_length=30, blank=True, null=True,
        help_text="TEP ID of immediate parent (Team Leader for Agent, CM for TL)"
    )
    root_tep_id = models.CharField(
        max_length=30, blank=True, null=True,
        help_text="TEP ID of root Community Manager"
    )
    
    # KYC Information
    full_name = models.CharField(max_length=200)
    email = models.EmailField()
    phone = models.CharField(max_length=20)
    passport_photo = models.ImageField(upload_to='tep_users/passport/', blank=True, null=True)
    national_id_number = models.CharField(max_length=50, blank=True)
    national_id_front = models.ImageField(upload_to='tep_users/id_front/', blank=True, null=True)
    national_id_back = models.ImageField(upload_to='tep_users/id_back/', blank=True, null=True)
    
    # Status
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending_kyc')
    kyc_submitted_at = models.DateTimeField(null=True, blank=True)
    kyc_approved_at = models.DateTimeField(null=True, blank=True)
    kyc_approved_by = models.ForeignKey(
        'self', on_delete=models.SET_NULL, null=True, blank=True,
        related_name='kyc_approvals'
    )
    kyc_rejection_reason = models.TextField(blank=True)
    
    # For Community Manager - can be agency
    is_agency = models.BooleanField(default=False, help_text="True if CM is an agency")
    agency_name = models.CharField(max_length=200, blank=True)
    agency_registration_number = models.CharField(max_length=100, blank=True)
    
    # For Team Leader - agent invitation cap
    max_agents = models.PositiveIntegerField(default=20, help_text="Max agents this TL can invite")
    
    # Kiosk Mode (for agents - toggled by CM/TL)
    is_kiosk_mode = models.BooleanField(default=False, help_text="Agent is in kiosk mode")
    kiosk_enabled_at = models.DateTimeField(null=True, blank=True)
    kiosk_enabled_by = models.ForeignKey(
        'self', on_delete=models.SET_NULL, null=True, blank=True,
        related_name='kiosk_activations'
    )
    
    # Affiliate/Attribution (for agents)
    affiliate_code = models.CharField(
        max_length=50, unique=True, blank=True, null=True,
        help_text="Unique affiliate code for tracking sales"
    )
    affiliate_clicks = models.PositiveIntegerField(default=0)
    affiliate_conversions = models.PositiveIntegerField(default=0)
    
    # Timestamps
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        ordering = ['-created_at']
        verbose_name = 'TEP User'
        verbose_name_plural = 'TEP Users'
        indexes = [
            models.Index(fields=['tep_id']),
            models.Index(fields=['parent_tep_id']),
            models.Index(fields=['root_tep_id']),
            models.Index(fields=['role', 'status']),
        ]
    
    def save(self, *args, **kwargs):
        if not self.tep_id:
            self.tep_id = self._generate_tep_id()
        # Auto-generate affiliate code for agents
        if self.role == 'agent' and not self.affiliate_code:
            self.affiliate_code = self.tep_id.replace('-', '').upper()
        super().save(*args, **kwargs)
    
    def _generate_tep_id(self):
        """Generate unique TEP ID based on role"""
        import random
        import string
        prefix_map = {
            'super_admin': 'TEP-SA',
            'admin': 'TEP-AD',
            'community_manager': 'TEP-CM',
            'team_leader': 'TEP-TL',
            'agent': 'TEP-AG',
        }
        prefix = prefix_map.get(self.role, 'TEP-XX')
        random_part = ''.join(random.choices(string.digits, k=6))
        return f"{prefix}-{random_part}"
    
    def __str__(self):
        return f"{self.tep_id} - {self.full_name} ({self.get_role_display()})"
    
    @property
    def parent(self):
        """Get parent TepUser object"""
        if not self.parent_tep_id:
            return None
        return TepUser.objects.filter(tep_id=self.parent_tep_id).first()
    
    @property
    def root(self):
        """Get root Community Manager TepUser object"""
        if not self.root_tep_id:
            return None
        return TepUser.objects.filter(tep_id=self.root_tep_id).first()
    
    @property
    def children(self):
        """Get all direct children"""
        return TepUser.objects.filter(parent_tep_id=self.tep_id)
    
    @property
    def agent_count(self):
        """For Team Leaders - count of agents"""
        if self.role != 'team_leader':
            return 0
        return TepUser.objects.filter(
            parent_tep_id=self.tep_id,
            role='agent'
        ).count()
    
    @property
    def can_invite_more_agents(self):
        """For Team Leaders - check if can invite more"""
        if self.role != 'team_leader':
            return False
        return self.agent_count < self.max_agents
    
    @property
    def remaining_invites(self):
        """For Team Leaders - remaining invite slots (20 minus used invites)"""
        if self.role != 'team_leader':
            return 0
        # Count used invite links (not active ones - those haven't consumed a slot yet)
        used_invites = AgentInviteLink.objects.filter(
            team_leader=self,
            status='used'
        ).count()
        return max(0, self.max_agents - used_invites)
    
    def get_all_descendants(self):
        """Get all users in downline (recursive)"""
        descendants = []
        children = list(self.children)
        for child in children:
            descendants.append(child)
            descendants.extend(child.get_all_descendants())
        return descendants
    
    def get_team_leaders(self):
        """For Community Managers - get all team leaders"""
        if self.role != 'community_manager':
            return TepUser.objects.none()
        return TepUser.objects.filter(
            parent_tep_id=self.tep_id,
            role='team_leader'
        )
    
    def get_all_agents(self):
        """For Community Managers - get all agents under them"""
        if self.role != 'community_manager':
            return TepUser.objects.none()
        return TepUser.objects.filter(
            root_tep_id=self.tep_id,
            role='agent'
        )


class KioskSession(models.Model):
    """Track kiosk mode sessions for agents"""
    agent = models.ForeignKey(
        TepUser, on_delete=models.CASCADE,
        related_name='kiosk_sessions',
        limit_choices_to={'role': 'agent'}
    )
    started_at = models.DateTimeField(auto_now_add=True)
    ended_at = models.DateTimeField(null=True, blank=True)
    leads_captured = models.PositiveIntegerField(default=0)
    applications_submitted = models.PositiveIntegerField(default=0)
    
    class Meta:
        ordering = ['-started_at']
    
    def __str__(self):
        return f"Kiosk: {self.agent.tep_id} - {self.started_at.date()}"


class AgentAttribution(models.Model):
    """Track sales/applications attributed to agents"""
    ATTRIBUTION_TYPES = [
        ('affiliate_link', 'Affiliate Link'),
        ('sales_code', 'Sales Code'),
        ('kiosk', 'Kiosk Mode'),
        ('direct', 'Direct'),
    ]
    
    agent = models.ForeignKey(
        TepUser, on_delete=models.CASCADE,
        related_name='attributions'
    )
    attribution_type = models.CharField(max_length=20, choices=ATTRIBUTION_TYPES)
    
    # Reference to order or financing application
    order = models.ForeignKey(
        'Order', on_delete=models.SET_NULL, null=True, blank=True,
        related_name='agent_attribution'
    )
    financing_application = models.ForeignKey(
        'FinancingApplication', on_delete=models.SET_NULL, null=True, blank=True,
        related_name='agent_attribution'
    )
    
    # Commission tracking
    order_value = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    commission_rate = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    commission_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    commission_approved = models.BooleanField(default=False)
    commission_paid = models.BooleanField(default=False)
    
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        ordering = ['-created_at']
    
    def __str__(self):
        return f"{self.agent.tep_id} - {self.attribution_type} - KES {self.order_value}"


class AgentInviteLink(models.Model):
    """
    Single-use invite links for Team Leaders to onboard Agents.
    Each link is cryptographically unique and TEP ID-tagged.
    """
    STATUS_CHOICES = [
        ('active', 'Active'),
        ('used', 'Used'),
        ('expired', 'Expired'),
        ('revoked', 'Revoked'),
    ]
    
    # Link identification
    invite_code = models.CharField(
        max_length=64, unique=True, editable=False,
        help_text="Cryptographically unique invite code"
    )
    
    # Attribution - Team Leader who created the link
    team_leader = models.ForeignKey(
        TepUser, on_delete=models.CASCADE,
        related_name='invite_links',
        limit_choices_to={'role': 'team_leader'}
    )
    team_leader_tep_id = models.CharField(
        max_length=30, editable=False,
        help_text="TEP ID of Team Leader (denormalized for efficiency)"
    )
    
    # Resolved Community Manager (for KYC routing)
    community_manager_tep_id = models.CharField(
        max_length=30, editable=False,
        help_text="TEP ID of Community Manager (resolved from hierarchy)"
    )
    
    # Status
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='active')
    
    # Usage tracking
    used_by = models.OneToOneField(
        TepUser, on_delete=models.SET_NULL, null=True, blank=True,
        related_name='used_invite_link',
        help_text="Agent who used this link"
    )
    used_at = models.DateTimeField(null=True, blank=True)
    
    # Expiry
    expires_at = models.DateTimeField(
        help_text="Link expiry datetime"
    )
    
    # Metadata
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        ordering = ['-created_at']
        verbose_name = 'Agent Invite Link'
        verbose_name_plural = 'Agent Invite Links'
        indexes = [
            models.Index(fields=['invite_code']),
            models.Index(fields=['team_leader_tep_id']),
            models.Index(fields=['status']),
        ]
    
    def save(self, *args, **kwargs):
        if not self.invite_code:
            self.invite_code = self._generate_invite_code()
        if not self.team_leader_tep_id:
            self.team_leader_tep_id = self.team_leader.tep_id
        if not self.community_manager_tep_id:
            # Resolve CM from Team Leader's parent
            self.community_manager_tep_id = self.team_leader.parent_tep_id
        super().save(*args, **kwargs)
    
    def _generate_invite_code(self):
        """Generate cryptographically unique invite code"""
        import secrets
        import hashlib
        # Combine random bytes with team leader TEP ID for uniqueness
        random_part = secrets.token_hex(24)
        unique_string = f"{self.team_leader.tep_id}-{random_part}"
        return hashlib.sha256(unique_string.encode()).hexdigest()[:48]
    
    def __str__(self):
        return f"Invite by {self.team_leader_tep_id} - {self.status}"
    
    @property
    def is_valid(self):
        """Check if link is still usable"""
        from django.utils import timezone
        return (
            self.status == 'active' and 
            self.expires_at > timezone.now()
        )
    
    @property
    def invite_url(self):
        """Get full invite URL"""
        return f"/agents/join/{self.invite_code}"
    
    def mark_as_used(self, agent):
        """Mark link as used by an agent"""
        from django.utils import timezone
        self.status = 'used'
        self.used_by = agent
        self.used_at = timezone.now()
        self.save()


class KYCSubmission(models.Model):
    """
    KYC submission tracking for approval workflow.
    Routes to appropriate approver based on hierarchy.
    """
    SUBMISSION_TYPE_CHOICES = [
        ('admin', 'Admin Onboarding'),
        ('community_manager', 'Community Manager Onboarding'),
        ('team_leader', 'Team Leader Onboarding'),
        ('agent', 'Agent Onboarding'),
    ]
    
    STATUS_CHOICES = [
        ('pending', 'Pending Review'),
        ('under_review', 'Under Review'),
        ('approved', 'Approved'),
        ('rejected', 'Rejected'),
        ('resubmission_required', 'Resubmission Required'),
    ]
    
    # Submission identification
    submission_id = models.CharField(
        max_length=30, unique=True, editable=False
    )
    submission_type = models.CharField(max_length=20, choices=SUBMISSION_TYPE_CHOICES)
    
    # Applicant information (before TepUser is created)
    full_name = models.CharField(max_length=200)
    email = models.EmailField()
    phone = models.CharField(max_length=20)
    passport_photo = models.ImageField(upload_to='kyc_submissions/passport/')
    national_id_number = models.CharField(max_length=50)
    national_id_front = models.ImageField(upload_to='kyc_submissions/id_front/')
    national_id_back = models.ImageField(upload_to='kyc_submissions/id_back/')
    
    # For agents - invite link used
    invite_link = models.ForeignKey(
        AgentInviteLink, on_delete=models.SET_NULL, null=True, blank=True,
        related_name='kyc_submissions'
    )
    
    # Attribution (resolved from invite link or direct assignment)
    parent_tep_id = models.CharField(
        max_length=30,
        help_text="TEP ID of parent (TL for agents, CM for TLs)"
    )
    approver_tep_id = models.CharField(
        max_length=30,
        help_text="TEP ID of Community Manager who should approve"
    )
    
    # Status and workflow
    status = models.CharField(max_length=25, choices=STATUS_CHOICES, default='pending')
    reviewed_by = models.ForeignKey(
        TepUser, on_delete=models.SET_NULL, null=True, blank=True,
        related_name='kyc_reviews'
    )
    reviewed_at = models.DateTimeField(null=True, blank=True)
    rejection_reason = models.TextField(blank=True)
    resubmission_notes = models.TextField(blank=True)
    
    # Result - TepUser created on approval
    created_tep_user = models.OneToOneField(
        TepUser, on_delete=models.SET_NULL, null=True, blank=True,
        related_name='kyc_submission'
    )
    
    # Timestamps
    submitted_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        ordering = ['-submitted_at']
        verbose_name = 'KYC Submission'
        verbose_name_plural = 'KYC Submissions'
        indexes = [
            models.Index(fields=['status']),
            models.Index(fields=['approver_tep_id']),
            models.Index(fields=['submission_type', 'status']),
        ]
    
    def save(self, *args, **kwargs):
        if not self.submission_id:
            import random
            self.submission_id = f"KYC-{random.randint(100000, 999999)}"
        super().save(*args, **kwargs)
    
    def __str__(self):
        return f"{self.submission_id} - {self.full_name} ({self.get_status_display()})"
    
    def approve(self, reviewer):
        """Approve KYC and create TepUser"""
        from django.utils import timezone
        from django.contrib.auth.models import User
        import secrets
        
        self.status = 'approved'
        self.reviewed_by = reviewer
        self.reviewed_at = timezone.now()
        
        # Determine role based on submission type
        role_mapping = {
            'admin': 'admin',
            'community_manager': 'community_manager',
            'team_leader': 'team_leader',
            'agent': 'agent',
        }
        role = role_mapping.get(self.submission_type, 'agent')
        
        # Resolve root_tep_id based on role hierarchy
        # Super Admin -> Admin -> CM -> TL -> Agent
        if role == 'admin':
            # Admin's parent is Super Admin, no root needed
            root_tep_id = None
        elif role == 'community_manager':
            # CM's root is the Super Admin (parent's parent)
            parent = TepUser.objects.filter(tep_id=self.parent_tep_id).first()
            root_tep_id = parent.parent_tep_id if parent else None
        elif role == 'team_leader':
            # TL's root is the Admin (parent's parent)
            parent = TepUser.objects.filter(tep_id=self.parent_tep_id).first()
            root_tep_id = parent.parent_tep_id if parent else None
        elif role == 'agent':
            # For agents, root is the CM (grandparent)
            parent = TepUser.objects.filter(tep_id=self.parent_tep_id).first()
            root_tep_id = parent.parent_tep_id if parent else None
        else:
            root_tep_id = self.parent_tep_id
        
        # Generate temporary password
        temp_password = secrets.token_urlsafe(12)
        
        # Create Django user
        username = f"tep_{self.phone}"
        django_user = User.objects.create_user(
            username=username,
            email=self.email,
            password=temp_password
        )
        django_user.first_name = self.full_name.split()[0] if self.full_name else ''
        django_user.last_name = ' '.join(self.full_name.split()[1:]) if self.full_name else ''
        django_user.save()
        
        # Create TepUser
        tep_user = TepUser.objects.create(
            user=django_user,
            role=role,
            parent_tep_id=self.parent_tep_id,
            root_tep_id=root_tep_id,
            full_name=self.full_name,
            email=self.email,
            phone=self.phone,
            passport_photo=self.passport_photo,
            national_id_number=self.national_id_number,
            national_id_front=self.national_id_front,
            national_id_back=self.national_id_back,
            status='active',
            kyc_submitted_at=self.submitted_at,
            kyc_approved_at=timezone.now(),
            kyc_approved_by=reviewer
        )
        
        self.created_tep_user = tep_user
        self.save()
        
        # Mark invite link as used (for agents)
        if self.invite_link:
            self.invite_link.mark_as_used(tep_user)
        
        # Send credentials via email
        self._send_credentials_email(tep_user, temp_password)
        
        return tep_user, temp_password
    
    def _send_credentials_email(self, tep_user, temp_password):
        """Send login credentials to the new user via email"""
        from django.core.mail import send_mail
        from django.conf import settings
        
        subject = f"Welcome to TEP Digital - Your Account is Ready!"
        
        message = f"""
Dear {tep_user.full_name},

Congratulations! Your TEP Digital account has been approved and is now active.

Here are your login credentials:

TEP ID: {tep_user.tep_id}
Email: {tep_user.email}
Temporary Password: {temp_password}

Please login at: https://tepstore.africa/tep

IMPORTANT: For security, please change your password after your first login.

Role: {tep_user.get_role_display()}

If you have any questions, please contact your supervisor or our support team.

Best regards,
TEP Digital Team
"""

        try:
            send_mail(
                subject,
                message,
                settings.DEFAULT_FROM_EMAIL,
                [tep_user.email],
                fail_silently=False,
            )
        except Exception as e:
            # Log the error but don't fail the approval
            import logging
            logger = logging.getLogger(__name__)
            logger.error(f"Failed to send credentials email to {tep_user.email}: {e}")
    
    def reject(self, reviewer, reason):
        """Reject KYC submission"""
        from django.utils import timezone
        self.status = 'rejected'
        self.reviewed_by = reviewer
        self.reviewed_at = timezone.now()
        self.rejection_reason = reason
        self.save()


class TepActivityLog(models.Model):
    """
    Comprehensive audit log for all TEP system actions.
    Every action logs: acting user TEP ID, affected user TEP ID, timestamp, action type.
    """
    ACTION_CHOICES = [
        # User management
        ('user_created', 'User Created'),
        ('user_updated', 'User Updated'),
        ('user_suspended', 'User Suspended'),
        ('user_reactivated', 'User Reactivated'),
        ('user_deactivated', 'User Deactivated'),
        
        # KYC actions
        ('kyc_submitted', 'KYC Submitted'),
        ('kyc_approved', 'KYC Approved'),
        ('kyc_rejected', 'KYC Rejected'),
        ('kyc_resubmission_requested', 'KYC Resubmission Requested'),
        
        # Invite actions
        ('invite_created', 'Invite Link Created'),
        ('invite_used', 'Invite Link Used'),
        ('invite_revoked', 'Invite Link Revoked'),
        ('invite_expired', 'Invite Link Expired'),
        
        # Team Leader actions
        ('tl_onboarded', 'Team Leader Onboarded'),
        ('agent_escalated', 'Agent Issue Escalated'),
        
        # Login/Auth
        ('user_login', 'User Login'),
        ('user_logout', 'User Logout'),
        ('password_changed', 'Password Changed'),
        ('password_reset', 'Password Reset'),
        
        # Admin actions
        ('admin_override', 'Admin Override'),
        ('role_changed', 'Role Changed'),
        ('permission_changed', 'Permission Changed'),
        
        # Data actions
        ('data_deleted', 'Data Deleted'),
        ('data_exported', 'Data Exported'),
    ]
    
    # Acting user
    actor_tep_id = models.CharField(
        max_length=30,
        help_text="TEP ID of user who performed the action"
    )
    actor_role = models.CharField(max_length=20)
    
    # Affected user (if applicable)
    affected_tep_id = models.CharField(
        max_length=30, blank=True, null=True,
        help_text="TEP ID of user affected by the action"
    )
    
    # Action details
    action = models.CharField(max_length=30, choices=ACTION_CHOICES)
    description = models.TextField(help_text="Human-readable description")
    
    # Additional context
    metadata = models.JSONField(
        default=dict, blank=True,
        help_text="Additional action metadata (JSON)"
    )
    
    # Request information
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    user_agent = models.TextField(blank=True)
    
    # Timestamp
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        ordering = ['-created_at']
        verbose_name = 'TEP Activity Log'
        verbose_name_plural = 'TEP Activity Logs'
        indexes = [
            models.Index(fields=['actor_tep_id']),
            models.Index(fields=['affected_tep_id']),
            models.Index(fields=['action']),
            models.Index(fields=['created_at']),
        ]
    
    def __str__(self):
        return f"{self.actor_tep_id} - {self.get_action_display()} - {self.created_at}"
    
    @classmethod
    def log_action(cls, actor, action, description, affected=None, metadata=None, request=None):
        """Convenience method to create log entry"""
        log = cls(
            actor_tep_id=actor.tep_id if hasattr(actor, 'tep_id') else str(actor),
            actor_role=actor.role if hasattr(actor, 'role') else 'system',
            action=action,
            description=description,
            metadata=metadata or {}
        )
        
        if affected:
            log.affected_tep_id = affected.tep_id if hasattr(affected, 'tep_id') else str(affected)
        
        if request:
            log.ip_address = cls._get_client_ip(request)
            log.user_agent = request.META.get('HTTP_USER_AGENT', '')[:500]
        
        log.save()
        return log
    
    @staticmethod
    def _get_client_ip(request):
        x_forwarded_for = request.META.get('HTTP_X_FORWARDED_FOR')
        if x_forwarded_for:
            return x_forwarded_for.split(',')[0].strip()
        return request.META.get('REMOTE_ADDR')


class TepWallet(models.Model):
    """
    Wallet for tracking TEP user earnings and balances.
    Replaces the old AgentWallet for the new hierarchy.
    """
    tep_user = models.OneToOneField(
        TepUser, on_delete=models.CASCADE, 
        related_name='tep_wallet',
        limit_choices_to={'role': 'agent'}
    )
    
    # Balance fields
    total_earnings = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    total_fees_deducted = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    total_withdrawn = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    available_balance = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    pending_balance = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    
    # Settlement tracking
    current_cycle_start = models.DateField(null=True, blank=True)
    current_cycle_end = models.DateField(null=True, blank=True)
    next_settlement_date = models.DateField(null=True, blank=True)
    
    # Admin fee tracking
    admin_fee_applied_this_cycle = models.BooleanField(default=False)
    last_admin_fee_date = models.DateTimeField(null=True, blank=True)
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        verbose_name = 'TEP Wallet'
        verbose_name_plural = 'TEP Wallets'
    
    def __str__(self):
        return f"Wallet: {self.tep_user.tep_id} - Balance: {self.available_balance}"
    
    def apply_admin_fee(self, amount=1000, description="Monthly Market Access Fee"):
        """
        Apply the monthly admin fee to the wallet.
        Returns True if fee was applied, False if already applied this cycle.
        """
        from django.utils import timezone
        from datetime import date
        
        today = date.today()
        current_cycle = f"{today.year}-{today.month:02d}"
        
        # Check if fee already applied this cycle
        if self.admin_fee_applied_this_cycle and self.current_cycle_start and self.current_cycle_start.month == today.month and self.current_cycle_start.year == today.year:
            return False
        
        # Create transaction record
        TepWalletTransaction.objects.create(
            wallet=self,
            transaction_type='admin_fee',
            amount=-amount,
            balance_after=self.available_balance - amount,
            description=description,
            settlement_cycle=current_cycle
        )
        
        # Update wallet
        self.total_fees_deducted += amount
        self.available_balance -= amount
        self.admin_fee_applied_this_cycle = True
        self.last_admin_fee_date = timezone.now()
        self.current_cycle_start = today.replace(day=1)
        self.save()
        
        return True
    
    def credit_commission(self, amount, description, order_id=None):
        """
        Credit commission to wallet. Auto-applies admin fee if not yet applied this cycle.
        """
        from django.utils import timezone
        from datetime import date
        
        today = date.today()
        current_cycle = f"{today.year}-{today.month:02d}"
        
        # Check if we need to apply admin fee first (from first earnings)
        fee_applied = False
        if not self.admin_fee_applied_this_cycle or (self.current_cycle_start and (self.current_cycle_start.month != today.month or self.current_cycle_start.year != today.year)):
            fee_applied = self.apply_admin_fee()
        
        # Credit the commission
        new_balance = self.available_balance + amount
        
        TepWalletTransaction.objects.create(
            wallet=self,
            transaction_type='commission',
            amount=amount,
            balance_after=new_balance,
            description=description,
            order_id=order_id,
            settlement_cycle=current_cycle
        )
        
        self.total_earnings += amount
        self.available_balance = new_balance
        self.save()
        
        return {'commission_credited': amount, 'admin_fee_applied': fee_applied}
    
    def request_settlement(self, amount=None):
        """
        Request settlement/withdrawal. Amount defaults to full available balance.
        Only allows if balance is positive.
        """
        from django.utils import timezone
        from datetime import date
        
        if amount is None:
            amount = self.available_balance
        
        if amount <= 0:
            return {'success': False, 'error': 'No funds available for settlement'}
        
        if amount > self.available_balance:
            return {'success': False, 'error': 'Insufficient balance'}
        
        today = date.today()
        current_cycle = f"{today.year}-{today.month:02d}"
        
        # Create settlement transaction
        new_balance = self.available_balance - amount
        
        TepWalletTransaction.objects.create(
            wallet=self,
            transaction_type='settlement',
            amount=-amount,
            balance_after=new_balance,
            description=f"Settlement request - KES {amount:,.0f}",
            settlement_cycle=current_cycle,
            status='pending'
        )
        
        self.available_balance = new_balance
        self.pending_balance += amount
        self.save()
        
        return {'success': True, 'amount': amount}


class TepWalletTransaction(models.Model):
    """Individual transactions in TEP wallet"""
    
    TRANSACTION_TYPES = [
        ('commission', 'Commission'),
        ('admin_fee', 'Admin Fee'),
        ('settlement', 'Settlement'),
        ('adjustment', 'Adjustment'),
        ('bonus', 'Bonus'),
    ]
    
    STATUS_CHOICES = [
        ('completed', 'Completed'),
        ('pending', 'Pending'),
        ('failed', 'Failed'),
    ]
    
    wallet = models.ForeignKey(TepWallet, on_delete=models.CASCADE, related_name='transactions')
    transaction_id = models.CharField(max_length=30, unique=True, editable=False)
    transaction_type = models.CharField(max_length=20, choices=TRANSACTION_TYPES)
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    balance_after = models.DecimalField(max_digits=12, decimal_places=2)
    description = models.CharField(max_length=255)
    order_id = models.CharField(max_length=50, blank=True, null=True)
    settlement_cycle = models.CharField(max_length=7, help_text="Format: YYYY-MM")
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='completed')
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        verbose_name = 'TEP Wallet Transaction'
        verbose_name_plural = 'TEP Wallet Transactions'
        ordering = ['-created_at']
    
    def __str__(self):
        return f"{self.transaction_id} - {self.transaction_type} - KES {self.amount}"
    
    def save(self, *args, **kwargs):
        if not self.transaction_id:
            import random
            prefix = 'TXN'
            self.transaction_id = f"{prefix}-{random.randint(100000, 999999)}"
        super().save(*args, **kwargs)


class TepLead(models.Model):
    """
    Leads/customers onboarded by TEP agents.
    Updated to use TEP hierarchy.
    """
    CUSTOMER_TYPE_CHOICES = [
        ('employer', 'Employer/Organisation'),
        ('employee', 'Employee'),
        ('self_employed', 'Self Employed'),
    ]
    
    STATUS_CHOICES = [
        ('new', 'New Lead'),
        ('contacted', 'Contacted'),
        ('qualified', 'Qualified'),
        ('negotiation', 'In Negotiation'),
        ('closed_won', 'Closed - Won'),
        ('closed_lost', 'Closed - Lost'),
    ]
    
    FINANCING_TYPE_CHOICES = [
        ('salary_checkoff', 'Salary Check-off'),
        ('bank_msme', 'Bank Financing - MSME'),
        ('cash', 'Cash Purchase'),
    ]
    
    lead_id = models.CharField(max_length=20, unique=True, editable=False)
    
    # Attribution via TEP IDs
    agent_tep_id = models.CharField(max_length=30, help_text="TEP ID of agent who created lead")
    team_leader_tep_id = models.CharField(max_length=30, help_text="TEP ID of team leader")
    community_manager_tep_id = models.CharField(max_length=30, help_text="TEP ID of community manager")
    
    # Customer details
    customer_type = models.CharField(max_length=20, choices=CUSTOMER_TYPE_CHOICES)
    organisation_name = models.CharField(max_length=200, blank=True)
    number_of_employees = models.IntegerField(null=True, blank=True)
    
    # Contact details
    contact_name = models.CharField(max_length=200)
    contact_phone = models.CharField(max_length=20)
    contact_email = models.EmailField(blank=True)
    contact_position = models.CharField(max_length=100, blank=True)
    contact_national_id = models.CharField(max_length=50, blank=True)
    
    # Employer (for employees)
    employer = models.ForeignKey(
        Employer, on_delete=models.SET_NULL, null=True, blank=True,
        related_name='tep_employee_leads'
    )
    employer_name = models.CharField(max_length=200, blank=True)
    
    # Device selection
    device = models.ForeignKey(
        'Product', on_delete=models.SET_NULL, null=True, blank=True,
        related_name='tep_leads'
    )
    device_quantity = models.PositiveIntegerField(default=1)
    
    # Financing
    financing_type = models.CharField(max_length=20, choices=FINANCING_TYPE_CHOICES, blank=True)
    
    # Status
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='new')
    notes = models.TextField(blank=True)
    
    # Deal details
    deal_value = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    commission_earned = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    closed_date = models.DateTimeField(null=True, blank=True)
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        ordering = ['-created_at']
        verbose_name = 'TEP Lead'
        verbose_name_plural = 'TEP Leads'
        indexes = [
            models.Index(fields=['agent_tep_id']),
            models.Index(fields=['team_leader_tep_id']),
            models.Index(fields=['community_manager_tep_id']),
            models.Index(fields=['status']),
        ]
    
    def save(self, *args, **kwargs):
        if not self.lead_id:
            import random
            self.lead_id = f"TL-{random.randint(100000, 999999)}"
        super().save(*args, **kwargs)
    
    def __str__(self):
        return f"{self.lead_id} - {self.contact_name}"
    
    @property
    def agent(self):
        return TepUser.objects.filter(tep_id=self.agent_tep_id).first()
    
    @property
    def team_leader(self):
        return TepUser.objects.filter(tep_id=self.team_leader_tep_id).first()
    
    @property
    def community_manager(self):
        return TepUser.objects.filter(tep_id=self.community_manager_tep_id).first()


class AgentEscalation(models.Model):
    """
    Escalations from Team Leaders to Community Managers about agent issues.
    """
    PRIORITY_CHOICES = [
        ('low', 'Low'),
        ('medium', 'Medium'),
        ('high', 'High'),
        ('urgent', 'Urgent'),
    ]
    
    STATUS_CHOICES = [
        ('open', 'Open'),
        ('in_progress', 'In Progress'),
        ('resolved', 'Resolved'),
        ('closed', 'Closed'),
    ]
    
    escalation_id = models.CharField(max_length=20, unique=True, editable=False)
    
    # Who raised it
    raised_by_tep_id = models.CharField(max_length=30, help_text="Team Leader TEP ID")
    
    # Who it's about
    agent_tep_id = models.CharField(max_length=30, help_text="Agent TEP ID")
    
    # Who should handle it
    assigned_to_tep_id = models.CharField(max_length=30, help_text="Community Manager TEP ID")
    
    # Issue details
    subject = models.CharField(max_length=200)
    description = models.TextField()
    priority = models.CharField(max_length=20, choices=PRIORITY_CHOICES, default='medium')
    
    # Status
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='open')
    resolution_notes = models.TextField(blank=True)
    resolved_at = models.DateTimeField(null=True, blank=True)
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        ordering = ['-created_at']
        verbose_name = 'Agent Escalation'
        verbose_name_plural = 'Agent Escalations'
    
    def save(self, *args, **kwargs):
        if not self.escalation_id:
            import random
            self.escalation_id = f"ESC-{random.randint(100000, 999999)}"
        super().save(*args, **kwargs)
    
    def __str__(self):
        return f"{self.escalation_id} - {self.subject}"