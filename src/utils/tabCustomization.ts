import type { LucideIcon } from 'lucide-react';
import {
  Store,
  Layers,
  Receipt,
  Clock,
  Users,
  Wallet,
  Send,
  Landmark,
  TrendingUp,
  Sparkles,
  Settings,
  Bell,
  ShoppingBag,
  Package,
  Tag,
  BarChart3,
  CreditCard,
  Calculator,
  Coins,
  Star,
  Heart,
  Zap,
  Shield,
  Smartphone,
  Printer,
  BookOpen,
  Boxes,
  Truck,
  FileText,
  PieChart,
  Briefcase,
  Award,
  Ear,
  Compass,
  Home,
  LayoutGrid,
  ScanLine,
  Globe,
  MessageCircle,
  CheckSquare
} from 'lucide-react';
import { MosqueIcon } from '../components/icons/MosqueIcon';

export type TabIconKey =
  | 'store'
  | 'layers'
  | 'receipt'
  | 'clock'
  | 'users'
  | 'wallet'
  | 'send'
  | 'landmark'
  | 'trending_up'
  | 'sparkles'
  | 'settings'
  | 'bell'
  | 'shopping_bag'
  | 'package'
  | 'tag'
  | 'bar_chart'
  | 'credit_card'
  | 'calculator'
  | 'coins'
  | 'star'
  | 'heart'
  | 'zap'
  | 'shield'
  | 'smartphone'
  | 'printer'
  | 'book_open'
  | 'boxes'
  | 'truck'
  | 'file_text'
  | 'pie_chart'
  | 'briefcase'
  | 'award'
  | 'ear'
  | 'compass'
  | 'home'
  | 'layout_grid'
  | 'scan_line'
  | 'globe'
  | 'message_circle'
  | 'check_square'
  | 'mosque';

export type TabColorKey =
  | 'emerald'
  | 'blue'
  | 'indigo'
  | 'violet'
  | 'rose'
  | 'amber'
  | 'orange'
  | 'teal'
  | 'cyan'
  | 'slate';

export interface TabIconOption {
  key: TabIconKey;
  labelAr: string;
  labelEn: string;
  icon: LucideIcon;
}

