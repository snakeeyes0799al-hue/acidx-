import { useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  BrainCircuit,
  CalendarDays,
  Calculator,
  Command,
  Compass,
  Contact,
  DollarSign,
  Eye,
  FileText,
  Film,
  Filter,
  Flag,
  FlaskConical,
  Gauge,
  Globe,
  Headphones,
  HeartHandshake,
  Image as ImageIcon,
  Layers,
  LayoutDashboard,
  Link2,
  Lock,
  LogOut,
  Mail,
  Megaphone,
  Menu,
  MessageSquareText,
  PackageCheck,
  Palette,
  Plug,
  Repeat,
  Rocket,
  Search,
  Share2,
  ShieldCheck,
  Shirt,
  Sparkles,
  TrendingUp,
  UserCheck,
  Users,
  Workflow,
  X,
} from 'lucide-react';
import AdFatigueDetectorView from './components/acidmart/AdFatigueDetectorView';
import AttributionIntelView from './components/acidmart/AttributionIntelView';
import AudienceIntelligenceView from './components/acidmart/AudienceIntelligenceView';
import AutomatedWorkflowsView from './components/acidmart/AutomatedWorkflowsView';
import BrandCheckerView from './components/acidmart/BrandCheckerView';
import BrandKitView from './components/acidmart/BrandKitView';
import BusinessCommandCentreView from './components/acidmart/BusinessCommandCentreView';
import BusinessGrowthIntelView from './components/acidmart/BusinessGrowthIntelView';
import CalculatorAnalyticsView from './components/acidmart/CalculatorAnalyticsView';
import CalendarAndProjectsView from './components/acidmart/CalendarAndProjectsView';
import CampaignsAndTrackerView from './components/acidmart/CampaignsAndTrackerView';
import CollectionLaunchManagerView from './components/acidmart/CollectionLaunchManagerView';
import CompetitorIntelView from './components/acidmart/CompetitorIntelView';
import ContentFactoryView from './components/acidmart/ContentFactoryView';
import CopywriterView from './components/acidmart/CopywriterView';
import CreativeAutopilotView from './components/acidmart/CreativeAutopilotView';
import CreativeTestingLabView from './components/acidmart/CreativeTestingLabView';
import CustomerCrmView from './components/acidmart/CustomerCrmView';
import CustomerReviewIntelView from './components/acidmart/CustomerReviewIntelView';
import CustomerSupportView from './components/acidmart/CustomerSupportView';
import DashboardView from './components/acidmart/DashboardView';
import EmailMarketingView from './components/acidmart/EmailMarketingView';
import HookAndCtaView from './components/acidmart/HookAndCtaView';
import ImageAdCreatorView from './components/acidmart/ImageAdCreatorView';
import InfluencerManagerView from './components/acidmart/InfluencerManagerView';
import IntegrationsCentreView from './components/acidmart/IntegrationsCentreView';
import LandingPageOptimiserView from './components/acidmart/LandingPageOptimiserView';
import LaunchSimulatorView from './components/acidmart/LaunchSimulatorView';
import MarketingStrategistView from './components/acidmart/MarketingStrategistView';
import MockupStudioView from './components/acidmart/MockupStudioView';
import OfferPricingLabView from './components/acidmart/OfferPricingLabView';
import OrderManagementView from './components/acidmart/OrderManagementView';
import ProductLibraryView from './components/acidmart/ProductLibraryView';
import RetentionEngineView from './components/acidmart/RetentionEngineView';
import RetargetingPlannerView from './components/acidmart/RetargetingPlannerView';
import RevenueForecastingView from './components/acidmart/RevenueForecastingView';
import SalesFunnelView from './components/acidmart/SalesFunnelView';
import SeoIntelligenceView from './components/acidmart/SeoIntelligenceView';
import TrendRadarView from './components/acidmart/TrendRadarView';
import VideoAdCreatorView from './components/acidmart/VideoAdCreatorView';
import { api, onApiUnauthorized, setApiAuthToken } from './services/api';
import type { BrandKit, Product, StudioModuleId } from './types/acidmart';

