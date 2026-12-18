import { setupI18n, type Messages } from '@lingui/core';
import { Context, Effect, Layer } from 'effect';

import type { SupportedLocale, TextDirection } from './types.ts';

const RTL_LOCALES: ReadonlySet<SupportedLocale> = new Set(['ar-SA', 'he-IL']);

const EN_MESSAGES: Messages = {
  'app.brand': 'Fenforce',
  'app.connecting': 'Connecting to Fenforce…',
  'app.checkingSession': 'Checking your session…',
  'app.sessionEndedTitle': 'Your session has ended',
  'app.sessionEndedBody': 'Sign in again to continue.',
  'app.sessionUnverifiedTitle': 'Unable to verify your session',
  'app.sessionUnverifiedBody': 'Check your connection and retry.',
  'app.errorTitle': 'Unable to load Fenforce',
  'app.errorBody': 'Check your connection and try again.',
  'app.reload': 'Reload',
  'app.retry': 'Retry verification',
  'app.signInAgain': 'Sign in again',
  'app.signOut': 'Sign out',
  'auth.signInTitle': 'Sign in',
  'auth.signUpTitle': 'Create preview account',
  'auth.signInSubtitle': 'Sign in to your workspace.',
  'auth.signUpSubtitle': 'Preview access requires an invitation code.',
  'auth.oidcButton': 'Continue with Employee SSO',
  'auth.emailLabel': 'Email',
  'auth.passwordLabel': 'Password',
  'auth.inviteCodeLabel': 'Invitation code',
  'auth.submitSignIn': 'Sign in',
  'auth.submitSignUp': 'Create account',
  'auth.switchToSignUp': 'Have an invitation code? Create an account',
  'auth.switchToSignIn': 'Already have an account? Sign in',
  'auth.error.invalid_credentials':
    'Unable to sign in. Check your email and password, then try again.',
  'auth.error.invalid_invite':
    'Invitation code is invalid or expired. Check your invite and try again.',
  'auth.error.rate_limited':
    'Too many sign-in attempts. Wait a moment before trying again.',
  'auth.error.network_error':
    'Network error while signing in. Check your connection and try again.',
  'auth.error.timeout':
    'Sign-in timed out after 10 seconds. Check your connection and try again.',
  'auth.error.unknown': 'Unable to complete sign-in. Try again.',
  'workspace.createTitle': 'Create your workspace',
  'workspace.createSubtitle': 'Your accounts belong to a workspace.',
  'workspace.nameLabel': 'Workspace name',
  'workspace.roleLabel': 'Your role',
  'workspace.role.manager': 'Manager',
  'workspace.role.seller': 'Seller',
  'workspace.role.admin': 'Admin',
  'workspace.createSubmit': 'Create workspace',
  'workspace.pickerLabel': 'Workspace',
  'nav.sectionObjects': 'Objects',
  'nav.companies': 'Accounts',
  'nav.people': 'Contacts',
  'nav.salesPipeline': 'Sales Pipeline',
  'nav.salesProjects': 'Sales Projects',
  'nav.members': 'Members',
  'nav.label': 'Workspace navigation',
  'theme.darkMode': 'Dark mode',
  'locale.label': 'Language',
  'companies.title': 'Accounts',
  'companies.subtitle': 'Manage the accounts in your workspace.',
  'companies.newButton': 'New account',
  'companies.searchPlaceholder': 'Filter accounts by name or domain…',
  'companies.ownerFilterAll': 'All owners',
  'companies.clearFilters': 'Clear filters',
  'companies.allLabel': 'All accounts',
  'companies.colName': 'Name',
  'companies.colDomain': 'Domain Name',
  'companies.colOwner': 'Account Owner',
  'companies.colCreatedBy': 'Created by',
  'companies.colCreatedAt': 'Creation date',
  'companies.emptyTitle': 'No accounts yet',
  'companies.emptyBody': 'Create an account to start building your records.',
  'companies.dialogTitle': 'New account',
  'companies.dialogDescription':
    'Add an account to your workspace. Press Escape to cancel.',
  'companies.fieldName': 'Account name',
  'companies.fieldDomain': 'Domain name',
  'companies.fieldOwner': 'Account owner',
  'companies.cancel': 'Cancel',
  'companies.createSubmit': 'Create account',
  'route.unmigratedTitle': 'Route hosted by legacy preview',
  'route.unmigratedBody':
    'This route is scheduled for Phases 3-4 migration. Return to Accounts to continue in fenforce-web.',
  'route.backToCompanies': 'Back to Accounts',
};

