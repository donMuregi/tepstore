from django.contrib import admin
from django.utils.html import format_html
from django.shortcuts import render, redirect
from django.urls import path
from django import forms
from django.contrib import messages
import openpyxl
from io import BytesIO
from .models import (
    Category, Product, ProductImage, ProductVariant, Review, Brand,
    FinancingPlan, FinancingApplication,
    EnterpriseBundle, EnterpriseOrder,
    EducationBoard, ClassroomPackage, Fundraiser, DonationAmount, Donation,
    EducationTablet, TabletSoftware, SchoolTabletOrder, SchoolTabletOrderItem,
    Cart, CartItem, Order, OrderItem, HeroSlide, TradeInRequest, Employer, Bank, School, Policy,
    DLightDevice, Agent, Lead, Agency, AgentWallet, AgentTransaction, AgentActivityLog, AdminFeeConfig
)


# ============ CUSTOMIZE ADMIN SITE ============

admin.site.site_header = "TEP Digital Admin"
admin.site.site_title = "TEP Digital"
admin.site.index_title = "Store Management"


# ============================================================================
#                           SITE SETTINGS
# ============================================================================

@admin.register(Policy)
class PolicyAdmin(admin.ModelAdmin):
    list_display = ['policy_type', 'title', 'last_updated', 'is_active', 'updated_at']
    list_filter = ['policy_type', 'is_active']
    list_editable = ['is_active']
    search_fields = ['title', 'content']
    ordering = ['policy_type']
    
    fieldsets = (
        ('Policy Information', {
            'fields': ('policy_type', 'title', 'last_updated')
        }),
        ('Content', {
            'fields': ('content',),
            'description': 'You can use HTML tags for formatting'
        }),
        ('Settings', {
            'fields': ('is_active',)
        }),
    )


@admin.register(HeroSlide)
class HeroSlideAdmin(admin.ModelAdmin):
    list_display = ['title', 'highlight', 'image_preview', 'order', 'is_active', 'updated_at']
    list_filter = ['is_active', 'card_icon']
    list_editable = ['order', 'is_active']
    search_fields = ['title', 'highlight', 'description']
    ordering = ['order']
    
    fieldsets = (
        ('Content', {
            'fields': ('badge_text', 'title', 'highlight', 'description')
        }),
        ('Buttons', {
            'fields': (
                ('primary_button_text', 'primary_button_link'),
                ('secondary_button_text', 'secondary_button_link'),
            )
        }),
        ('Image', {
            'fields': ('image',)
        }),
        ('Price Card', {
            'fields': ('card_icon', 'card_label', 'card_price', 'card_subtext')
        }),
        ('Appearance', {
            'fields': ('background_color',),
        }),
        ('Settings', {
            'fields': ('order', 'is_active')
        }),
    )
    
    def image_preview(self, obj):
        if obj.image:
            return format_html('<img src="{}" width="80" height="50" style="object-fit: cover; border-radius: 4px;" />', obj.image.url)
        return "No image"
    image_preview.short_description = 'Preview'


# ============================================================================
#                           FINANCING PARTNERS
# ============================================================================

class ExcelUploadForm(forms.Form):
    excel_file = forms.FileField(label='Excel File', help_text='Upload an Excel file with columns: Name, Code, Address, Contact Person, Contact Email, Contact Phone')


@admin.register(Employer)
class EmployerAdmin(admin.ModelAdmin):
    list_display = ['name', 'code', 'contact_person', 'contact_email', 'is_approved_for_checkoff', 'is_active', 'created_at']
    list_filter = ['is_active', 'is_approved_for_checkoff']
    list_editable = ['is_active', 'is_approved_for_checkoff']
    search_fields = ['name', 'code', 'contact_person']
    ordering = ['name']
    
    change_list_template = 'admin/store/employer/change_list.html'
    
    fieldsets = (
        ('Employer Information', {
            'fields': ('name', 'code', 'address')
        }),
        ('Contact Details', {
            'fields': ('contact_person', 'contact_email', 'contact_phone')
        }),
        ('Settings', {
            'fields': ('is_active', 'is_approved_for_checkoff')
        }),
    )
    
    def get_urls(self):
        urls = super().get_urls()
        custom_urls = [
            path('upload-excel/', self.admin_site.admin_view(self.upload_excel), name='store_employer_upload_excel'),
        ]
        return custom_urls + urls
    
    def upload_excel(self, request):
        if request.method == 'POST':
            form = ExcelUploadForm(request.POST, request.FILES)
            if form.is_valid():
                excel_file = request.FILES['excel_file']
                try:
                    wb = openpyxl.load_workbook(BytesIO(excel_file.read()))
                    ws = wb.active
                    
                    created_count = 0
                    updated_count = 0
                    
                    for row in ws.iter_rows(min_row=2, values_only=True):
                        if row[0]:
                            name = str(row[0]).strip()
                            code = str(row[1]).strip() if row[1] else None
                            address = str(row[2]).strip() if row[2] else ''
                            contact_person = str(row[3]).strip() if row[3] else ''
                            contact_email = str(row[4]).strip() if row[4] else ''
                            contact_phone = str(row[5]).strip() if row[5] else ''
                            
                            employer, created = Employer.objects.update_or_create(
                                name=name,
                                defaults={
                                    'code': code,
                                    'address': address,
                                    'contact_person': contact_person,
                                    'contact_email': contact_email,
                                    'contact_phone': contact_phone,
                                    'is_active': True,
                                }
                            )
                            if created:
                                created_count += 1
                            else:
                                updated_count += 1
                    
                    messages.success(request, f'Imported {created_count} new, updated {updated_count} existing employers.')
                    return redirect('..')
                except Exception as e:
                    messages.error(request, f'Error processing file: {str(e)}')
        else:
            form = ExcelUploadForm()
        
        context = {
            'form': form,
            'title': 'Upload Employers from Excel',
            'opts': self.model._meta,
        }
        return render(request, 'admin/store/employer/upload_excel.html', context)