interface NavGroup {
  group: string;
  items: Array<{
    id: StudioModuleId;
    label: string;
    icon: typeof LayoutDashboard;
  }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    group: 'Command',
    items: [
      { id: 'command-centre', label: 'Business Command Centre', icon: Command },
      { id: 'dashboard', label: 'Overview Dashboard', icon: LayoutDashboard },
      { id: 'products', label: 'Product Library', icon: Shirt },
      { id: 'brand-kit', label: 'Brand Kit & UTM', icon: Palette },
    ],
  },
  {
    group: 'Production Studios',
    items: [
      { id: 'creative-autopilot', label: 'Creative Autopilot', icon: Sparkles },
      { id: 'copywriter', label: 'Ad Copywriter', icon: FileText },
      { id: 'image-studio', label: 'Image Ad Creator', icon: ImageIcon },
      { id: 'video-studio', label: 'Video Ad Creator', icon: Film },
      { id: 'mockup-studio', label: 'Mockup Studio', icon: Layers },
      { id: 'content-factory', label: 'Content Factory', icon: Share2 },
    ],
  },
  {
    group: 'Research & Intelligence',
    items: [
      { id: 'audience-intel', label: 'Audience Intelligence', icon: Users },
      { id: 'landing-page', label: 'Landing Page Optimiser', icon: Globe },
      { id: 'review-intel', label: 'Review Intelligence', icon: MessageSquareText },
      { id: 'seo-intel', label: 'SEO & Keywords', icon: Search },
      { id: 'trend-radar', label: 'Trend Radar', icon: Compass },
      { id: 'competitor-intel', label: 'Competitor Intel', icon: Eye },
      { id: 'marketing-strategist', label: 'ACID Strategist', icon: BrainCircuit },
    ],
  },
  {
    group: 'Testing & Quality',
    items: [
      { id: 'creative-lab', label: 'Creative Testing Lab', icon: FlaskConical },
      { id: 'ad-fatigue', label: 'Ad Fatigue Detector', icon: Activity },
      { id: 'hook-cta', label: 'Hook & CTA Optimiser', icon: Gauge },
      { id: 'brand-checker', label: 'Brand Checker', icon: ShieldCheck },
    ],
  },
  {
    group: 'Campaigns, Funnel & Finance',
    items: [
      { id: 'campaigns-ab', label: 'Campaigns & A/B Tests', icon: Megaphone },
      { id: 'attribution', label: 'Attribution & UTM', icon: Link2 },
      { id: 'influencers', label: 'Influencer Collabs', icon: UserCheck },
      { id: 'retargeting', label: 'Retargeting Planner', icon: Repeat },
      { id: 'sales-funnel', label: 'Sales Funnel', icon: Filter },
      { id: 'pricing-lab', label: 'Offer & Pricing Lab', icon: DollarSign },
      { id: 'calculator-analytics', label: 'Profit & Reports', icon: BarChart3 },
      { id: 'revenue-forecasting', label: 'Revenue Forecasting', icon: Calculator },
      { id: 'launch-simulator', label: 'Launch Simulator', icon: Rocket },
      { id: 'calendar-projects', label: 'Calendar & Projects', icon: CalendarDays },
    ],
  },
  {
    group: 'Growth & Operations',
    items: [
      { id: 'orders', label: 'Order Management', icon: PackageCheck },
      { id: 'crm', label: 'Customer CRM', icon: Contact },
      { id: 'retention', label: 'Retention Engine', icon: HeartHandshake },
      { id: 'email-studio', label: 'Email Marketing', icon: Mail },
      { id: 'workflows', label: 'Auto Workflows', icon: Workflow },
      { id: 'launch-manager', label: 'Launch Manager', icon: Flag },
      { id: 'support-desk', label: 'Customer Support', icon: Headphones },
      { id: 'growth-intel', label: 'Growth Intelligence', icon: TrendingUp },
      { id: 'integrations', label: 'Integrations & Backup', icon: Plug },
    ],
  },
];

interface AuthStatusResponse {
  auth_required: boolean;
  mode: 'env_passcode' | 'claimed_admin' | 'needs_setup';
  authenticated: boolean;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<StudioModuleId>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [brandKit, setBrandKit] = useState<BrandKit | null>(null);
  const [loadError, setLoadError] = useState('');