const ZH_CN_MESSAGES: Messages = {
  ...EN_MESSAGES,
  'app.connecting': '正在连接到 Fenforce…',
  'app.checkingSession': '正在验证会话…',
  'app.signOut': '退出登录',
  'auth.signInTitle': '登录',
  'auth.signInSubtitle': '登录到您的工作区。',
  'auth.oidcButton': '使用员工 SSO 登录',
  'auth.emailLabel': '电子邮箱',
  'auth.passwordLabel': '密码',
  'auth.submitSignIn': '登录',
  'workspace.createTitle': '创建工作区',
  'workspace.nameLabel': '工作区名称',
  'workspace.roleLabel': '角色',
  'workspace.createSubmit': '创建工作区',
  'nav.sectionObjects': '对象',
  'nav.companies': '客户账户',
  'nav.people': '联系人',
  'nav.salesPipeline': '销售管道',
  'nav.salesProjects': '销售项目',
  'nav.members': '成员管理',
  'theme.darkMode': '深色模式',
  'locale.label': '语言',
  'companies.title': '客户账户',
  'companies.subtitle': '管理工作区中的客户账户记录。',
  'companies.newButton': '新建账户',
  'companies.searchPlaceholder': '按名称或域名筛选账户…',
  'companies.ownerFilterAll': '所有负责人',
  'companies.clearFilters': '清除筛选',
  'companies.allLabel': '全部账户',
  'companies.colName': '名称',
  'companies.colDomain': '域名',
  'companies.colOwner': '客户负责人',
  'companies.colCreatedBy': '创建人',
  'companies.colCreatedAt': '创建日期',
  'companies.dialogTitle': '新建账户',
  'companies.cancel': '取消',
  'companies.createSubmit': '创建账户',
};

const ZH_TW_MESSAGES: Messages = {
  ...EN_MESSAGES,
  'app.connecting': '正在連線至 Fenforce…',
  'app.checkingSession': '正在驗證工作階段…',
  'app.signOut': '登出',
  'auth.signInTitle': '登入',
  'auth.signInSubtitle': '登入您的工作區。',
  'auth.oidcButton': '使用員工 SSO 登入',
  'auth.emailLabel': '電子郵件',
  'auth.passwordLabel': '密碼',
  'auth.submitSignIn': '登入',
  'workspace.createTitle': '建立工作區',
  'workspace.nameLabel': '工作區名稱',
  'workspace.roleLabel': '角色',
  'workspace.createSubmit': '建立工作區',
  'nav.sectionObjects': '物件',
  'nav.companies': '客戶帳戶',
  'nav.people': '聯絡人',
  'nav.salesPipeline': '銷售管道',
  'nav.salesProjects': '銷售專案',
  'nav.members': '成員管理',
  'theme.darkMode': '深色模式',
  'locale.label': '語言',
  'companies.title': '客戶帳戶',
  'companies.subtitle': '管理工作區中的客戶帳戶紀錄。',
  'companies.newButton': '新增帳戶',
  'companies.searchPlaceholder': '依名稱或網域篩選帳戶…',
  'companies.ownerFilterAll': '所有負責人',
  'companies.clearFilters': '清除篩選',
  'companies.allLabel': '全部帳戶',
  'companies.colName': '名稱',
  'companies.colDomain': '網域',
  'companies.colOwner': '客戶負責人',
  'companies.colCreatedBy': '建立者',
  'companies.colCreatedAt': '建立日期',
  'companies.dialogTitle': '新增帳戶',
  'companies.cancel': '取消',
  'companies.createSubmit': '建立帳戶',
};

