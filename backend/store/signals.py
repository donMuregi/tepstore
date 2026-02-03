"""
Cache invalidation signals.
Automatically clears relevant cache when models are updated.
"""

import logging
from django.db.models.signals import post_save, post_delete
from django.dispatch import receiver
from django.core.cache import cache

from .models import (
    Product, Category, Brand, HeroSlide, Employer, Bank,
    EducationBoard, ClassroomPackage, EducationTablet, TabletSoftware,
    EnterpriseBundle, DLightDevice, Policy, School
)

logger = logging.getLogger(__name__)


def clear_cache_pattern(pattern):
    """
    Clear all cache keys matching a pattern.
    For file-based cache, we clear all cache as pattern matching isn't supported.
    """
    try:
        cache.clear()
        logger.info(f"Cache cleared (triggered by: {pattern})")
    except Exception as e:
        logger.error(f"Failed to clear cache: {e}")


# ============ PRODUCT CACHE INVALIDATION ============

@receiver([post_save, post_delete], sender=Product)
def invalidate_product_cache(sender, instance, **kwargs):
    """Clear product cache when a product is created, updated, or deleted"""
    clear_cache_pattern('products')


@receiver([post_save, post_delete], sender=Category)
def invalidate_category_cache(sender, instance, **kwargs):
    """Clear category cache when a category is modified"""
    clear_cache_pattern('categories')


@receiver([post_save, post_delete], sender=Brand)
def invalidate_brand_cache(sender, instance, **kwargs):
    """Clear brand cache when a brand is modified"""
    clear_cache_pattern('brands')


# ============ HOMEPAGE CACHE INVALIDATION ============

@receiver([post_save, post_delete], sender=HeroSlide)
def invalidate_hero_cache(sender, instance, **kwargs):
    """Clear hero slides cache when slides are modified"""
    clear_cache_pattern('hero_slides')


# ============ REFERENCE DATA CACHE INVALIDATION ============

@receiver([post_save, post_delete], sender=Employer)
def invalidate_employer_cache(sender, instance, **kwargs):
    """Clear employer cache when employers are modified"""
    clear_cache_pattern('employers')


@receiver([post_save, post_delete], sender=Bank)
def invalidate_bank_cache(sender, instance, **kwargs):
    """Clear bank cache when banks are modified"""
    clear_cache_pattern('banks')


@receiver([post_save, post_delete], sender=School)
def invalidate_school_cache(sender, instance, **kwargs):
    """Clear school cache when schools are modified"""
    clear_cache_pattern('schools')


@receiver([post_save, post_delete], sender=Policy)
def invalidate_policy_cache(sender, instance, **kwargs):
    """Clear policy cache when policies are modified"""
    clear_cache_pattern('policies')


# ============ EDUCATION CACHE INVALIDATION ============

@receiver([post_save, post_delete], sender=EducationBoard)
def invalidate_education_board_cache(sender, instance, **kwargs):
    """Clear education board cache when boards are modified"""
    clear_cache_pattern('education_boards')


@receiver([post_save, post_delete], sender=ClassroomPackage)
def invalidate_classroom_package_cache(sender, instance, **kwargs):
    """Clear classroom package cache when packages are modified"""
    clear_cache_pattern('education_boards')


@receiver([post_save, post_delete], sender=EducationTablet)
def invalidate_tablet_cache(sender, instance, **kwargs):
    """Clear tablet cache when tablets are modified"""
    clear_cache_pattern('tablets')


@receiver([post_save, post_delete], sender=TabletSoftware)
def invalidate_software_cache(sender, instance, **kwargs):
    """Clear software cache when software is modified"""
    clear_cache_pattern('tablets')


@receiver([post_save, post_delete], sender=DLightDevice)
def invalidate_dlight_cache(sender, instance, **kwargs):
    """Clear D.Light device cache when devices are modified"""
    clear_cache_pattern('tablets')


# ============ ENTERPRISE CACHE INVALIDATION ============

@receiver([post_save, post_delete], sender=EnterpriseBundle)
def invalidate_bundle_cache(sender, instance, **kwargs):
    """Clear enterprise bundle cache when bundles are modified"""
    clear_cache_pattern('bundles')