export const TAB_ICON_OPTIONS: TabIconOption[] = [
  { key: 'layout_grid', labelAr: 'خريطة الأقسام', labelEn: 'Store Map', icon: LayoutGrid },
  { key: 'home', labelAr: 'الرئيسية / المحال', labelEn: 'Home', icon: Home },
  { key: 'store', labelAr: 'متجر', labelEn: 'Store', icon: Store },
  { key: 'shopping_bag', labelAr: 'سلة تسوق', labelEn: 'Shopping Bag', icon: ShoppingBag },
  { key: 'layers', labelAr: 'طبقات / مخزون', labelEn: 'Inventory', icon: Layers },
  { key: 'boxes', labelAr: 'صناديق', labelEn: 'Boxes', icon: Boxes },
  { key: 'package', labelAr: 'طرد / سلعة', labelEn: 'Package', icon: Package },
  { key: 'receipt', labelAr: 'فاتورة', labelEn: 'Receipt', icon: Receipt },
  { key: 'file_text', labelAr: 'مستند', labelEn: 'Document', icon: FileText },
  { key: 'clock', labelAr: 'ساعة / وردية', labelEn: 'Clock', icon: Clock },
  { key: 'users', labelAr: 'عملاء', labelEn: 'Customers', icon: Users },
  { key: 'book_open', labelAr: 'كناش / دفتر', labelEn: 'Ledger', icon: BookOpen },
  { key: 'credit_card', labelAr: 'بطاقة', labelEn: 'Card', icon: CreditCard },
  { key: 'wallet', labelAr: 'محفظة', labelEn: 'Wallet', icon: Wallet },
  { key: 'coins', labelAr: 'نقود', labelEn: 'Coins', icon: Coins },
  { key: 'send', labelAr: 'إرسال / توصيل', labelEn: 'Send', icon: Send },
  { key: 'truck', labelAr: 'شاحنة', labelEn: 'Delivery', icon: Truck },
  { key: 'landmark', labelAr: 'بنك / ضريبة', labelEn: 'Bank / Tax', icon: Landmark },
  { key: 'calculator', labelAr: 'حاسبة', labelEn: 'Calculator', icon: Calculator },
  { key: 'trending_up', labelAr: 'أرباح', labelEn: 'Growth', icon: TrendingUp },
  { key: 'bar_chart', labelAr: 'إحصائيات', labelEn: 'Bar Chart', icon: BarChart3 },
  { key: 'pie_chart', labelAr: 'نسب', labelEn: 'Pie Chart', icon: PieChart },
  { key: 'sparkles', labelAr: 'ذكاء اصطناعي', labelEn: 'AI Sparkles', icon: Sparkles },
  { key: 'zap', labelAr: 'سريع', labelEn: 'Zap', icon: Zap },
  { key: 'bell', labelAr: 'جرس / تنبيه', labelEn: 'Bell', icon: Bell },
  { key: 'shield', labelAr: 'حماية', labelEn: 'Shield', icon: Shield },
  { key: 'tag', labelAr: 'تسعير', labelEn: 'Tag', icon: Tag },
  { key: 'star', labelAr: 'نجمة', labelEn: 'Star', icon: Star },
  { key: 'heart', labelAr: 'مفضل', labelEn: 'Heart', icon: Heart },
  { key: 'award', labelAr: 'وسام', labelEn: 'Award', icon: Award },
  { key: 'briefcase', labelAr: 'عمل', labelEn: 'Briefcase', icon: Briefcase },
  { key: 'ear', labelAr: 'ودن الحانوت', labelEn: 'Shop Ear', icon: Ear },
  { key: 'compass', labelAr: 'رادار السوق', labelEn: 'Market Radar', icon: Compass },
  { key: 'smartphone', labelAr: 'هاتف', labelEn: 'Phone', icon: Smartphone },
  { key: 'printer', labelAr: 'طابعة', labelEn: 'Printer', icon: Printer },
  { key: 'scan_line', labelAr: 'سكان ونشر', labelEn: 'Scan & Publish', icon: ScanLine },
  { key: 'globe', labelAr: 'موقع إلكتروني', labelEn: 'Website', icon: Globe },
  { key: 'message_circle', labelAr: 'أيقونة رسالة / محادثة', labelEn: 'Message Bubble', icon: MessageCircle },
  { key: 'check_square', labelAr: 'مهام اليوم', labelEn: 'Daily Tasks', icon: CheckSquare },
  { key: 'mosque', labelAr: 'مسجد / الأذان', labelEn: 'Mosque / Adhan', icon: MosqueIcon },
  { key: 'settings', labelAr: 'إعدادات', labelEn: 'Settings', icon: Settings }
];

const ICON_MAP: Record<string, LucideIcon> = Object.fromEntries(
  TAB_ICON_OPTIONS.map((item) => [item.key, item.icon])
);

export interface TabColorPreset {
  id: TabColorKey;
  labelAr: string;
  labelEn: string;
  swatchHex: string;
  activeNavClass: string;
  iconTintClass: string;
  softCardClass: string;
  badgeSolidClass: string;
  mobileActiveTextClass: string;
  mobileActiveBgClass: string;
  ringClass: string;
}