  const [authChecking, setAuthChecking] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [authMode, setAuthMode] = useState<'env_passcode' | 'claimed_admin' | 'needs_setup'>('claimed_admin');
  const [passcodeInput, setPasscodeInput] = useState('');
  const [confirmPasscodeInput, setConfirmPasscodeInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  const refreshCoreData = async () => {
    try {
      const [prods, kit] = await Promise.all([
        api.get<Product[]>('/api/products'),
        api.get<BrandKit>('/api/brand-kit'),
      ]);
      setProducts(prods);
      setBrandKit(kit);
      setLoadError('');
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to reach studio API.');
    }
  };

  const checkAuthStatus = async () => {
    setAuthChecking(true);
    try {
      const status = await api.get<AuthStatusResponse>('/api/auth/status');
      setAuthMode(status.mode);
      setAuthenticated(status.authenticated);
      if (status.authenticated) {
        await refreshCoreData();
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to reach studio auth service.');
    } finally {
      setAuthChecking(false);
    }
  };

  useEffect(() => {
    onApiUnauthorized(() => {
      setApiAuthToken('');
      setAuthenticated(false);
      setPasscodeInput('');
      setConfirmPasscodeInput('');
      void api
        .get<AuthStatusResponse>('/api/auth/status')
        .then((s) => setAuthMode(s.mode))
        .catch(() => {});
    });
    void checkAuthStatus();
    return () => onApiUnauthorized(null);
  }, []);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (authMode === 'needs_setup') {
      if (passcodeInput.length < 6) {
        setAuthError('Choose an admin passcode with at least 6 characters.');
        return;
      }
      if (passcodeInput !== confirmPasscodeInput) {
        setAuthError('Passcodes do not match.');
        return;
      }
    }
    setAuthBusy(true);
    try {
      const endpoint = authMode === 'needs_setup' ? '/api/auth/claim' : '/api/auth/login';
      const res = await api.post<{ token: string; mode: 'env_passcode' | 'claimed_admin' }>(endpoint, {
        passcode: passcodeInput,
      });
      setApiAuthToken(res.token);
      setAuthMode(res.mode);
      setAuthenticated(true);
      setPasscodeInput('');
      setConfirmPasscodeInput('');
      await refreshCoreData();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLockStudio = async () => {
    try {
      await api.post('/api/auth/logout', {});
    } catch {
      // Clear local session regardless
    }
    setApiAuthToken('');
    setAuthenticated(false);
    setPasscodeInput('');
    setConfirmPasscodeInput('');
    setAuthError('');
    void checkAuthStatus();
  };

  const handleSelectTab = (id: StudioModuleId) => {
    setActiveTab(id);
    setMobileMenuOpen(false);
  };

  if (authChecking) {
    return (
      <div className="min-h-screen bg-[#000000] text-[#FFFFFF] flex items-center justify-center p-6">
        <div className="bg-[#151515] border border-[#242424] rounded p-6 max-w-sm w-full text-center space-y-2">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#B6FF00]">ACIDMART AD STUDIO</p>
          <p className="text-sm text-[#888888]">Verifying studio session...</p>
        </div>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="min-h-screen bg-[#000000] text-[#FFFFFF] flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-[#151515] border border-[#2A2A2A] rounded p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-[#B6FF00] text-black flex items-center justify-center font-display font-extrabold text-sm rounded-sm shrink-0">
              AM
            </div>
            <div>
              <h1 className="font-display font-extrabold text-lg tracking-wide text-white">
                ACIDMART AD STUDIO
              </h1>
              <p className="font-mono text-[10px] tracking-[0.16em] text-[#B6FF00] uppercase">
                CREATE. PROMOTE. CONVERT.
              </p>
            </div>
          </div>

          <div className="bg-[#0B0B0B] border border-[#242424] rounded p-4 space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-mono uppercase text-[#B6FF00]">
              <Lock className="w-3.5 h-3.5" />
              {authMode === 'needs_setup' ? 'First-Run Admin Setup' : 'Studio Access Locked'}
            </div>
            <p className="text-xs text-[#CCCCCC] leading-relaxed">
              {authMode === 'needs_setup'
                ? 'Claim studio ownership by setting your private ACIDMART admin passcode (minimum 6 characters). Sessions stay in memory only and protect orders, CRM, exports, and backups.'
                : 'Enter your ACIDMART studio passcode to unlock orders, CRM, creatives, and campaign intelligence.'}
            </p>
          </div>

          {authError && (
            <div className="p-3 bg-[#1F1212] border border-[#5B2222] text-xs text-[#FCA5A5] rounded">
              {authError}
            </div>
          )}

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            <div>
              <label htmlFor="studio-passcode" className="block text-xs text-[#888888] mb-1.5">
                {authMode === 'needs_setup' ? 'Create Studio Admin Passcode' : 'Studio Passcode'}
              </label>
              <input
                id="studio-passcode"
                type="password"
                required
                autoFocus
                minLength={authMode === 'needs_setup' ? 6 : 1}
                value={passcodeInput}
                onChange={(e) => setPasscodeInput(e.target.value)}
                placeholder="Enter passcode..."
                className="w-full px-3 py-2.5 text-sm font-mono bg-[#0B0B0B] border border-[#2C2C2C] text-white rounded focus:border-[#B6FF00] focus:outline-none"
              />
            </div>

            {authMode === 'needs_setup' && (
              <div>
                <label htmlFor="studio-passcode-confirm" className="block text-xs text-[#888888] mb-1.5">
                  Confirm Admin Passcode
                </label>
                <input
                  id="studio-passcode-confirm"
                  type="password"
                  required
                  minLength={6}
                  value={confirmPasscodeInput}
                  onChange={(e) => setConfirmPasscodeInput(e.target.value)}
                  placeholder="Re-enter passcode..."
                  className="w-full px-3 py-2.5 text-sm font-mono bg-[#0B0B0B] border border-[#2C2C2C] text-white rounded focus:border-[#B6FF00] focus:outline-none"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={authBusy}
              className="w-full py-2.5 px-4 bg-[#B6FF00] text-black text-xs font-bold uppercase tracking-wider rounded hover:bg-[#c8ff3d] disabled:opacity-50 cursor-pointer"
            >
              {authBusy
                ? 'Verifying...'
                : authMode === 'needs_setup'
                ? 'Claim Studio & Unlock'
                : 'Unlock ACIDMART Studio'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#000000] text-[#FFFFFF] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-[#0A0A0A] border-r border-[#242424] z-30">
        <div className="px-5 py-5 border-b border-[#242424]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 bg-[#B6FF00] text-black flex items-center justify-center font-display font-extrabold text-sm rounded-sm shrink-0">
              AM
            </div>
            <div className="min-w-0">
              <p className="font-display font-extrabold text-sm tracking-wide text-white truncate">
                ACIDMART AD STUDIO
              </p>
              <p className="font-mono text-[10px] tracking-[0.14em] text-[#B6FF00] uppercase">
                CREATE. PROMOTE. CONVERT.
              </p>
            </div>
          </div>
        </div>

        <nav aria-label="Primary studio navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {NAV_GROUPS.map((grp) => (
            <div key={grp.group} className="space-y-1">
              <p className="px-2.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[#666666]">
                {grp.group}
              </p>
              {grp.items.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectTab(item.id)}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-2 text-xs font-medium rounded whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#B6FF00] text-black font-bold'
                        : 'text-[#CCCCCC] hover:bg-[#151515] hover:text-white'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-black' : 'text-[#888888]'}`} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="p-4 border-t border-[#242424] font-mono text-[11px] text-[#888888]">
          <p className="text-white truncate">{brandKit?.brand_name || 'ACIDMART'}</p>
          <p className="mt-0.5 tabular-nums">{products.length} Active Garments</p>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/80"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-full bg-[#0A0A0A] border-r border-[#242424] h-full flex flex-col z-10">
            <div className="px-4 py-4 border-b border-[#242424] flex items-center justify-between">
              <span className="font-display font-extrabold text-sm text-white">ACIDMART AD STUDIO</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation"
                className="p-1.5 text-[#888888] hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-4">
              {NAV_GROUPS.map((grp) => (
                <div key={grp.group} className="space-y-1">
                  <p className="px-2 font-mono text-[10px] uppercase text-[#666666]">{grp.group}</p>
                  {grp.items.map((item) => {
                    const Icon = item.icon;
                    const active = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectTab(item.id)}
                        className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs rounded whitespace-nowrap ${
                          active ? 'bg-[#B6FF00] text-black font-bold' : 'text-[#CCCCCC] hover:bg-[#151515]'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              ))}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-14 bg-[#000000]/95 backdrop-blur border-b border-[#242424] px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 bg-[#151515] border border-[#242424] rounded text-white"
            >
              <Menu className="w-4 h-4" />
            </button>
            <span className="font-mono text-xs text-[#888888] truncate">
              Brand Identity:{' '}
              <strong className="text-white">{brandKit?.brand_name || 'ACIDMART'}</strong> ·{' '}
              <span className="text-[#B6FF00]">{brandKit?.default_cta || 'SHOP NOW'}</span>
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleSelectTab('image-studio')}
              className="px-3 py-1.5 bg-[#151515] border border-[#2A2A2A] hover:border-[#B6FF00] text-xs font-mono text-white rounded whitespace-nowrap shrink-0 cursor-pointer"
            >
              + Image Ad
            </button>
            <button
              type="button"
              onClick={() => handleSelectTab('video-studio')}
              className="px-3 py-1.5 bg-[#B6FF00] text-black text-xs font-mono font-bold rounded hover:bg-[#c8ff3d] whitespace-nowrap shrink-0 cursor-pointer"
            >
              + Render Video
            </button>
            <button
              type="button"
              onClick={() => void handleLockStudio()}
              title="Lock ACIDMART AD STUDIO"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-[#151515] border border-[#2A2A2A] hover:border-[#FCA5A5] text-xs font-mono text-[#CCCCCC] hover:text-white rounded whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" /> Lock
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1440px] w-full mx-auto">
          {loadError && (
            <div className="mb-4 p-3 bg-[#1F1212] border border-[#5B2222] text-sm text-[#FCA5A5] rounded">
              {loadError}
            </div>
          )}

          {activeTab === 'dashboard' && <DashboardView onNavigate={handleSelectTab} />}
          {activeTab === 'products' && (
            <ProductLibraryView products={products} onRefresh={refreshCoreData} />
          )}
          {activeTab === 'brand-kit' && (
            <BrandKitView brandKit={brandKit} products={products} onRefresh={refreshCoreData} />
          )}
          {activeTab === 'copywriter' && <CopywriterView products={products} />}
          {activeTab === 'image-studio' && (
            <ImageAdCreatorView products={products} brandKit={brandKit} />
          )}
          {activeTab === 'video-studio' && <VideoAdCreatorView products={products} />}
          {activeTab === 'creative-lab' && <CreativeTestingLabView products={products} />}
          {activeTab === 'hook-cta' && <HookAndCtaView />}
          {activeTab === 'competitor-intel' && <CompetitorIntelView />}
          {activeTab === 'campaigns-ab' && <CampaignsAndTrackerView products={products} />}
          {activeTab === 'calculator-analytics' && <CalculatorAnalyticsView />}
          {activeTab === 'calendar-projects' && <CalendarAndProjectsView products={products} />}
          {activeTab === 'audience-intel' && <AudienceIntelligenceView products={products} />}
          {activeTab === 'mockup-studio' && <MockupStudioView products={products} />}
          {activeTab === 'seo-intel' && <SeoIntelligenceView products={products} />}
          {activeTab === 'retargeting' && <RetargetingPlannerView products={products} />}
          {activeTab === 'trend-radar' && <TrendRadarView />}
          {activeTab === 'content-factory' && <ContentFactoryView products={products} />}
          {activeTab === 'sales-funnel' && <SalesFunnelView products={products} />}
          {activeTab === 'brand-checker' && <BrandCheckerView />}
          {activeTab === 'revenue-forecasting' && <RevenueForecastingView products={products} />}
          {activeTab === 'marketing-strategist' && <MarketingStrategistView />}
          {activeTab === 'launch-simulator' && <LaunchSimulatorView products={products} />}
          {activeTab === 'pricing-lab' && <OfferPricingLabView products={products} />}
          {activeTab === 'creative-autopilot' && <CreativeAutopilotView products={products} />}
          {activeTab === 'landing-page' && <LandingPageOptimiserView products={products} />}
          {activeTab === 'ad-fatigue' && <AdFatigueDetectorView products={products} />}
          {activeTab === 'review-intel' && <CustomerReviewIntelView products={products} />}
          {activeTab === 'influencers' && <InfluencerManagerView products={products} />}
          {activeTab === 'attribution' && <AttributionIntelView products={products} />}
          {activeTab === 'command-centre' && (
            <BusinessCommandCentreView products={products} onNavigate={handleSelectTab} />
          )}
          {activeTab === 'orders' && <OrderManagementView products={products} />}
          {activeTab === 'crm' && <CustomerCrmView />}
          {activeTab === 'retention' && <RetentionEngineView products={products} />}
          {activeTab === 'email-studio' && <EmailMarketingView products={products} />}
          {activeTab === 'workflows' && <AutomatedWorkflowsView />}
          {activeTab === 'launch-manager' && <CollectionLaunchManagerView products={products} />}
          {activeTab === 'support-desk' && <CustomerSupportView />}
          {activeTab === 'growth-intel' && <BusinessGrowthIntelView />}
          {activeTab === 'integrations' && <IntegrationsCentreView />}
        </main>
      </div>
    </div>
  );
}