@admin.register(Bank)
class BankAdmin(admin.ModelAdmin):
    list_display = ['name', 'code', 'logo_preview', 'contact_email', 'is_active', 'created_at']
    list_filter = ['is_active']
    list_editable = ['is_active']
    search_fields = ['name', 'code']
    ordering = ['name']
    
    fieldsets = (
        ('Bank Information', {
            'fields': ('name', 'code', 'logo', 'branch')
        }),
        ('Contact Details', {
            'fields': ('contact_email', 'contact_phone')
        }),
        ('Integration', {
            'fields': ('api_endpoint',),
            'description': 'API endpoint for bank credit check integration'
        }),
        ('Settings', {
            'fields': ('is_active',)
        }),
    )
    
    def logo_preview(self, obj):
        if obj.logo:
            return format_html('<img src="{}" width="40" height="40" style="object-fit: contain;" />', obj.logo.url)
        return "-"
    logo_preview.short_description = 'Logo'


# ============================================================================
#                           PRODUCTS & CATALOG
# ============================================================================

class ProductImageInline(admin.TabularInline):
    model = ProductImage
    extra = 1


class ProductVariantInline(admin.TabularInline):
    model = ProductVariant
    extra = 1


@admin.register(Brand)
class BrandAdmin(admin.ModelAdmin):
    list_display = ['name', 'slug']
    prepopulated_fields = {'slug': ('name',)}


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ['name', 'slug', 'category_type', 'created_at']
    list_filter = ['category_type']
    prepopulated_fields = {'slug': ('name',)}
    search_fields = ['name']


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = ['name', 'brand', 'category', 'product_type', 'price', 'sale_price', 'stock', 'is_active', 'is_featured']
    list_filter = ['is_active', 'is_featured', 'category', 'product_type', 'brand']
    list_editable = ['price', 'sale_price', 'stock', 'is_active', 'is_featured']
    prepopulated_fields = {'slug': ('name',)}
    search_fields = ['name', 'description']
    inlines = [ProductImageInline, ProductVariantInline]


@admin.register(Review)
class ReviewAdmin(admin.ModelAdmin):
    list_display = ['product', 'user', 'rating', 'created_at']
    list_filter = ['rating', 'created_at']


# ============================================================================
#                           BNPL / FINANCING
# ============================================================================

@admin.register(FinancingPlan)
class FinancingPlanAdmin(admin.ModelAdmin):
    list_display = ['months', 'interest_rate', 'is_active']
    list_editable = ['interest_rate', 'is_active']


@admin.register(FinancingApplication)
class FinancingApplicationAdmin(admin.ModelAdmin):
    list_display = ['application_id', 'full_name', 'application_type', 'employer_display', 'bank_display', 'product', 'status', 'created_at']
    list_filter = ['application_type', 'status', 'financing_plan', 'employer', 'bank']
    search_fields = ['full_name', 'id_number', 'employer_name', 'organization_name']
    readonly_fields = ['application_id']
    
    fieldsets = (
        ('Application Info', {
            'fields': ('application_id', 'application_type', 'status')
        }),
        ('Applicant Details', {
            'fields': ('full_name', 'id_number', 'kra_pin')
        }),
        ('Employer / Bank Selection', {
            'fields': ('employer', 'employer_name', 'staff_number', 'bank'),
            'description': 'Individual: Select employer, or bank if not listed. Chama/Corporate: Select bank.'
        }),
        ('Organization Details (Chama/Corporate)', {
            'fields': ('organization_name', 'registration_number', 'certificate'),
            'classes': ('collapse',)
        }),
        ('Product & Financing', {
            'fields': ('product', 'variant', 'financing_plan')
        }),
        ('Approval Details', {
            'fields': ('approved_amount', 'monthly_payment', 'bank_response')
        }),
    )
    
    def employer_display(self, obj):
        if obj.employer:
            return obj.employer.name
        return obj.employer_name or '-'
    employer_display.short_description = 'Employer'
    
    def bank_display(self, obj):
        if obj.bank:
            return obj.bank.name
        return obj.preferred_bank or '-'
    bank_display.short_description = 'Bank'


