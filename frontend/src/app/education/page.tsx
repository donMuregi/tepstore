'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { educationAPI, EducationBoard, EducationTablet } from '@/lib/api';
import { 
  UserIcon,
  BuildingLibraryIcon,
  ArrowRightIcon,
  ArrowLeftIcon,
  DeviceTabletIcon,
  TvIcon,
} from '@heroicons/react/24/outline';

// Profile types for education
const profileTypes = [
  { 
    id: 'parent', 
    name: 'Parent / Guardian', 
    description: 'Get a tablet for your child\'s education',
    icon: UserIcon 
  },
  { 
    id: 'school', 
    name: 'School / Institution', 
    description: 'Equip your classrooms with smart technology',
    icon: BuildingLibraryIcon 
  },
];

export default function EducationPage() {
  const [currentStep, setCurrentStep] = useState(1);
  const [profileType, setProfileType] = useState<string | null>(null);
  const [tablets, setTablets] = useState<EducationTablet[]>([]);
  const [boards, setBoards] = useState<EducationBoard[]>([]);
  const [loading, setLoading] = useState(false);

  // Load products when profile type is selected
  useEffect(() => {
    if (profileType) {
      const fetchProducts = async () => {
        setLoading(true);
        try {
          const [tabletsRes, boardsRes] = await Promise.all([
            educationAPI.getTablets(),
            educationAPI.getBoards(),
          ]);
          setTablets(tabletsRes.results || []);
          setBoards(boardsRes.results || []);
        } catch (error) {
          console.error('Error fetching products:', error);
        } finally {
          setLoading(false);
        }
      };
      fetchProducts();
    }
  }, [profileType]);

  const formatPrice = (price: string) => {
    return new Intl.NumberFormat('en-KE', {
      style: 'currency',
      currency: 'KES',
      minimumFractionDigits: 0,
    }).format(parseFloat(price));
  };

  // Handle profile selection
  const handleProfileSelect = (type: string) => {
    setProfileType(type);
    setCurrentStep(2);
  };

  // Render Banner
  const renderBanner = () => (
    <section className="bg-gradient-to-br from-orange-500 via-orange-600 to-red-600 text-white py-16 lg:py-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto">
          <h1 className="text-4xl md:text-5xl font-bold mb-6">
            Empowering Education Through Technology
          </h1>
          <p className="text-xl text-orange-100 mb-4">
            Transform learning with our range of educational tablets and interactive classroom solutions.
          </p>
          <div className="flex flex-wrap justify-center gap-4 mt-8">
            <div className="bg-white/20 backdrop-blur-sm rounded-xl px-6 py-3">
              <DeviceTabletIcon className="w-8 h-8 mx-auto mb-2" />
              <span className="text-sm font-medium">Student Tablets</span>
            </div>
            <div className="bg-white/20 backdrop-blur-sm rounded-xl px-6 py-3">
              <TvIcon className="w-8 h-8 mx-auto mb-2" />
              <span className="text-sm font-medium">Interactive Screens</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );

  // Render Step 1: Profile Selection
  const renderProfileSelection = () => (
    <div className="max-w-3xl mx-auto py-12 px-4">
      <div className="text-center mb-12">
        <h2 className="text-3xl font-bold text-gray-900 mb-4">
          Who are you?
        </h2>
        <p className="text-lg text-gray-600">
          Select your profile to see the right products and financing options
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        {profileTypes.map((type) => (
          <button
            key={type.id}
            onClick={() => handleProfileSelect(type.id)}
            className="group bg-white rounded-2xl p-8 border-2 border-gray-100 hover:border-orange-500 hover:shadow-xl transition-all text-left"
          >
            <div className="flex flex-col items-center text-center">
              <div className="w-20 h-20 bg-orange-50 rounded-2xl flex items-center justify-center group-hover:bg-orange-100 transition-colors mb-4">
                <type.icon className="w-10 h-10 text-orange-600" />
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-2">{type.name}</h3>
              <p className="text-gray-600 mb-4">{type.description}</p>
              <span className="inline-flex items-center gap-2 text-orange-600 font-medium group-hover:gap-3 transition-all">
                Continue <ArrowRightIcon className="w-4 h-4" />
              </span>
            </div>
          </button>
        ))}
      </div>
    </div>
  );

  // Render Product Catalogue
  const renderCatalogue = () => (
    <div className="py-12 px-4">
      <div className="max-w-7xl mx-auto">
        {/* Back Button */}
        <button 
          onClick={() => { setCurrentStep(1); setProfileType(null); }}
          className="inline-flex items-center gap-2 text-gray-600 hover:text-orange-600 mb-8 transition-colors"
        >
          <ArrowLeftIcon className="w-4 h-4" />
          Back to Profile Selection
        </button>

        {/* Profile Badge */}
        <div className="text-center mb-8">
          <span className="inline-flex items-center gap-2 bg-orange-50 text-orange-700 px-4 py-2 rounded-full text-sm font-medium">
            {profileType === 'parent' ? <UserIcon className="w-4 h-4" /> : <BuildingLibraryIcon className="w-4 h-4" />}
            {profileType === 'parent' ? 'Parent / Guardian' : 'School / Institution'}
          </span>
        </div>

        {loading ? (
          <div className="flex justify-center py-20">
            <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-orange-600"></div>
          </div>
        ) : (
          <>
            {/* Tablets Section - Always shown */}
            <section className="mb-12">
              <div className="flex items-center gap-3 mb-6">
                <DeviceTabletIcon className="w-8 h-8 text-orange-600" />
                <h2 className="text-2xl font-bold text-gray-900">Educational Tablets</h2>
              </div>
              
              {tablets.length === 0 ? (
                <div className="bg-white rounded-2xl p-8 text-center">
                  <DeviceTabletIcon className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                  <p className="text-gray-500">No tablets available at the moment</p>
                </div>
              ) : (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                  {tablets.map((tablet) => (
                    <Link
                      key={tablet.id}
                      href={`/education/product/${tablet.slug}?type=tablet`}
                      className="group bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-xl transition-all border border-gray-100 hover:border-orange-200"
                    >
                      <div className="aspect-square relative bg-gradient-to-br from-orange-50 to-red-50 flex items-center justify-center overflow-hidden">
                        {tablet.image ? (
                          <Image
                            src={tablet.image}
                            alt={tablet.name}
                            fill
                            className="object-contain p-4 group-hover:scale-105 transition-transform"
                          />
                        ) : (
                          <DeviceTabletIcon className="w-24 h-24 text-orange-200" />
                        )}
                      </div>
                      <div className="p-4">
                        <p className="text-xs text-orange-600 font-medium mb-1">{tablet.brand}</p>
                        <h3 className="font-semibold text-gray-900 mb-2 group-hover:text-orange-600 transition-colors line-clamp-2">
                          {tablet.name}
                        </h3>
                        <p className="text-sm text-gray-500 mb-3">{tablet.size}</p>
                        <div className="flex items-center justify-between">
                          <span className="text-lg font-bold text-gray-900">{formatPrice(tablet.price)}</span>
                          <span className="text-orange-600 text-sm font-medium group-hover:translate-x-1 transition-transform">
                            View →
                          </span>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </section>

            {/* Interactive Screens - Only for Schools */}
            {profileType === 'school' && (
              <section>
                <div className="flex items-center gap-3 mb-6">
                  <TvIcon className="w-8 h-8 text-orange-600" />
                  <h2 className="text-2xl font-bold text-gray-900">Interactive Screens & Smart Boards</h2>
                </div>
                
                {boards.length === 0 ? (
                  <div className="bg-white rounded-2xl p-8 text-center">
                    <TvIcon className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                    <p className="text-gray-500">No interactive screens available at the moment</p>
                  </div>
                ) : (
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {boards.map((board) => (
                      <Link
                        key={board.id}
                        href={`/education/product/${board.slug}?type=board`}
                        className="group bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-xl transition-all border border-gray-100 hover:border-orange-200"
                      >
                        <div className="aspect-video relative bg-gradient-to-br from-orange-50 to-red-50 flex items-center justify-center overflow-hidden">
                          {board.image ? (
                            <Image
                              src={board.image}
                              alt={board.name}
                              fill
                              className="object-contain p-4 group-hover:scale-105 transition-transform"
                            />
                          ) : (
                            <TvIcon className="w-24 h-24 text-orange-200" />
                          )}
                        </div>
                        <div className="p-4">
                          <h3 className="font-semibold text-gray-900 mb-2 group-hover:text-orange-600 transition-colors line-clamp-2">
                            {board.name}
                          </h3>
                          <p className="text-sm text-gray-500 mb-3 line-clamp-2">{board.description}</p>
                          <div className="flex items-center justify-between">
                            <span className="text-lg font-bold text-gray-900">{formatPrice(board.price)}</span>
                            <span className="text-orange-600 text-sm font-medium group-hover:translate-x-1 transition-transform">
                              View →
                            </span>
                          </div>
                          {board.installation_included && (
                            <p className="text-xs text-green-600 mt-2">✓ Installation included</p>
                          )}
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );

  return (
    <div className="bg-gray-50 min-h-screen">
      {/* Banner - Always visible */}
      {renderBanner()}

      {/* Step Content */}
      {currentStep === 1 && renderProfileSelection()}
      {currentStep === 2 && renderCatalogue()}
    </div>
  );
}