const AR_SA_MESSAGES: Messages = {
  ...EN_MESSAGES,
  'app.connecting': 'جارٍ الاتصال بـ Fenforce…',
  'app.checkingSession': 'جارٍ التحقق من الجلسة…',
  'app.signOut': 'تسجيل الخروج',
  'auth.signInTitle': 'تسجيل الدخول',
  'auth.signInSubtitle': 'سجّل الدخول إلى مساحة العمل.',
  'auth.oidcButton': 'المتابعة عبر دخول الموظفين الموحّد',
  'auth.emailLabel': 'البريد الإلكتروني',
  'auth.passwordLabel': 'كلمة المرور',
  'auth.submitSignIn': 'تسجيل الدخول',
  'workspace.createTitle': 'أنشئ مساحة العمل',
  'workspace.nameLabel': 'اسم مساحة العمل',
  'workspace.roleLabel': 'الدور',
  'workspace.createSubmit': 'إنشاء مساحة العمل',
  'nav.sectionObjects': 'العناصر',
  'nav.companies': 'الحسابات',
  'nav.people': 'جهات الاتصال',
  'nav.salesPipeline': 'مسار المبيعات',
  'nav.salesProjects': 'مشاريع المبيعات',
  'nav.members': 'الأعضاء',
  'theme.darkMode': 'الوضع الداكن',
  'locale.label': 'اللغة',
  'companies.title': 'الحسابات',
  'companies.subtitle': 'إدارة الحسابات في مساحة العمل الخاصة بك.',
  'companies.newButton': 'حساب جديد',
  'companies.searchPlaceholder': 'تصفية الحسابات حسب الاسم أو النطاق…',
  'companies.ownerFilterAll': 'جميع المالكين',
  'companies.clearFilters': 'مسح التصفية',
  'companies.allLabel': 'كل الحسابات',
  'companies.colName': 'الاسم',
  'companies.colDomain': 'النطاق',
  'companies.colOwner': 'مالك الحساب',
  'companies.colCreatedBy': 'أنشئ بواسطة',
  'companies.colCreatedAt': 'تاريخ الإنشاء',
  'companies.dialogTitle': 'حساب جديد',
  'companies.cancel': 'إلغاء',
  'companies.createSubmit': 'إنشاء حساب',
};

const buildPseudoMessages = (source: Messages): Messages => {
  const entries = Object.entries(source).map(([key, value]) => [
    key,
    `[!! ${String(value)} !!]`,
  ]);
  return Object.fromEntries(entries);
};

const CATALOGS: Record<SupportedLocale, Messages> = {
  en: EN_MESSAGES,
  'zh-CN': ZH_CN_MESSAGES,
  'zh-TW': ZH_TW_MESSAGES,
  'pseudo-en': buildPseudoMessages(EN_MESSAGES),
  'ar-SA': AR_SA_MESSAGES,
  'he-IL': EN_MESSAGES,
};

export const getLocaleDirection = (locale: SupportedLocale): TextDirection =>
  RTL_LOCALES.has(locale) ? 'rtl' : 'ltr';

export type LinguiShape = {
  readonly getLocale: () => SupportedLocale;
  readonly getDirection: () => TextDirection;
  readonly setLocale: (locale: SupportedLocale) => Effect.Effect<void>;
  readonly translate: (id: string) => string;
  readonly formatDate: (timestamp: number, formatLocale?: string) => string;
  readonly formatNumber: (value: number, formatLocale?: string) => string;
  readonly subscribe: (
    listener: (locale: SupportedLocale) => void,
  ) => () => void;
};

export class LinguiService extends Context.Service<
  LinguiService,
  LinguiShape
>()('fenforce/LinguiService') {}

export const createLinguiStore = (
  initialLocale: SupportedLocale = 'en',
  formatPreferenceLocale = 'en-US',
): LinguiShape => {
  let currentLocale: SupportedLocale = initialLocale;
  const i18n = setupI18n({
    locale: initialLocale,
    messages: CATALOGS,
  });
  const listeners = new Set<(locale: SupportedLocale) => void>();

  const setLocale = (locale: SupportedLocale): Effect.Effect<void> =>
    Effect.sync(() => {
      currentLocale = locale;
      i18n.activate(locale);
      for (const listener of listeners) {
        listener(locale);
      }
    });

  return {
    getLocale: () => currentLocale,
    getDirection: () => getLocaleDirection(currentLocale),
    setLocale,
    translate: (id) => i18n._(id),
    formatDate: (timestamp, formatLocale = formatPreferenceLocale) =>
      new Intl.DateTimeFormat(formatLocale, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }).format(new Date(timestamp)),
    formatNumber: (value, formatLocale = formatPreferenceLocale) =>
      new Intl.NumberFormat(formatLocale).format(value),
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
};

export const makeLinguiLayer = (
  initialLocale: SupportedLocale = 'en',
  formatPreferenceLocale = 'en-US',
): Layer.Layer<LinguiService> =>
  Layer.succeed(
    LinguiService,
    createLinguiStore(initialLocale, formatPreferenceLocale),
  );