# ============================================================================
#                           TELCO CONTRACTS / ENTERPRISE
# ============================================================================

@admin.register(EnterpriseBundle)
class EnterpriseBundleAdmin(admin.ModelAdmin):
    list_display = ['name', 'product', 'data_gb', 'minutes', 'minimum_quantity', 'price_per_device', 'is_active']
    list_filter = ['is_active']
    list_editable = ['price_per_device', 'is_active']


@admin.register(EnterpriseOrder)
class EnterpriseOrderAdmin(admin.ModelAdmin):
    list_display = ['order_id', 'company_name', 'bundle', 'quantity', 'total_amount', 'status', 'created_at']
    list_filter = ['status', 'preferred_bank']
    search_fields = ['company_name', 'contact_person', 'contact_email']
    readonly_fields = ['order_id']


# ============================================================================
#                           EDUCATION
# ============================================================================

class SchoolExcelUploadForm(forms.Form):
    excel_file = forms.FileField(label='Excel File', help_text='Upload Excel with: Name, County, Location, School Type')


@admin.register(School)
class SchoolAdmin(admin.ModelAdmin):
    list_display = ['name', 'location', 'county', 'school_type', 'is_approved', 'created_at']
    list_filter = ['is_approved', 'county', 'school_type']
    list_editable = ['is_approved']
    search_fields = ['name', 'location', 'county']
    ordering = ['name']
    
    change_list_template = 'admin/store/school/change_list.html'
    
    def get_urls(self):
        urls = super().get_urls()
        custom_urls = [
            path('upload-excel/', self.admin_site.admin_view(self.upload_excel), name='store_school_upload_excel'),
        ]
        return custom_urls + urls
    
    def upload_excel(self, request):
        if request.method == 'POST':
            form = SchoolExcelUploadForm(request.POST, request.FILES)
            if form.is_valid():
                excel_file = request.FILES['excel_file']
                try:
                    wb = openpyxl.load_workbook(BytesIO(excel_file.read()))
                    created_count = 0
                    updated_count = 0
                    
                    for sheet_name in wb.sheetnames:
                        ws = wb[sheet_name]
                        for row in ws.iter_rows(min_row=2, values_only=True):
                            if row[0]:
                                name = str(row[0]).strip()
                                county = str(row[1]).strip() if len(row) > 1 and row[1] else ''
                                location = str(row[2]).strip() if len(row) > 2 and row[2] else ''
                                school_type = str(row[3]).strip() if len(row) > 3 and row[3] else ''
                                
                                school, created = School.objects.update_or_create(
                                    name=name,
                                    defaults={
                                        'location': location,
                                        'county': county,
                                        'school_type': school_type,
                                        'is_approved': True,
                                    }
                                )
                                if created:
                                    created_count += 1
                                else:
                                    updated_count += 1
                    
                    messages.success(request, f'Imported {created_count} new, updated {updated_count} existing schools.')
                    return redirect('..')
                except Exception as e:
                    messages.error(request, f'Error processing file: {str(e)}')
        else:
            form = SchoolExcelUploadForm()
        
        context = {
            'form': form,
            'title': 'Upload Schools from Excel',
            'opts': self.model._meta,
        }
        return render(request, 'admin/store/school/upload_excel.html', context)


@admin.register(EducationBoard)
class EducationBoardAdmin(admin.ModelAdmin):
    list_display = ['name', 'price', 'installation_included', 'is_active']
    prepopulated_fields = {'slug': ('name',)}
    list_editable = ['price', 'is_active']


@admin.register(ClassroomPackage)
class ClassroomPackageAdmin(admin.ModelAdmin):
    list_display = ['name', 'boards_included', 'price', 'installation_included', 'is_active']
    prepopulated_fields = {'slug': ('name',)}
    list_editable = ['price', 'is_active']


@admin.register(DonationAmount)
class DonationAmountAdmin(admin.ModelAdmin):
    list_display = ['amount_usd', 'is_active']
    list_editable = ['is_active']


class DonationInline(admin.TabularInline):
    model = Donation
    extra = 0
    readonly_fields = ['donation_id', 'donor_name', 'amount', 'status', 'created_at']


@admin.register(Fundraiser)
class FundraiserAdmin(admin.ModelAdmin):
    list_display = ['fundraiser_id', 'school_name', 'creator', 'fundraiser_type', 'target_amount', 'current_amount', 'status']
    list_filter = ['fundraiser_type', 'status']
    search_fields = ['school_name', 'creator__username']
    readonly_fields = ['fundraiser_id', 'share_link', 'current_amount']
    inlines = [DonationInline]


