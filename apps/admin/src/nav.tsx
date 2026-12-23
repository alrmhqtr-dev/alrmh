import {
  BarChart3,
  TrendingUp,
  Barcode,
  Boxes,
  ClipboardList,
  Contact,
  CreditCard,
  Download,
  Factory,
  FileText,
  Gift,
  History,
  Image,
  LayoutDashboard,
  ListOrdered,
  MessageCircle,
  MinusCircle,
  Package,
  Percent,
  PlusCircle,
  Printer,
  Receipt,
  RotateCcw,
  Ruler,
  Scale,
  ScrollText,
  Settings2,
  Shield,
  ShoppingCart,
  Store,
  Tags,
  Truck,
  Upload,
  UserCog,
  Users,
  Wallet,
  Gem,
  ArrowLeftRight,
  Lightbulb,
  BadgePercent,
  Building2,
  Home,
  KeyRound,
  ArrowDownCircle,
  Layers,
} from 'lucide-react';
import { t } from './lib/i18n';
import { DRAFTS, QUOTATIONS } from './lib/features';
import type { Perm } from './lib/auth';

export type NavItem = { to: string; label: string; icon: any; perms?: Perm[]; testid?: string };
/** `more`: pages that belong to the group but are opened from inside its pages, not from the menu. */
export type NavGroup = { key: string; label: string; icon: any; items: NavItem[]; more?: NavItem[]; perms?: Perm[] };

/** Product set-up pages, linked from the top of the product list instead of the menu. */
export const productTools = (): NavItem[] => [
  { to: '/catalogue', label: t('Categories & thobe options', 'أقسام المنتجات وخيارات الثوب'), icon: Tags },
  { to: '/variations', label: t('Variations', 'متغيرات (تباين)'), icon: Layers },
  { to: '/brands', label: t('Brands', 'العلامات التجارية'), icon: Gem },
  { to: '/units', label: t('Units', 'الوحدات'), icon: Scale },
  { to: '/warranties', label: t('Warranties', 'الضمانات'), icon: Shield },
  { to: '/suggestions', label: t('Reorder suggestions', 'التوصيات'), icon: Lightbulb },
  { to: '/import?tab=products', label: t('Import products', 'استيراد المنتجات'), icon: Download, perms: ['products'] },
  { to: '/import?tab=opening', label: t('Import opening stock', 'استيراد المخزون الافتتاحي'), icon: Download, perms: ['products'] },
];

/** Linked from the Stock page. */
export const stockTools = (): NavItem[] => [
  { to: '/stock/adjustments', label: t('Stock adjustments', 'تسوية المخزون'), icon: Scale },
  { to: '/stock/transfers', label: t('Stock transfers', 'نقل المخزون'), icon: ArrowLeftRight },
];

/** Daily work, always visible at the top of the menu. */
export const quickNav = (): NavItem[] => [
  { to: '/', label: t('Home', 'الرئيسية'), icon: LayoutDashboard, testid: 'nav-overview' },
  { to: '/pos', label: t('POS screen', 'شاشة البيع'), icon: ShoppingCart, perms: ['pos'], testid: 'nav-pos' },
  { to: '/orders', label: t('Workshop orders', 'طلبات الورشة'), icon: ClipboardList, testid: 'nav-orders' },
  { to: '/appointments', label: t('Home orders', 'الطلبات المنزلية'), icon: Home, testid: 'nav-appointments' },
  { to: '/customers', label: t('Customers', 'العملاء'), icon: Users, testid: 'nav-customers' },
];