export const TAB_COLOR_PRESETS: Record<TabColorKey, TabColorPreset> = {
  emerald: {
    id: 'emerald',
    labelAr: 'أخضر زمردي',
    labelEn: 'Emerald',
    swatchHex: '#059669',
    activeNavClass:
      'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-700/60 font-bold',
    iconTintClass: 'text-emerald-600 dark:text-emerald-400',
    softCardClass:
      'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-300',
    badgeSolidClass: 'bg-emerald-600 text-white',
    mobileActiveTextClass: 'text-emerald-600 dark:text-emerald-400',
    mobileActiveBgClass: 'bg-emerald-50 dark:bg-emerald-950/60',
    ringClass: 'ring-2 ring-emerald-500/40'
  },
  blue: {
    id: 'blue',
    labelAr: 'رمادي مزرق',
    labelEn: 'Steel Slate',
    swatchHex: '#334155',
    activeNavClass:
      'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-600 font-bold',
    iconTintClass: 'text-slate-600 dark:text-slate-300',
    softCardClass:
      'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200',
    badgeSolidClass: 'bg-slate-800 text-white',
    mobileActiveTextClass: 'text-slate-900 dark:text-white',
    mobileActiveBgClass: 'bg-slate-100 dark:bg-slate-800',
    ringClass: 'ring-1 ring-slate-400/50'
  },
  indigo: {
    id: 'indigo',
    labelAr: 'فحمي متزن',
    labelEn: 'Charcoal',
    swatchHex: '#1e293b',
    activeNavClass:
      'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-600 font-bold',
    iconTintClass: 'text-slate-600 dark:text-slate-300',
    softCardClass:
      'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200',
    badgeSolidClass: 'bg-slate-900 text-white',
    mobileActiveTextClass: 'text-slate-900 dark:text-white',
    mobileActiveBgClass: 'bg-slate-100 dark:bg-slate-800',
    ringClass: 'ring-1 ring-slate-400/50'
  },
  violet: {
    id: 'violet',
    labelAr: 'أخضر داكن',
    labelEn: 'Forest Green',
    swatchHex: '#047857',
    activeNavClass:
      'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-700/60 font-bold',
    iconTintClass: 'text-emerald-600 dark:text-emerald-400',
    softCardClass:
      'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-300',
    badgeSolidClass: 'bg-emerald-700 text-white',
    mobileActiveTextClass: 'text-emerald-700 dark:text-emerald-400',
    mobileActiveBgClass: 'bg-emerald-50 dark:bg-emerald-950/60',
    ringClass: 'ring-1 ring-emerald-500/40'
  },
  rose: {
    id: 'rose',
    labelAr: 'أحمر قرمزي',
    labelEn: 'Crimson',
    swatchHex: '#dc2626',
    activeNavClass:
      'bg-rose-50 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 border border-rose-200/80 dark:border-rose-700/60 font-bold',
    iconTintClass: 'text-rose-600 dark:text-rose-400',
    softCardClass:
      'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800/70 text-rose-700 dark:text-rose-300',
    badgeSolidClass: 'bg-rose-600 text-white',
    mobileActiveTextClass: 'text-rose-600 dark:text-rose-400',
    mobileActiveBgClass: 'bg-rose-50 dark:bg-rose-950/60',
    ringClass: 'ring-1 ring-rose-500/40'
  },
  amber: {
    id: 'amber',
    labelAr: 'عنبري',
    labelEn: 'Amber',
    swatchHex: '#d97706',
    activeNavClass:
      'bg-amber-50 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border border-amber-200/80 dark:border-amber-700/60 font-bold',
    iconTintClass: 'text-amber-600 dark:text-amber-400',
    softCardClass:
      'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800/70 text-amber-800 dark:text-amber-300',
    badgeSolidClass: 'bg-amber-600 text-white',
    mobileActiveTextClass: 'text-amber-600 dark:text-amber-400',
    mobileActiveBgClass: 'bg-amber-50 dark:bg-amber-950/60',
    ringClass: 'ring-1 ring-amber-500/40'
  },
  orange: {
    id: 'orange',
    labelAr: 'نحاسي',
    labelEn: 'Copper',
    swatchHex: '#c2410c',
    activeNavClass:
      'bg-amber-50 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border border-amber-200/80 dark:border-amber-700/60 font-bold',
    iconTintClass: 'text-amber-600 dark:text-amber-400',
    softCardClass:
      'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800/70 text-amber-800 dark:text-amber-300',
    badgeSolidClass: 'bg-amber-700 text-white',
    mobileActiveTextClass: 'text-amber-700 dark:text-amber-400',
    mobileActiveBgClass: 'bg-amber-50 dark:bg-amber-950/60',
    ringClass: 'ring-1 ring-amber-500/40'
  },
  teal: {
    id: 'teal',
    labelAr: 'زمردي داكن',
    labelEn: 'Deep Green',
    swatchHex: '#059669',
    activeNavClass:
      'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-700/60 font-bold',
    iconTintClass: 'text-emerald-600 dark:text-emerald-400',
    softCardClass:
      'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-300',
    badgeSolidClass: 'bg-emerald-600 text-white',
    mobileActiveTextClass: 'text-emerald-600 dark:text-emerald-400',
    mobileActiveBgClass: 'bg-emerald-50 dark:bg-emerald-950/60',
    ringClass: 'ring-1 ring-emerald-500/40'
  },
  cyan: {
    id: 'cyan',
    labelAr: 'رمادي معدني',
    labelEn: 'Graphite',
    swatchHex: '#475569',
    activeNavClass:
      'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-600 font-bold',
    iconTintClass: 'text-slate-600 dark:text-slate-300',
    softCardClass:
      'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200',
    badgeSolidClass: 'bg-slate-700 text-white',
    mobileActiveTextClass: 'text-slate-900 dark:text-white',
    mobileActiveBgClass: 'bg-slate-100 dark:bg-slate-800',
    ringClass: 'ring-1 ring-slate-400/50'
  },
  slate: {
    id: 'slate',
    labelAr: 'رمادي أنيق',
    labelEn: 'Slate',
    swatchHex: '#475569',
    activeNavClass:
      'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-600 font-bold',
    iconTintClass: 'text-slate-600 dark:text-slate-300',
    softCardClass:
      'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200',
    badgeSolidClass: 'bg-slate-700 text-white',
    mobileActiveTextClass: 'text-slate-900 dark:text-white',
    mobileActiveBgClass: 'bg-slate-100 dark:bg-slate-800',
    ringClass: 'ring-2 ring-slate-500/40'
  }
};