@admin.register(Donation)
class DonationAdmin(admin.ModelAdmin):
    list_display = ['donation_id', 'fundraiser', 'donor_name', 'amount', 'payment_method', 'status', 'created_at']
    list_filter = ['status', 'payment_method']
    search_fields = ['donor_name', 'donor_email']
    readonly_fields = ['donation_id']


@admin.register(EducationTablet)
class EducationTabletAdmin(admin.ModelAdmin):
    list_display = ['name', 'brand', 'size', 'price', 'stock', 'is_active']
    list_filter = ['brand', 'size', 'is_active']
    prepopulated_fields = {'slug': ('name',)}
    list_editable = ['price', 'stock', 'is_active']


@admin.register(DLightDevice)
class DLightDeviceAdmin(admin.ModelAdmin):
    list_display = ['name', 'model_number', 'price', 'monthly_payment', 'payment_duration', 'stock', 'is_featured', 'is_active']
    list_filter = ['is_active', 'is_featured', 'payment_duration']
    prepopulated_fields = {'slug': ('name',)}
    list_editable = ['price', 'stock', 'is_featured', 'is_active']
    search_fields = ['name', 'model_number', 'description']
    ordering = ['-is_featured', '-created_at']
    
    fieldsets = (
        ('Device Info', {
            'fields': ('name', 'slug', 'model_number', 'description', 'specifications', 'image')
        }),
        ('Pricing & Payment', {
            'fields': ('price', 'monthly_payment', 'payment_duration'),
            'description': 'If monthly payment is not set, it will be calculated as price / duration'
        }),
        ('Inventory', {
            'fields': ('stock',)
        }),
        ('Settings', {
            'fields': ('is_active', 'is_featured')
        }),
    )


@admin.register(TabletSoftware)
class TabletSoftwareAdmin(admin.ModelAdmin):
    list_display = ['name', 'price', 'is_default']
    prepopulated_fields = {'slug': ('name',)}
    list_editable = ['price', 'is_default']


class SchoolTabletOrderItemInline(admin.TabularInline):
    model = SchoolTabletOrderItem
    extra = 0


@admin.register(SchoolTabletOrder)
class SchoolTabletOrderAdmin(admin.ModelAdmin):
    list_display = ['order_id', 'school_name', 'status', 'total_amount', 'created_at']
    list_filter = ['status']
    search_fields = ['school_name', 'school_email']
    readonly_fields = ['order_id']
    inlines = [SchoolTabletOrderItemInline]


# ============================================================================
#                           ORDERS & CART
# ============================================================================

class CartItemInline(admin.TabularInline):
    model = CartItem
    extra = 0


@admin.register(Cart)
class CartAdmin(admin.ModelAdmin):
    list_display = ['cart_id', 'user', 'item_count', 'total', 'created_at']
    readonly_fields = ['cart_id']
    inlines = [CartItemInline]


class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0
    readonly_fields = ['product', 'variant', 'quantity', 'unit_price']


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = ['order_id', 'full_name', 'email', 'total', 'status', 'payment_status', 'created_at']
    list_filter = ['status', 'payment_status']
    search_fields = ['full_name', 'email', 'phone', 'order_id']
    readonly_fields = ['order_id', 'subtotal', 'total']
    inlines = [OrderItemInline]


# ============================================================================
#                           TRADE-IN REQUESTS
# ============================================================================

@admin.register(TradeInRequest)
class TradeInRequestAdmin(admin.ModelAdmin):
    list_display = ['name', 'email', 'phone', 'current_device', 'device_condition', 'product_name', 'status', 'created_at']
    list_filter = ['status', 'device_condition', 'created_at']
    search_fields = ['name', 'email', 'phone', 'current_device', 'product_name']
    list_editable = ['status']
    readonly_fields = ['created_at', 'updated_at']
    
    fieldsets = (
        ('Customer Information', {
            'fields': ('name', 'email', 'phone')
        }),
        ('Trade-In Device', {
            'fields': ('current_device', 'device_condition', 'message')
        }),
        ('Product Requested', {
            'fields': ('product', 'product_name', 'variant', 'variant_name')
        }),
        ('Admin', {
            'fields': ('status', 'estimated_value', 'admin_notes')
        }),
        ('Timestamps', {
            'fields': ('created_at', 'updated_at'),
            'classes': ('collapse',)
        }),
    )


# ============================================================================
#                           AGENT PORTAL
# ============================================================================

@admin.register(Agency)
class AgencyAdmin(admin.ModelAdmin):
    list_display = ['code', 'name', 'contact_person', 'contact_email', 'agent_count', 'is_active']
    list_filter = ['is_active']
    list_editable = ['is_active']
    search_fields = ['name', 'code', 'contact_person']
    ordering = ['name']
    
    def agent_count(self, obj):
        return obj.agents.count()
    agent_count.short_description = "Agents"