/** The same sections as Mada POS, in the same order, so staff find things where they're used to. */
export const groups = (): NavGroup[] => [
  {
    key: 'users',
    label: t('User management', 'إدارة المستخدمين'),
    icon: UserCog,
    items: [
      { to: '/staff', label: t('Users', 'المستخدمين'), icon: Users, perms: ['staff'] },
      { to: '/roles', label: t('Permissions', 'الصلاحيات'), icon: Shield, perms: ['staff'] },
    ],
  },
  {
    key: 'tailor',
    label: t('Tailor', 'الخياط'),
    icon: Ruler,
    items: [
      { to: '/tailor', label: t('Take measurements', 'أخذ المقاسات'), icon: Ruler },
      { to: '/tailor/measurements', label: t('Customer measurements', 'مقاسات العملاء'), icon: Printer },
      { to: '/appointments', label: t('Home orders', 'الطلبات المنزلية'), icon: Home },
    ],
  },
  {
    key: 'factory',
    label: t('Thobe factory', 'مصنع الأثواب'),
    icon: Factory,
    items: [
      { to: '/factory', label: t('Orders', 'الطلبات'), icon: FileText },
      { to: '/factory/photos', label: t('Thobe photos', 'صور الأثواب'), icon: Image },
      { to: '/orders', label: t('Workshop orders', 'طلبات الورشة'), icon: ClipboardList },
    ],
  },
  {
    key: 'contacts',
    label: t('Customers & suppliers', 'العملاء والموردين'),
    icon: Contact,
    items: [
      { to: '/suppliers', label: t('Suppliers', 'الموردين'), icon: Building2 },
      { to: '/customers', label: t('Customers', 'العملاء'), icon: Users },
      { to: '/customer-groups', label: t('Customer groups', 'مجموعات العملاء'), icon: Users },
      { to: '/import?tab=customers', label: t('Import contacts', 'استيراد جهات الاتصال'), icon: Download, perms: ['contacts', 'purchases'] },
    ],
  },
  {
    key: 'products',
    label: t('Products', 'المنتجات'),
    icon: Boxes,
    items: [
      { to: '/products', label: t('Product list', 'قائمة المنتجات'), icon: ListOrdered },
      { to: '/cloth', label: t('Cloth list', 'قائمة الأقمشة'), icon: Ruler },
      { to: '/stock', label: t('Stock', 'المخزون'), icon: Package },
    ],
    more: [...productTools(), ...stockTools(), { to: '/labels', label: t('Print labels', 'طباعة الملصقات'), icon: Barcode }],
  },
  {
    key: 'purchases',
    label: t('Purchases', 'المشتريات'),
    icon: ArrowDownCircle,
    items: [
      { to: '/purchases', label: t('Purchase list', 'قائمة المشتريات'), icon: ListOrdered },
      { to: '/purchases/new', label: t('Add purchase', 'أضف مشتريات'), icon: PlusCircle, perms: ['purchases'] },
      { to: '/purchases?kind=return', label: t('Purchase returns', 'مرتجع المشتريات'), icon: RotateCcw },
    ],
  },
  {
    key: 'sales',
    label: t('Invoices', 'الفواتير'),
    icon: Receipt,
    items: [
      { to: '/sales', label: t('All sales', 'كل المبيعات'), icon: ListOrdered },
      { to: '/pos', label: t('Add sale', 'أضف بيع'), icon: PlusCircle, perms: ['pos'] },
      { to: '/sales?channel=pos', label: t('POS list', 'قائمة نقطة البيع'), icon: ListOrdered },
      ...(DRAFTS ? ([
        { to: '/pos?mode=draft', label: t('Add draft', 'إضافة مسودة'), icon: PlusCircle, perms: ['pos'] },
        { to: '/drafts', label: t('Drafts', 'قائمة المسودات'), icon: FileText },
      ] as NavItem[]) : []),
      ...(QUOTATIONS ? ([
        { to: '/pos?mode=quotation', label: t('Add quotation', 'اضافة عرض سعر'), icon: PlusCircle, perms: ['pos'] },
        { to: '/quotations', label: t('Quotations', 'قائمة عرض الأسعار'), icon: ScrollText },
      ] as NavItem[]) : []),
      { to: '/returns', label: t('Sales returns', 'قائمة مرتجع المبيعات'), icon: RotateCcw },
      { to: '/shipments', label: t('Shipments', 'الشحنات'), icon: Truck },
      { to: '/discounts', label: t('Discounts', 'خصومات'), icon: BadgePercent },
      { to: '/import?tab=sales', label: t('Import sales', 'إستيراد المبيعات'), icon: Upload, perms: ['reports', 'manage'] },
      { to: '/registers', label: t('Cash registers', 'صناديق النقد'), icon: Wallet },
    ],
  },
  {
    key: 'expenses',
    label: t('Expenses', 'المصاريف'),
    icon: MinusCircle,
    items: [
      { to: '/expenses', label: t('Expense list', 'قائمة المصاريف'), icon: ListOrdered },
      { to: '/expenses?new=1', label: t('Add expense', 'أضف المصاريف'), icon: PlusCircle, perms: ['expenses'] },
      { to: '/expense-categories', label: t('Expense categories', 'فئات المصاريف'), icon: Tags },
    ],
  },
  {
    key: 'reports',
    label: t('Reports', 'التقارير'),
    icon: BarChart3,
    perms: ['reports'],
    items: [
      { to: '/reports/sales', label: t('Sales report', 'تقرير المبيعات'), icon: TrendingUp, perms: ['reports'] },
      { to: '/reports', label: t('Reports', 'التقارير'), icon: BarChart3, perms: ['reports'] },
    ],
  },
  {
    key: 'printing',
    label: t('Printing', 'مشاركة الطابعة'),
    icon: Printer,
    items: [{ to: '/printing', label: t('Printing', 'الطباعة'), icon: Printer }],
  },
  {
    key: 'settings',
    label: t('Settings', 'إعدادات'),
    icon: Settings2,
    items: [
      { to: '/settings/company', label: t('Company settings', 'إعدادات الشركة'), icon: Settings2 },
      { to: '/branches', label: t('Business branches', 'فروع النشاط'), icon: Store },
      { to: '/settings/invoice', label: t('Receipt settings', 'إعدادات الإيصال'), icon: FileText },
      { to: '/settings/barcode', label: t('Barcode settings', 'إعدادات الباركود'), icon: Barcode },
      { to: '/printing', label: t('Receipt printers', 'طابعات الإيصالات'), icon: Printer },
      { to: '/tax-rates', label: t('Tax rates', 'معدلات الضرائب'), icon: Percent },
      { to: '/settings/pos', label: t('Point of sale', 'نقطة البيع'), icon: ShoppingCart },
      { to: '/settings/payments', label: t('Online payments (SADAD)', 'الدفع الإلكتروني (سداد)'), icon: CreditCard, perms: ['payments'] },
      { to: '/settings', label: t('Fees & rules (app)', 'الرسوم والقواعد (التطبيق)'), icon: KeyRound },
      { to: '/rewards', label: t('Rewards & coupons', 'المكافآت والقسائم'), icon: Gift },
      { to: '/audit', label: t('Activity log', 'سجل النشاط'), icon: History, perms: ['audit'] },
    ],
  },
  {
    key: 'whatsapp',
    label: 'WhatsApp',
    icon: MessageCircle,
    items: [{ to: '/whatsapp', label: t('WhatsApp messages', 'رسائل واتساب'), icon: MessageCircle }],
  },
];