export interface PosTabDefinition {
  id:
    | 'store_map'
    | 'home_summary'
    | 'pos'
    | 'branch_stock'
    | 'bourse'
    | 'inventory'
    | 'invoice_ocr'
    | 'orders'
    | 'shifts'
    | 'customers'
    | 'expenses'
    | 'remise_box'
    | 'remote_sales'
    | 'scan_publish'
    | 'cpu_tax'
    | 'analytics'
    | 'customers_peak'
    | 'shop_ear'
    | 'market_radar'
    | 'dream'
    | 'ai_assistant'
    | 'alerts'
    | 'prayer_times'
    | 'daily_tasks'
    | 'technical_monitor'
    | 'settings';
  labelAr: string;
  labelFr: string;
  labelEn: string;
  shortLabelAr: string;
  shortLabelFr: string;
  shortLabelEn: string;
  defaultIcon: TabIconKey;
  defaultColor: TabColorKey;
  showInTopNav?: boolean;
  adminOnly?: boolean;
}

export const FOCUSED_CASHIER_TAB_IDS: ReadonlySet<PosTabDefinition['id']> = new Set([
  'store_map',
  'home_summary',
  'pos',
  'scan_publish',
  'customers',
  'orders',
  'shifts',
  'inventory',
  'alerts',
  'prayer_times',
  'daily_tasks',
  'settings'
]);