@admin.register(Agent)
class AgentAdmin(admin.ModelAdmin):
    list_display = ['agent_id', 'full_name', 'phone', 'email', 'agency', 'zone', 'status', 'commission_rate', 'lead_count', 'total_commission', 'created_at']
    list_filter = ['status', 'county', 'agency', 'zone', 'created_at']
    search_fields = ['agent_id', 'full_name', 'phone', 'email', 'id_number']
    list_editable = ['status', 'commission_rate']
    readonly_fields = ['agent_id', 'created_at', 'updated_at', 'passport_photo_preview']
    raw_id_fields = ['community_manager', 'agency']
    actions = ['approve_agents', 'reject_agents', 'suspend_agents']
    
    fieldsets = (
        ('Agent Information', {
            'fields': ('agent_id', 'user', 'full_name', 'phone', 'email')
        }),
        ('KYC Documents', {
            'fields': ('id_number', 'passport_photo', 'passport_photo_preview')
        }),
        ('Location', {
            'fields': ('county', 'town')
        }),
        ('Assignment', {
            'fields': ('community_manager', 'agency', 'zone'),
            'description': 'Assign this agent to a Community Manager, Agency, and/or Zone'
        }),
        ('Status & Commission', {
            'fields': ('status', 'commission_rate', 'rejection_reason', 'approval_date', 'approved_by')
        }),
        ('Timestamps', {
            'fields': ('created_at', 'updated_at'),
            'classes': ('collapse',)
        }),
    )
    
    def passport_photo_preview(self, obj):
        if obj.passport_photo:
            return format_html('<img src="{}" width="150" />', obj.passport_photo.url)
        return "No photo"
    passport_photo_preview.short_description = "Passport Photo Preview"
    
    def lead_count(self, obj):
        return obj.leads.count()
    lead_count.short_description = "Leads"
    
    def total_commission(self, obj):
        from django.db.models import Sum
        result = obj.leads.filter(status='closed_won').aggregate(total=Sum('commission_earned'))
        return f"KES {result['total'] or 0:,.2f}"
    total_commission.short_description = "Total Commission"
    
    @admin.action(description="Approve selected agents")
    def approve_agents(self, request, queryset):
        from django.utils import timezone
        from django.core.mail import send_mail
        from django.conf import settings
        
        count = 0
        for agent in queryset.filter(status='pending'):
            agent.status = 'approved'
            agent.approval_date = timezone.now()
            agent.approved_by = request.user
            agent.save()
            count += 1
            
            # Send approval email
            try:
                send_mail(
                    'Your TepStore Agent Application has been Approved!',
                    f"""
Dear {agent.full_name},

Congratulations! Your agent application has been approved.

Your Agent ID: {agent.agent_id}

You can now log in to the Agent Portal and start onboarding customers.

Login at: https://tepstore.africa/agents

Best regards,
TepStore Team
""",
                    settings.DEFAULT_FROM_EMAIL,
                    [agent.email],
                    fail_silently=True
                )
            except Exception:
                pass
        
        self.message_user(request, f"{count} agent(s) approved and notified.", messages.SUCCESS)
    
    @admin.action(description="Reject selected agents")
    def reject_agents(self, request, queryset):
        queryset.filter(status='pending').update(status='rejected')
        self.message_user(request, "Selected agents have been rejected.", messages.WARNING)
    
    @admin.action(description="Suspend selected agents")
    def suspend_agents(self, request, queryset):
        queryset.filter(status='approved').update(status='suspended')
        self.message_user(request, "Selected agents have been suspended.", messages.WARNING)


@admin.register(Lead)
class LeadAdmin(admin.ModelAdmin):
    list_display = ['lead_id', 'contact_name', 'customer_type', 'organisation_name', 'agent', 'device', 'financing_type', 'financing_intent_status', 'status', 'deal_value', 'created_at']
    list_filter = ['status', 'customer_type', 'financing_type', 'financing_intent_status', 'agent', 'created_at']
    search_fields = ['lead_id', 'contact_name', 'contact_phone', 'contact_email', 'organisation_name']
    list_editable = ['status', 'financing_intent_status']
    readonly_fields = ['lead_id', 'commission_earned', 'closed_date', 'created_at', 'updated_at']
    raw_id_fields = ['agent', 'device', 'employer']
    
    fieldsets = (
        ('Lead Information', {
            'fields': ('lead_id', 'agent', 'customer_type')
        }),
        ('Organisation Details', {
            'fields': ('organisation_name', 'number_of_employees', 'employer', 'employer_name'),
            'classes': ('collapse',)
        }),
        ('Contact Details', {
            'fields': ('contact_name', 'contact_phone', 'contact_email', 'contact_position', 'contact_national_id')
        }),
        ('Device Selection', {
            'fields': ('device', 'device_quantity')
        }),
        ('Financing Intent', {
            'fields': ('financing_type', 'financing_intent_status', 'financing_submitted_at')
        }),
        ('Lead Status', {
            'fields': ('status', 'notes', 'products_interested')
        }),
        ('Deal Information', {
            'fields': ('deal_value', 'commission_earned', 'closed_date')
        }),
        ('Timestamps', {
            'fields': ('created_at', 'updated_at'),
            'classes': ('collapse',)
        }),
    )