export const POS_TAB_CATALOG: PosTabDefinition[] = [
  {
    id: 'store_map',
    labelAr: 'خريطة المحال (21 قسم)',
    labelFr: 'Carte Boutique (21)',
    labelEn: 'Store Map (21)',
    shortLabelAr: 'الخريطة',
    shortLabelFr: 'Carte',
    shortLabelEn: 'Map',
    defaultIcon: 'layout_grid',
    defaultColor: 'orange',
    showInTopNav: true
  },
  {
    id: 'home_summary',
    labelAr: 'فين مشى المحال',
    labelFr: 'Bilan Boutique',
    labelEn: 'Shop Pulse',
    shortLabelAr: 'فين مشى المحال',
    shortLabelFr: 'Accueil',
    shortLabelEn: 'Home',
    defaultIcon: 'home',
    defaultColor: 'emerald',
    showInTopNav: true
  },
  {
    id: 'pos',
    labelAr: 'نقطة البيع',
    labelFr: 'Caisse POS',
    labelEn: 'POS Register',
    shortLabelAr: 'البيع',
    shortLabelFr: 'Caisse',
    shortLabelEn: 'POS',
    defaultIcon: 'store',
    defaultColor: 'emerald',
    showInTopNav: true
  },
  {
    id: 'branch_stock',
    labelAr: 'مخزون الفروع',
    labelFr: 'Stock Branches',
    labelEn: 'Branch Stock',
    shortLabelAr: 'الفروع',
    shortLabelFr: 'Branches',
    shortLabelEn: 'Branches',
    defaultIcon: 'boxes',
    defaultColor: 'emerald',
    showInTopNav: true
  },
  {
    id: 'bourse',
    labelAr: 'بورصة الحانوت',
    labelFr: 'Bourse Hanout',
    labelEn: 'Bourse Hanout',
    shortLabelAr: 'البورصة',
    shortLabelFr: 'Bourse',
    shortLabelEn: 'Bourse',
    defaultIcon: 'trending_up',
    defaultColor: 'emerald',
    showInTopNav: true
  },
  {
    id: 'inventory',
    labelAr: 'إدارة المخزون والتتبع',
    labelFr: 'Inventaire & Stock',
    labelEn: 'Inventory & Stock',
    shortLabelAr: 'المخزون',
    shortLabelFr: 'Stock',
    shortLabelEn: 'Stock',
    defaultIcon: 'layers',
    defaultColor: 'blue',
    showInTopNav: true
  },
  {
    id: 'invoice_ocr',
    labelAr: 'استيراد فاتورة ذكي',
    labelFr: 'Import Facture IA',
    labelEn: 'Smart Invoice Import',
    shortLabelAr: 'استيراد ذكي',
    shortLabelFr: 'Import IA',
    shortLabelEn: 'Smart Import',
    defaultIcon: 'file_text',
    defaultColor: 'emerald',
    showInTopNav: true
  },
  {
    id: 'orders',
    labelAr: 'الفواتير والمبيعات',
    labelFr: 'Factures',
    labelEn: 'Receipts',
    shortLabelAr: 'الفواتير',
    shortLabelFr: 'Ventes',
    shortLabelEn: 'Receipts',
    defaultIcon: 'receipt',
    defaultColor: 'teal',
    showInTopNav: true
  },
  {
    id: 'shifts',
    labelAr: 'الورديات والصندوق',
    labelFr: 'Caisse & Shifts',
    labelEn: 'Shifts & Cash',
    shortLabelAr: 'الصندوق',
    shortLabelFr: 'Caisse',
    shortLabelEn: 'Shifts',
    defaultIcon: 'clock',
    defaultColor: 'amber',
    showInTopNav: true
  },
  {
    id: 'customers',
    labelAr: 'كناش الكريدي والعملاء',
    labelFr: 'Carnet Crédit',
    labelEn: 'Credit Ledger & Customers',
    shortLabelAr: 'الكريدي',
    shortLabelFr: 'Crédit',
    shortLabelEn: 'Credit',
    defaultIcon: 'users',
    defaultColor: 'slate',
    showInTopNav: true
  },
  {
    id: 'expenses',
    labelAr: 'المصاريف',
    labelFr: 'Dépenses',
    labelEn: 'Expenses',
    shortLabelAr: 'المصاريف',
    shortLabelFr: 'Dépenses',
    shortLabelEn: 'Expenses',
    defaultIcon: 'wallet',
    defaultColor: 'rose',
    showInTopNav: true
  },
  {
    id: 'remise_box',
    labelAr: 'صندوق الريميز',
    labelFr: 'Caisse Remises',
    labelEn: 'Remise Box',
    shortLabelAr: 'الريميز',
    shortLabelFr: 'Remises',
    shortLabelEn: 'Remise',
    defaultIcon: 'coins',
    defaultColor: 'emerald',
    showInTopNav: true
  },
  {
    id: 'remote_sales',
    labelAr: 'البيع عن بعد',
    labelFr: 'Vente à distance',
    labelEn: 'Remote & WA',
    shortLabelAr: 'عن بعد',
    shortLabelFr: 'Distance',
    shortLabelEn: 'Remote',
    defaultIcon: 'send',
    defaultColor: 'cyan',
    showInTopNav: true
  },
  {
    id: 'scan_publish',
    labelAr: 'سكان و نشر',
    labelFr: 'Scan & Publier',
    labelEn: 'Scan & Publish',
    shortLabelAr: 'سكان ونشر',
    shortLabelFr: 'Publier',
    shortLabelEn: 'Publish',
    defaultIcon: 'scan_line',
    defaultColor: 'emerald',
    showInTopNav: true
  },
  {
    id: 'cpu_tax',
    labelAr: 'ضرائبي CPU',
    labelFr: 'Impôt CPU',
    labelEn: 'CPU Tax',
    shortLabelAr: 'الضرائب',
    shortLabelFr: 'CPU',
    shortLabelEn: 'CPU Tax',
    defaultIcon: 'landmark',
    defaultColor: 'orange',
    showInTopNav: true
  },
  {
    id: 'analytics',
    labelAr: 'التقارير والأرباح',
    labelFr: 'Rapports & Profits',
    labelEn: 'Analytics & Profit',
    shortLabelAr: 'الأرباح',
    shortLabelFr: 'Rapports',
    shortLabelEn: 'Reports',
    defaultIcon: 'trending_up',
    defaultColor: 'emerald',
    showInTopNav: true
  },
  {
    id: 'customers_peak',
    labelAr: 'الزبناء و الذروة',
    labelFr: 'Clients & Pics',
    labelEn: 'Customers & Peak',
    shortLabelAr: 'الذروة',
    shortLabelFr: 'Pics',
    shortLabelEn: 'Peak',
    defaultIcon: 'bar_chart',
    defaultColor: 'amber',
    showInTopNav: true
  },
  {
    id: 'shop_ear',
    labelAr: 'ودن الحانوت',
    labelFr: 'Demandes Clients',
    labelEn: 'Shop Ear',
    shortLabelAr: 'ودن الحانوت',
    shortLabelFr: 'Demandes',
    shortLabelEn: 'Shop Ear',
    defaultIcon: 'ear',
    defaultColor: 'orange',
    showInTopNav: true
  },
  {
    id: 'market_radar',
    labelAr: 'رادار اتجاهات السوق',
    labelFr: 'Radar Marché',
    labelEn: 'Market Radar',
    shortLabelAr: 'رادار السوق',
    shortLabelFr: 'Radar',
    shortLabelEn: 'Radar',
    defaultIcon: 'compass',
    defaultColor: 'amber',
    showInTopNav: true
  },
  {
    id: 'dream',
    labelAr: 'الحلم ديال المحال',
    labelFr: 'Mon Rêve',
    labelEn: 'Shop Dream',
    shortLabelAr: 'الحلم',
    shortLabelFr: 'Rêve',
    shortLabelEn: 'Dream',
    defaultIcon: 'star',
    defaultColor: 'amber',
    showInTopNav: true
  },
  {
    id: 'ai_assistant',
    labelAr: 'مساعد الذكاء الاصطناعي',
    labelFr: 'Assistant IA',
    labelEn: 'AI Assistant',
    shortLabelAr: 'الذكاء',
    shortLabelFr: 'IA',
    shortLabelEn: 'AI',
    defaultIcon: 'sparkles',
    defaultColor: 'emerald',
    showInTopNav: true
  },
  {
    id: 'alerts',
    labelAr: 'مركز التنبيهات',
    labelFr: 'Alertes',
    labelEn: 'Alerts Center',
    shortLabelAr: 'التنبيهات',
    shortLabelFr: 'Alertes',
    shortLabelEn: 'Alerts',
    defaultIcon: 'bell',
    defaultColor: 'amber',
    showInTopNav: false
  },
  {
    id: 'prayer_times',
    labelAr: 'الأذان وأوقات الصلاة',
    labelFr: 'Adhan & Prières',
    labelEn: 'Adhan & Prayer Times',
    shortLabelAr: 'الأذان والصلاة',
    shortLabelFr: 'Prières',
    shortLabelEn: 'Prayer',
    defaultIcon: 'mosque',
    defaultColor: 'emerald',
    showInTopNav: false
  },
  {
    id: 'daily_tasks',
    labelAr: 'مهام اليوم',
    labelFr: 'Tâches du jour',
    labelEn: 'Daily Tasks',
    shortLabelAr: 'مهام اليوم',
    shortLabelFr: 'Tâches',
    shortLabelEn: 'Tasks',
    defaultIcon: 'check_square',
    defaultColor: 'emerald',
    showInTopNav: false
  },
  {
    id: 'technical_monitor',
    labelAr: 'المراقب التقني',
    labelFr: 'Moniteur Technique',
    labelEn: 'Technical Monitor',
    shortLabelAr: 'المراقب التقني',
    shortLabelFr: 'Moniteur',
    shortLabelEn: 'Monitor',
    defaultIcon: 'shield',
    defaultColor: 'emerald',
    showInTopNav: false,
    adminOnly: true
  },
  {
    id: 'settings',
    labelAr: 'الإعدادات',
    labelFr: 'Paramètres',
    labelEn: 'Settings',
    shortLabelAr: 'الإعدادات',
    shortLabelFr: 'Réglages',
    shortLabelEn: 'Settings',
    defaultIcon: 'settings',
    defaultColor: 'slate',
    showInTopNav: true
  }
];

export function resolveTabVisual(
  tabId: string,
  customizations?: Record<string, { icon?: string; color?: string }>
) {
  const def = POS_TAB_CATALOG.find((t) => t.id === tabId) || POS_TAB_CATALOG[0];
  const custom = customizations?.[tabId];
  const iconKey = (custom?.icon && ICON_MAP[custom.icon] ? custom.icon : def.defaultIcon) as TabIconKey;
  const IconComponent = ICON_MAP[iconKey] || Store;
  const colorKey = (
    custom?.color && TAB_COLOR_PRESETS[custom.color as TabColorKey]
      ? custom.color
      : def.defaultColor
  ) as TabColorKey;
  const colorPreset = TAB_COLOR_PRESETS[colorKey] || TAB_COLOR_PRESETS.emerald;

  return {
    definition: def,
    iconKey,
    IconComponent,
    colorKey,
    colorPreset
  };
}