class AgentTransactionInline(admin.TabularInline):
    model = AgentTransaction
    extra = 0
    readonly_fields = ['transaction_id', 'transaction_type', 'amount', 'description', 'status', 'created_at']
    can_delete = False
    
    def has_add_permission(self, request, obj=None):
        return False


@admin.register(AgentWallet)
class AgentWalletAdmin(admin.ModelAdmin):
    list_display = ['agent', 'total_earnings', 'total_fees_deducted', 'available_balance', 'admin_fee_applied_this_cycle', 'next_settlement_date']
    list_filter = ['admin_fee_applied_this_cycle']
    search_fields = ['agent__agent_id', 'agent__full_name']
    readonly_fields = ['total_earnings', 'total_fees_deducted', 'total_withdrawn', 'available_balance', 'pending_balance']
    inlines = [AgentTransactionInline]
    
    fieldsets = (
        ('Agent', {
            'fields': ('agent',)
        }),
        ('Balances', {
            'fields': ('total_earnings', 'total_fees_deducted', 'total_withdrawn', 'available_balance', 'pending_balance')
        }),
        ('Settlement Cycle', {
            'fields': ('current_cycle_start', 'current_cycle_end', 'next_settlement_date')
        }),
        ('Admin Fee', {
            'fields': ('admin_fee_applied_this_cycle', 'last_admin_fee_date')
        }),
    )


@admin.register(AgentTransaction)
class AgentTransactionAdmin(admin.ModelAdmin):
    list_display = ['transaction_id', 'wallet', 'transaction_type', 'amount', 'description', 'status', 'settlement_cycle', 'created_at']
    list_filter = ['transaction_type', 'status', 'settlement_cycle', 'created_at']
    search_fields = ['transaction_id', 'wallet__agent__agent_id', 'description']
    readonly_fields = ['transaction_id', 'created_at', 'updated_at']
    raw_id_fields = ['wallet', 'lead']
    
    fieldsets = (
        ('Transaction Details', {
            'fields': ('transaction_id', 'wallet', 'transaction_type', 'amount', 'description', 'status')
        }),
        ('References', {
            'fields': ('lead', 'settlement_cycle')
        }),
        ('Timestamps', {
            'fields': ('created_at', 'updated_at'),
            'classes': ('collapse',)
        }),
    )


@admin.register(AgentActivityLog)
class AgentActivityLogAdmin(admin.ModelAdmin):
    list_display = ['agent', 'action', 'description_short', 'lead', 'ip_address', 'created_at']
    list_filter = ['action', 'created_at']
    search_fields = ['agent__agent_id', 'agent__full_name', 'description']
    readonly_fields = ['agent', 'action', 'description', 'lead', 'ip_address', 'user_agent', 'created_at']
    
    def description_short(self, obj):
        return obj.description[:50] + '...' if len(obj.description) > 50 else obj.description
    description_short.short_description = "Description"
    
    def has_add_permission(self, request):
        return False
    
    def has_change_permission(self, request, obj=None):
        return False


@admin.register(AdminFeeConfig)
class AdminFeeConfigAdmin(admin.ModelAdmin):
    list_display = ['fee_amount', 'deduction_cadence', 'is_active', 'updated_at']
    list_editable = ['is_active']
    
    fieldsets = (
        ('Fee Settings', {
            'fields': ('fee_amount', 'deduction_cadence', 'is_active')
        }),
        ('Disclosure', {
            'fields': ('disclosure_text',),
            'description': 'This text is shown to agents during onboarding'
        }),
    )


# =============================================================================
#                    TEP HIERARCHY ADMIN
# =============================================================================

from .models import (
    TepUser, AgentInviteLink, KYCSubmission, TepActivityLog,
    TepWallet, TepLead, AgentEscalation
)


@admin.register(TepUser)
class TepUserAdmin(admin.ModelAdmin):
    list_display = ['tep_id', 'full_name', 'role', 'status', 'parent_tep_id', 'root_tep_id', 'created_at']
    list_filter = ['role', 'status', 'is_agency', 'created_at']
    search_fields = ['tep_id', 'full_name', 'email', 'phone', 'parent_tep_id', 'root_tep_id']
    readonly_fields = ['tep_id', 'parent_tep_id', 'root_tep_id', 'created_at', 'updated_at']
    raw_id_fields = ['user', 'kyc_approved_by']
    ordering = ['-created_at']
    
    fieldsets = (
        ('TEP Identity', {
            'fields': ('tep_id', 'user', 'role', 'status')
        }),
        ('Hierarchy', {
            'fields': ('parent_tep_id', 'root_tep_id'),
            'description': 'Attribution is immutable after creation'
        }),
        ('Personal Information', {
            'fields': ('full_name', 'email', 'phone')
        }),
        ('KYC Documents', {
            'fields': ('passport_photo', 'national_id_number', 'national_id_front', 'national_id_back'),
            'classes': ('collapse',)
        }),
        ('Agency Info (For CMs)', {
            'fields': ('is_agency', 'agency_name', 'agency_registration_number'),
            'classes': ('collapse',)
        }),
        ('Team Leader Settings', {
            'fields': ('max_agents',),
            'classes': ('collapse',)
        }),
        ('KYC Status', {
            'fields': ('kyc_submitted_at', 'kyc_approved_at', 'kyc_approved_by', 'kyc_rejection_reason'),
            'classes': ('collapse',)
        }),
        ('Timestamps', {
            'fields': ('created_at', 'updated_at'),
            'classes': ('collapse',)
        }),
    )
    
    def get_queryset(self, request):
        return super().get_queryset(request).select_related('user', 'kyc_approved_by')


@admin.register(AgentInviteLink)
class AgentInviteLinkAdmin(admin.ModelAdmin):
    list_display = ['invite_code_short', 'team_leader_tep_id', 'status', 'is_valid_display', 'expires_at', 'created_at']
    list_filter = ['status', 'created_at', 'expires_at']
    search_fields = ['invite_code', 'team_leader_tep_id', 'community_manager_tep_id']
    readonly_fields = ['invite_code', 'team_leader_tep_id', 'community_manager_tep_id', 'used_at', 'created_at']
    raw_id_fields = ['team_leader', 'used_by']
    ordering = ['-created_at']
    
    def invite_code_short(self, obj):
        return f"{obj.invite_code[:12]}..."
    invite_code_short.short_description = "Invite Code"
    
    def is_valid_display(self, obj):
        return "✓" if obj.is_valid else "✗"
    is_valid_display.short_description = "Valid"
    
    fieldsets = (
        ('Invite Link', {
            'fields': ('invite_code', 'status', 'expires_at')
        }),
        ('Attribution', {
            'fields': ('team_leader', 'team_leader_tep_id', 'community_manager_tep_id'),
        }),
        ('Usage', {
            'fields': ('used_by', 'used_at'),
            'classes': ('collapse',)
        }),
        ('Timestamps', {
            'fields': ('created_at',),
            'classes': ('collapse',)
        }),
    )


@admin.register(KYCSubmission)
class KYCSubmissionAdmin(admin.ModelAdmin):
    list_display = ['submission_id', 'full_name', 'submission_type', 'status', 'approver_tep_id', 'submitted_at']
    list_filter = ['submission_type', 'status', 'submitted_at']
    search_fields = ['submission_id', 'full_name', 'email', 'phone', 'parent_tep_id', 'approver_tep_id']
    readonly_fields = ['submission_id', 'submitted_at', 'updated_at']
    raw_id_fields = ['invite_link', 'reviewed_by', 'created_tep_user']
    ordering = ['-submitted_at']
    
    fieldsets = (
        ('Submission', {
            'fields': ('submission_id', 'submission_type', 'status')
        }),
        ('Applicant Information', {
            'fields': ('full_name', 'email', 'phone')
        }),
        ('KYC Documents', {
            'fields': ('passport_photo', 'national_id_number', 'national_id_front', 'national_id_back'),
        }),
        ('Attribution', {
            'fields': ('invite_link', 'parent_tep_id', 'approver_tep_id'),
        }),
        ('Review', {
            'fields': ('reviewed_by', 'reviewed_at', 'rejection_reason', 'resubmission_notes'),
            'classes': ('collapse',)
        }),
        ('Result', {
            'fields': ('created_tep_user',),
            'classes': ('collapse',)
        }),
        ('Timestamps', {
            'fields': ('submitted_at', 'updated_at'),
            'classes': ('collapse',)
        }),
    )
    
    actions = ['approve_selected', 'reject_selected']
    
    def approve_selected(self, request, queryset):
        # Get the admin user's TEP profile (if exists)
        reviewer = getattr(request.user, 'tep_profile', None)
        if not reviewer:
            self.message_user(request, "You need a TEP profile to approve KYC submissions", messages.ERROR)
            return
        
        approved = 0
        for submission in queryset.filter(status='pending'):
            try:
                submission.approve(reviewer)
                approved += 1
            except Exception as e:
                self.message_user(request, f"Error approving {submission.submission_id}: {str(e)}", messages.ERROR)
        
        self.message_user(request, f"Approved {approved} KYC submission(s)")
    approve_selected.short_description = "Approve selected KYC submissions"


@admin.register(TepActivityLog)
class TepActivityLogAdmin(admin.ModelAdmin):
    list_display = ['actor_tep_id', 'action', 'description_short', 'affected_tep_id', 'ip_address', 'created_at']
    list_filter = ['action', 'actor_role', 'created_at']
    search_fields = ['actor_tep_id', 'affected_tep_id', 'description']
    readonly_fields = ['actor_tep_id', 'actor_role', 'affected_tep_id', 'action', 'description', 
                       'metadata', 'ip_address', 'user_agent', 'created_at']
    ordering = ['-created_at']
    
    def description_short(self, obj):
        return obj.description[:60] + '...' if len(obj.description) > 60 else obj.description
    description_short.short_description = "Description"
    
    def has_add_permission(self, request):
        return False
    
    def has_change_permission(self, request, obj=None):
        return False
    
    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(TepWallet)
class TepWalletAdmin(admin.ModelAdmin):
    list_display = ['tep_user', 'total_earnings', 'available_balance', 'pending_balance', 'updated_at']
    list_filter = ['created_at']
    search_fields = ['tep_user__tep_id', 'tep_user__full_name']
    readonly_fields = ['tep_user', 'created_at', 'updated_at']
    raw_id_fields = ['tep_user']
    
    fieldsets = (
        ('Owner', {
            'fields': ('tep_user',)
        }),
        ('Balances', {
            'fields': ('total_earnings', 'total_fees_deducted', 'total_withdrawn', 
                      'available_balance', 'pending_balance')
        }),
        ('Settlement', {
            'fields': ('current_cycle_start', 'current_cycle_end', 'next_settlement_date',
                      'admin_fee_applied_this_cycle', 'last_admin_fee_date'),
            'classes': ('collapse',)
        }),
        ('Timestamps', {
            'fields': ('created_at', 'updated_at'),
            'classes': ('collapse',)
        }),
    )


@admin.register(TepLead)
class TepLeadAdmin(admin.ModelAdmin):
    list_display = ['lead_id', 'contact_name', 'customer_type', 'status', 'agent_tep_id', 
                    'deal_value', 'created_at']
    list_filter = ['customer_type', 'status', 'financing_type', 'created_at']
    search_fields = ['lead_id', 'contact_name', 'contact_phone', 'contact_email',
                    'agent_tep_id', 'team_leader_tep_id', 'community_manager_tep_id']
    readonly_fields = ['lead_id', 'created_at', 'updated_at']
    raw_id_fields = ['employer', 'device']
    ordering = ['-created_at']
    
    fieldsets = (
        ('Lead Info', {
            'fields': ('lead_id', 'customer_type', 'status')
        }),
        ('TEP Attribution', {
            'fields': ('agent_tep_id', 'team_leader_tep_id', 'community_manager_tep_id'),
            'description': 'Attribution via TEP IDs - Immutable'
        }),
        ('Customer Details', {
            'fields': ('organisation_name', 'number_of_employees', 'employer', 'employer_name')
        }),
        ('Contact', {
            'fields': ('contact_name', 'contact_phone', 'contact_email', 
                      'contact_position', 'contact_national_id')
        }),
        ('Product', {
            'fields': ('device', 'device_quantity', 'financing_type')
        }),
        ('Deal', {
            'fields': ('deal_value', 'commission_earned', 'closed_date', 'notes'),
            'classes': ('collapse',)
        }),
        ('Timestamps', {
            'fields': ('created_at', 'updated_at'),
            'classes': ('collapse',)
        }),
    )


@admin.register(AgentEscalation)
class AgentEscalationAdmin(admin.ModelAdmin):
    list_display = ['escalation_id', 'subject', 'priority', 'status', 'raised_by_tep_id', 
                    'assigned_to_tep_id', 'created_at']
    list_filter = ['priority', 'status', 'created_at']
    search_fields = ['escalation_id', 'subject', 'description', 'raised_by_tep_id', 
                    'agent_tep_id', 'assigned_to_tep_id']
    readonly_fields = ['escalation_id', 'created_at', 'updated_at']
    ordering = ['-created_at']
    
    fieldsets = (
        ('Escalation', {
            'fields': ('escalation_id', 'subject', 'description', 'priority', 'status')
        }),
        ('Parties', {
            'fields': ('raised_by_tep_id', 'agent_tep_id', 'assigned_to_tep_id'),
        }),
        ('Resolution', {
            'fields': ('resolution_notes', 'resolved_at'),
            'classes': ('collapse',)
        }),
        ('Timestamps', {
            'fields': ('created_at', 'updated_at'),
            'classes': ('collapse',)
        }),
    )
