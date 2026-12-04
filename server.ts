import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { Request, Response, NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import { INITIAL_ASSETS, PAYMENT_METHODS } from './src/data/assets';
import { convertCurrency, CURRENCY_META } from './src/lib/currency';
import type {
  AccountCurrency,
  AccountMode,
  Direction,
  PromoCode,
  TickPoint,
  Trade,
  Transaction,
  UserProfile,
  UserSettings,
} from './src/types';

dotenv.config();

const PORT = 3000;
const IS_VERCEL = Boolean(process.env.VERCEL);
const DATA_DIR = IS_VERCEL
  ? path.join('/tmp', 'bull-trading-data')
  : path.resolve(process.cwd(), '.data');
const STORE_FILE = path.join(DATA_DIR, 'store.json');
const ENV_SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : null;

interface StoredUser extends UserProfile {
  passwordHash: string;
  passwordSalt: string;
}

interface AdminCredential {
  passwordHash: string;
  passwordSalt: string;
  claimedAt: number;
}

const DEFAULT_CASH_WALLET_PHONE = '01098688815';

interface DatabaseStore {
  users: Record<string, StoredUser>;
  emailToUserId: Record<string, string>;
  tradesByUser: Record<string, Trade[]>;
  transactionsByUser: Record<string, Transaction[]>;
  promoCodes: Record<string, PromoCode>;
  cashWalletPhone?: string;
  adminAuth?: AdminCredential;
  sessionSecret?: string;
}

function isValidCurrency(val: unknown): val is AccountCurrency {
  return val === 'USD' || val === 'EGP' || val === 'SAR' || val === 'AED' || val === 'KWD';
}

function ensureStoreLoaded(): DatabaseStore {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_FILE)) {
    const empty: DatabaseStore = {
      users: {},
      emailToUserId: {},
      tradesByUser: {},
      transactionsByUser: {},
      promoCodes: {},
      cashWalletPhone: DEFAULT_CASH_WALLET_PHONE,
      sessionSecret: ENV_SESSION_SECRET || crypto.randomBytes(32).toString('hex'),
    };
    fs.writeFileSync(STORE_FILE, JSON.stringify(empty, null, 2), 'utf8');
    return empty;
  }
  try {
    const raw = fs.readFileSync(STORE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as DatabaseStore;
    const users = parsed.users || {};
    for (const u of Object.values(users)) {
      if (!u.accountCurrency) u.accountCurrency = 'USD';
      if (typeof u.affiliateEarningsUsd !== 'number') u.affiliateEarningsUsd = 0;
    }
    return {
      users,
      emailToUserId: parsed.emailToUserId || {},
      tradesByUser: parsed.tradesByUser || {},
      transactionsByUser: parsed.transactionsByUser || {},
      promoCodes: parsed.promoCodes || {},
      cashWalletPhone:
        typeof parsed.cashWalletPhone === 'string' && parsed.cashWalletPhone.trim()
          ? parsed.cashWalletPhone.trim()
          : DEFAULT_CASH_WALLET_PHONE,
      adminAuth: parsed.adminAuth,
      sessionSecret:
        parsed.sessionSecret || ENV_SESSION_SECRET || crypto.randomBytes(32).toString('hex'),
    };
  } catch {
    return {
      users: {},
      emailToUserId: {},
      tradesByUser: {},
      transactionsByUser: {},
      promoCodes: {},
      cashWalletPhone: DEFAULT_CASH_WALLET_PHONE,
      sessionSecret: ENV_SESSION_SECRET || crypto.randomBytes(32).toString('hex'),
    };
  }
}

const store: DatabaseStore = ensureStoreLoaded();

function getSessionSecret(): string {
  if (ENV_SESSION_SECRET) return ENV_SESSION_SECRET;
  if (!store.sessionSecret) {
    store.sessionSecret = crypto.randomBytes(32).toString('hex');
  }
  return store.sessionSecret;
}

function persistStore(): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpFile = `${STORE_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(store, null, 2), 'utf8');
    fs.renameSync(tmpFile, STORE_FILE);
  } catch {
    // fallback direct write if rename across mount fails
    try {
      fs.writeFileSync(STORE_FILE, JSON.stringify(store, null, 2), 'utf8');
    } catch {
      // keep in-memory store alive
    }
  }
}

// ---------- Password & Session Security ----------
function hashPassword(password: string, salt?: string): { hash: string; salt: string } {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { hash: derived, salt: actualSalt };
}

function verifyPassword(password: string, storedHash: string, salt: string): boolean {
  const { hash } = hashPassword(password, salt);
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(storedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function timingSafeCompareText(aText: string, bText: string): boolean {
  const a = crypto.createHash('sha256').update(aText).digest();
  const b = crypto.createHash('sha256').update(bText).digest();
  return crypto.timingSafeEqual(a, b);
}

interface TokenPayload {
  uid: string;
  role: 'user' | 'admin';
  exp: number;
}

function signSessionToken(uid: string, role: 'user' | 'admin' = 'user'): string {
  const payload: TokenPayload = {
    uid,
    role,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 14,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getSessionSecret()).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySessionToken(token: string, expectedRole: 'user' | 'admin'): TokenPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [encoded, sig] = parts;
    const expectedSig = crypto
      .createHmac('sha256', getSessionSecret())
      .update(encoded)
      .digest('base64url');
    const a = Buffer.from(sig, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return null;
    }
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as TokenPayload;
    if (
      !payload.uid ||
      payload.role !== expectedRole ||
      typeof payload.exp !== 'number' ||
      payload.exp < Date.now()
    ) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    out[k] = decodeURIComponent(v);
  }
  return out;
}

function setSessionCookie(res: Response, name: string, token: string): void {
  const cookieParts = [
    `${name}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=None',
    'Secure',
    'Partitioned',
    `Max-Age=${60 * 60 * 24 * 14}`,
  ];
  res.setHeader('Set-Cookie', cookieParts.join('; '));
}

function clearSessionCookie(res: Response, name: string): void {
  const cookieParts = [
    `${name}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=None',
    'Secure',
    'Partitioned',
    'Max-Age=0',
  ];
  res.setHeader('Set-Cookie', cookieParts.join('; '));
}

function sanitizeUser(u: StoredUser): UserProfile {
  const { passwordHash: _ph, passwordSalt: _ps, ...safe } = u;
  return safe;
}

// ---------- Live Server-Side Market Price Engine ----------
const priceHistory = new Map<string, TickPoint[]>();
const currentPrices = new Map<string, number>();

function initMarketEngine(): void {
  const now = Date.now();
  const initialCount = 180;
  for (const asset of INITIAL_ASSETS) {
    let p = asset.basePrice;
    const points: TickPoint[] = [];
    for (let i = initialCount; i >= 0; i--) {
      const t = now - i * 1000;
      const drift = (Math.random() - 0.495) * asset.volatility * 1.4;
      const meanRevert = (asset.basePrice - p) * 0.015;
      p = Math.max(asset.basePrice * 0.85, p + drift + meanRevert);
      points.push({
        time: t,
        price: Number(p.toFixed(asset.decimals)),
      });
    }
    priceHistory.set(asset.id, points);
    currentPrices.set(asset.id, points[points.length - 1].price);
  }
}

initMarketEngine();

const sseClients = new Set<Response>();
let onlineTradersCount = 5341;

function broadcastEvent(payload: Record<string, unknown>): void {
  if (sseClients.size === 0) return;
  const serialized = JSON.stringify(payload);
  for (const client of sseClients) {
    client.write(`data: ${serialized}\n\n`);
  }
}

function settleExpiredTradesForUser(uid: string): boolean {
  const user = store.users[uid];
  const trades = store.tradesByUser[uid];
  if (!user || !trades || trades.length === 0) return false;

  const now = Date.now();
  let changed = false;

  for (const trade of trades) {
    if (trade.status !== 'open') continue;
    if (now < trade.expiresAt) continue;

    const latestPrice = currentPrices.get(trade.assetId) ?? trade.entryPrice;
    trade.exitPrice = latestPrice;

    const isWin =
      trade.direction === 'call'
        ? latestPrice > trade.entryPrice
        : latestPrice < trade.entryPrice;
    const isTie = latestPrice === trade.entryPrice;

    if (isTie) {
      trade.status = 'tie';
      trade.profit = 0;
      if (trade.accountMode === 'demo') {
        user.demoBalance = Number((user.demoBalance + trade.amount).toFixed(2));
      } else {
        user.realBalance = Number((user.realBalance + trade.amount).toFixed(2));
      }
    } else if (isWin) {
      const netProfit = Number(((trade.amount * trade.payoutPct) / 100).toFixed(2));
      const totalReturn = Number((trade.amount + netProfit).toFixed(2));
      trade.status = 'won';
      trade.profit = netProfit;
      if (trade.accountMode === 'demo') {
        user.demoBalance = Number((user.demoBalance + totalReturn).toFixed(2));
      } else {
        user.realBalance = Number((user.realBalance + totalReturn).toFixed(2));
      }
    } else {
      trade.status = 'lost';
      trade.profit = -trade.amount;
    }

    user.leagueTradesCount = Math.min(100, user.leagueTradesCount + 1);
    if (user.leagueTradesCount >= 50) user.leagueLevel = 'GOLD';
    else if (user.leagueTradesCount >= 25) user.leagueLevel = 'SILVER';
    else if (user.leagueTradesCount >= 10) user.leagueLevel = 'BRONZE';

    changed = true;
  }

  return changed;
}

function stepMarketPrices(): void {
  const now = Date.now();
  const updates: Record<string, number> = {};

  for (const asset of INITIAL_ASSETS) {
    if (!asset.isActive) continue;
    const prev = currentPrices.get(asset.id) ?? asset.basePrice;
    const wave = Math.sin(now / 7000 + asset.basePrice) * asset.volatility * 0.25;
    const randomStep = (Math.random() - 0.5) * asset.volatility * 1.65;
    const meanRevert = (asset.basePrice - prev) * 0.008;
    const nextPrice = Number(
      Math.max(asset.basePrice * 0.7, prev + wave + randomStep + meanRevert).toFixed(asset.decimals)
    );
    currentPrices.set(asset.id, nextPrice);
    updates[asset.id] = nextPrice;

    const history = priceHistory.get(asset.id);
    if (history) {
      history.push({ time: now, price: nextPrice });
      if (history.length > 360) {
        history.shift();
      }
    }
  }

  onlineTradersCount = Math.max(
    4900,
    Math.min(5850, onlineTradersCount + Math.floor((Math.random() - 0.48) * 9))
  );

  let storeChanged = false;
  for (const uid of Object.keys(store.users)) {
    if (settleExpiredTradesForUser(uid)) {
      storeChanged = true;
    }
  }
  if (storeChanged) {
    persistStore();
  }

  broadcastEvent({
    type: 'tick',
    time: now,
    prices: updates,
    onlineTraders: onlineTradersCount,
  });
}

if (!IS_VERCEL) {
  setInterval(stepMarketPrices, 600);
}

// ---------- Express App Setup ----------
const app = express();
app.set('trust proxy', 1);
const jsonParser = express.json({ limit: '256kb' });
app.use((req: Request, res: Response, next: NextFunction) => {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    next();
    return;
  }
  jsonParser(req, res, next);
});

interface AuthedRequest extends Request {
  authUser?: StoredUser;
}

function extractToken(req: Request, cookieName: string): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const cookies = parseCookies(req.headers.cookie);
  if (cookies[cookieName]) {
    return cookies[cookieName];
  }
  return null;
}

function verifyMutationHeader(req: Request, res: Response, next: NextFunction): void {
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    const hasCustomHeader = req.headers['x-requested-with'] === 'XMLHttpRequest';
    const hasBearer = Boolean(req.headers.authorization?.startsWith('Bearer '));
    const origin = req.headers.origin;
    const host = (req.headers['x-forwarded-host'] || req.headers.host || '') as string;
    const originMatchesHost = origin
      ? (() => {
          try {
            return new URL(origin).host === host;
          } catch {
            return false;
          }
        })()
      : false;

    if (!hasCustomHeader && !hasBearer && !originMatchesHost) {
      res.status(403).json({ error: 'طلب غير مصرح به' });
      return;
    }
  }
  next();
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const token = extractToken(req, 'eo_session');
  if (!token) {
    res.status(401).json({ error: 'يرجى تسجيل الدخول أولاً' });
    return;
  }
  const payload = verifySessionToken(token, 'user');
  if (!payload) {
    res.status(401).json({ error: 'انتهت صلاحية الجلسة، يرجى تسجيل الدخول مجدداً' });
    return;
  }
  const user = store.users[payload.uid];
  if (!user) {
    res.status(401).json({ error: 'الحساب غير موجود' });
    return;
  }
  settleExpiredTradesForUser(user.id);
  req.authUser = user;
  next();
}

function getEnvAdminPasscode(): string {
  return typeof process.env.ADMIN_PASSCODE === 'string' ? process.env.ADMIN_PASSCODE.trim() : '';
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const token = extractToken(req, 'eo_admin_session');
  if (!token) {
    res.status(401).json({ error: 'غير مصرح بالدخول للوحة التحكم' });
    return;
  }
  const payload = verifySessionToken(token, 'admin');
  if (!payload) {
    res.status(401).json({ error: 'انتهت صلاحية جلسة الإدارة' });
    return;
  }
  next();
}

app.use('/api', verifyMutationHeader);

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, time: Date.now() });
});

app.get('/api/config/cash-wallet', (_req, res) => {
  res.json({
    cashWalletPhone: store.cashWalletPhone || DEFAULT_CASH_WALLET_PHONE,
  });
});

app.get('/api/market/snapshot', (req, res) => {
  if (IS_VERCEL) {
    stepMarketPrices();
  }
  const assetId = typeof req.query.assetId === 'string' ? req.query.assetId : 'eur-usd';
  const pricesObj: Record<string, number> = {};
  for (const [id, p] of currentPrices.entries()) {
    pricesObj[id] = p;
  }
  res.json({
    time: Date.now(),
    onlineTraders: onlineTradersCount,
    prices: pricesObj,
    history: priceHistory.get(assetId) || priceHistory.get('eur-usd') || [],
  });
});

app.get('/api/market/stream', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  if (IS_VERCEL) {
    stepMarketPrices();
    const pricesObj: Record<string, number> = {};
    for (const [id, p] of currentPrices.entries()) {
      pricesObj[id] = p;
    }
    res.write(
      `data: ${JSON.stringify({
        type: 'tick',
        time: Date.now(),
        prices: pricesObj,
        onlineTraders: onlineTradersCount,
      })}\n\n`
    );
    res.end();
    return;
  }

  sseClients.add(res);
  req.on('close', () => {
    sseClients.delete(res);
  });
});

// ---------- User Auth Routes ----------
function defaultSettings(currency: AccountCurrency): UserSettings {
  const countryMap: Record<AccountCurrency, string> = {
    EGP: 'مصر',
    SAR: 'السعودية',
    AED: 'الإمارات',
    KWD: 'الكويت',
    USD: 'دولي',
  };
  return {
    soundEnabled: true,
    oneClickTrade: false,
    showSocialAvatars: true,
    hideBalance: false,
    preferredCurrency: currency,
    country: countryMap[currency],
  };
}

function generateNumericId(): string {
  const part = Math.floor(100 + Math.random() * 899);
  return `305-883-${part}`;
}

app.post('/api/auth/register', (req, res) => {
  const { email, password, currency, initialMode } = req.body || {};
  if (typeof email !== 'string' || typeof password !== 'string') {
    res.status(400).json({ error: 'يرجى إدخال البريد الإلكتروني وكلمة المرور' });
    return;
  }
  const cleanEmail = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    res.status(400).json({ error: 'البريد الإلكتروني غير صالح' });
    return;
  }
  if (password.length < 6 || password.length > 128) {
    res.status(400).json({ error: 'يجب أن تتكون كلمة المرور من 6 أحرف على الأقل' });
    return;
  }
  if (store.emailToUserId[cleanEmail]) {
    res.status(409).json({ error: 'هذا البريد الإلكتروني مسجل بالفعل' });
    return;
  }

  const chosenCurrency: AccountCurrency = isValidCurrency(currency) ? currency : 'EGP';
  const chosenMode: AccountMode = initialMode === 'real' ? 'real' : 'demo';
  const demoStart = CURRENCY_META[chosenCurrency].demoStart;

  const uid = crypto.randomUUID();
  const { hash, salt } = hashPassword(password);
  const newUser: StoredUser = {
    id: uid,
    numericId: generateNumericId(),
    email: cleanEmail,
    name: cleanEmail.split('@')[0],
    provider: 'email',
    accountMode: chosenMode,
    accountCurrency: chosenCurrency,
    demoBalance: demoStart,
    realBalance: 0,
    bonusBalance: 0,
    affiliateEarningsUsd: 0,
    hasDeposited: false,
    leagueLevel: 'NEWBIE',
    leagueTradesCount: 0,
    settings: defaultSettings(chosenCurrency),
    createdAt: Date.now(),
    passwordHash: hash,
    passwordSalt: salt,
  };

  store.users[uid] = newUser;
  store.emailToUserId[cleanEmail] = uid;
  store.tradesByUser[uid] = [];
  store.transactionsByUser[uid] = [];
  persistStore();

  const token = signSessionToken(uid, 'user');
  setSessionCookie(res, 'eo_session', token);

  res.status(201).json({
    token,
    user: sanitizeUser(newUser),
    trades: [],
    transactions: [],
  });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  if (typeof email !== 'string' || typeof password !== 'string') {
    res.status(400).json({ error: 'يرجى إدخال البريد الإلكتروني وكلمة المرور' });
    return;
  }
  const cleanEmail = email.trim().toLowerCase();
  const uid = store.emailToUserId[cleanEmail];
  const user = uid ? store.users[uid] : undefined;

  if (!user || !verifyPassword(password, user.passwordHash, user.passwordSalt)) {
    res.status(401).json({ error: 'البريد الإلكتروني أو كلمة المرور غير صحيحة' });
    return;
  }

  if (settleExpiredTradesForUser(user.id)) {
    persistStore();
  }

  const token = signSessionToken(user.id, 'user');
  setSessionCookie(res, 'eo_session', token);

  res.json({
    token,
    user: sanitizeUser(user),
    trades: store.tradesByUser[user.id] || [],
    transactions: store.transactionsByUser[user.id] || [],
  });
});

app.post('/api/auth/social', (req, res) => {
  const { provider, email, name, currency, initialMode } = req.body || {};
  if (provider !== 'google' && provider !== 'facebook' && provider !== 'telegram') {
    res.status(400).json({ error: 'مزود الدخول غير مدعوم' });
    return;
  }

  let socialEmail = `${provider}_trader@bulltrading.app`;
  if (typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim().toLowerCase())) {
    socialEmail = email.trim().toLowerCase();
  }

  let uid = store.emailToUserId[socialEmail];
  let user = uid ? store.users[uid] : undefined;

  if (!user) {
    const chosenCurrency: AccountCurrency = isValidCurrency(currency) ? currency : 'EGP';
    const chosenMode: AccountMode = initialMode === 'real' ? 'real' : 'demo';
    const demoStart = CURRENCY_META[chosenCurrency].demoStart;

    uid = crypto.randomUUID();
    const { hash, salt } = hashPassword(crypto.randomBytes(24).toString('hex'));
    const displayNames: Record<string, string> = {
      google: 'متداول Google',
      facebook: 'متداول Facebook',
      telegram: 'متداول Telegram',
    };
    const cleanName =
      typeof name === 'string' && name.trim().length > 0
        ? name.trim().slice(0, 48)
        : socialEmail.includes('@gmail.com')
        ? socialEmail.split('@')[0]
        : displayNames[provider];

    user = {
      id: uid,
      numericId: generateNumericId(),
      email: socialEmail,
      name: cleanName,
      provider,
      accountMode: chosenMode,
      accountCurrency: chosenCurrency,
      demoBalance: demoStart,
      realBalance: 0,
      bonusBalance: 0,
      affiliateEarningsUsd: 0,
      hasDeposited: false,
      leagueLevel: 'NEWBIE',
      leagueTradesCount: 0,
      settings: defaultSettings(chosenCurrency),
      createdAt: Date.now(),
      passwordHash: hash,
      passwordSalt: salt,
    };
    store.users[uid] = user;
    store.emailToUserId[socialEmail] = uid;
    store.tradesByUser[uid] = [];
    store.transactionsByUser[uid] = [];
    persistStore();
  } else {
    settleExpiredTradesForUser(user.id);
  }

  const token = signSessionToken(user.id, 'user');
  setSessionCookie(res, 'eo_session', token);

  res.json({
    token,
    user: sanitizeUser(user),
    trades: store.tradesByUser[user.id] || [],
    transactions: store.transactionsByUser[user.id] || [],
  });
});

app.post('/api/auth/logout', (_req, res) => {
  clearSessionCookie(res, 'eo_session');
  res.json({ ok: true });
});

app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
  const user = req.authUser!;
  persistStore();
  res.json({
    user: sanitizeUser(user),
    trades: store.tradesByUser[user.id] || [],
    transactions: store.transactionsByUser[user.id] || [],
  });
});

// ---------- Account Routes ----------
app.post('/api/account/mode', requireAuth, (req: AuthedRequest, res) => {
  const { mode } = req.body || {};
  if (mode !== 'demo' && mode !== 'real') {
    res.status(400).json({ error: 'نوع الحساب غير صحيح' });
    return;
  }
  const user = req.authUser!;
  user.accountMode = mode as AccountMode;
  persistStore();
  res.json({ user: sanitizeUser(user) });
});

app.post('/api/account/currency', requireAuth, (req: AuthedRequest, res) => {
  const { currency } = req.body || {};
  if (!isValidCurrency(currency)) {
    res.status(400).json({ error: 'العملة غير مدعومة' });
    return;
  }
  const user = req.authUser!;
  const prev = user.accountCurrency;
  if (prev !== currency) {
    user.demoBalance = convertCurrency(user.demoBalance, prev, currency);
    user.realBalance = convertCurrency(user.realBalance, prev, currency);
    user.bonusBalance = convertCurrency(user.bonusBalance, prev, currency);
    user.accountCurrency = currency;
    user.settings.preferredCurrency = currency;
    persistStore();
  }
  res.json({ user: sanitizeUser(user) });
});

app.post('/api/account/reset-demo', requireAuth, (req: AuthedRequest, res) => {
  const user = req.authUser!;
  const target = CURRENCY_META[user.accountCurrency].demoStart;
  if (user.demoBalance < target) {
    user.demoBalance = target;
    persistStore();
  }
  res.json({ user: sanitizeUser(user) });
});

app.patch('/api/account/settings', requireAuth, (req: AuthedRequest, res) => {
  const user = req.authUser!;
  const patch = req.body || {};
  if (typeof patch.soundEnabled === 'boolean') user.settings.soundEnabled = patch.soundEnabled;
  if (typeof patch.oneClickTrade === 'boolean') user.settings.oneClickTrade = patch.oneClickTrade;
  if (typeof patch.showSocialAvatars === 'boolean')
    user.settings.showSocialAvatars = patch.showSocialAvatars;
  if (typeof patch.hideBalance === 'boolean') user.settings.hideBalance = patch.hideBalance;
  if (isValidCurrency(patch.preferredCurrency)) {
    user.settings.preferredCurrency = patch.preferredCurrency;
  }
  if (typeof patch.country === 'string' && patch.country.trim().length <= 40) {
    user.settings.country = patch.country.trim();
  }
  persistStore();
  res.json({ user: sanitizeUser(user) });
});

// ---------- Trading Routes ----------
app.post('/api/trades', requireAuth, (req: AuthedRequest, res) => {
  const user = req.authUser!;
  const { assetId, direction, amount, durationSec } = req.body || {};

  const asset = INITIAL_ASSETS.find((a) => a.id === assetId && a.isActive);
  if (!asset) {
    res.status(400).json({ error: 'الأصل المحدد غير متاح للتداول حالياً' });
    return;
  }
  if (direction !== 'call' && direction !== 'put') {
    res.status(400).json({ error: 'اتجاه الصفقة غير صحيح' });
    return;
  }

  const meta = CURRENCY_META[user.accountCurrency];
  const parsedAmount = Number(amount);
  if (!Number.isFinite(parsedAmount) || parsedAmount < meta.minTrade || parsedAmount > meta.maxTrade) {
    res.status(400).json({
      error: `مبلغ الاستثمار يجب أن يكون بين ${meta.minTrade} و ${meta.maxTrade} ${user.accountCurrency}`,
    });
    return;
  }
  const parsedDuration = Number(durationSec);
  if (!Number.isFinite(parsedDuration) || parsedDuration < 5 || parsedDuration > 3600) {
    res.status(400).json({ error: 'مدة الصفقة غير صالحة' });
    return;
  }

  const currentBal = user.accountMode === 'demo' ? user.demoBalance : user.realBalance;
  if (currentBal < parsedAmount) {
    res.status(400).json({
      error:
        user.accountMode === 'real'
          ? 'مبلغ الصفقة أكبر من رصيدك الحقيقي المتاح'
          : 'الرصيد التجريبي غير كافٍ',
    });
    return;
  }

  if (user.accountMode === 'demo') {
    user.demoBalance = Number((user.demoBalance - parsedAmount).toFixed(2));
  } else {
    user.realBalance = Number((user.realBalance - parsedAmount).toFixed(2));
  }

  const now = Date.now();
  const entryPrice = currentPrices.get(asset.id) ?? asset.basePrice;
  const newTrade: Trade = {
    id: crypto.randomUUID(),
    assetId: asset.id,
    symbol: asset.symbol,
    direction: direction as Direction,
    amount: parsedAmount,
    payoutPct: asset.payout,
    entryPrice,
    accountMode: user.accountMode,
    currency: user.accountCurrency,
    durationSec: parsedDuration,
    openedAt: now,
    expiresAt: now + parsedDuration * 1000,
    status: 'open',
    profit: 0,
  };

  if (!store.tradesByUser[user.id]) store.tradesByUser[user.id] = [];
  store.tradesByUser[user.id].unshift(newTrade);
  store.tradesByUser[user.id] = store.tradesByUser[user.id].slice(0, 100);
  persistStore();

  res.status(201).json({
    trade: newTrade,
    user: sanitizeUser(user),
    trades: store.tradesByUser[user.id],
  });
});

app.post('/api/trades/settle', requireAuth, (req: AuthedRequest, res) => {
  if (IS_VERCEL) {
    stepMarketPrices();
  }
  const user = req.authUser!;
  if (settleExpiredTradesForUser(user.id)) {
    persistStore();
  }
  res.json({
    user: sanitizeUser(user),
    trades: store.tradesByUser[user.id] || [],
  });
});

// ---------- Deposit & Withdrawal Routes ----------
function findActivePromoByCode(rawCode: unknown): PromoCode | null {
  if (typeof rawCode !== 'string') return null;
  const clean = rawCode.trim().toUpperCase();
  if (!clean) return null;
  for (const promo of Object.values(store.promoCodes)) {
    if (promo.code.toUpperCase() === clean && promo.isActive) {
      return promo;
    }
  }
  return null;
}

app.get('/api/deposits/validate-promo', (req, res) => {
  const code = typeof req.query.code === 'string' ? req.query.code.trim().toUpperCase() : '';
  if (!code) {
    res.json({ valid: false });
    return;
  }
  const promo = findActivePromoByCode(code);
  if (!promo) {
    res.json({ valid: false, message: 'رمز الترويج غير موجود أو غير مفعّل من الإدارة' });
    return;
  }
  res.json({
    valid: true,
    code: promo.code,
    bonusUsd: promo.bonusUsd,
    ownerName: promo.ownerName,
  });
});

app.post('/api/deposits', requireAuth, (req: AuthedRequest, res) => {
  const user = req.authUser!;
  const { methodId, currency, localAmount, applyBonus, promoCode, walletPhone } = req.body || {};

  const method = PAYMENT_METHODS.find((m) => m.id === methodId);
  if (!method) {
    res.status(400).json({ error: 'طريقة الدفع غير صالحة' });
    return;
  }
  if (!isValidCurrency(currency)) {
    res.status(400).json({ error: 'العملة غير مدعومة' });
    return;
  }
  const amountNum = Number(localAmount);
  if (!Number.isFinite(amountNum) || amountNum <= 0) {
    res.status(400).json({ error: 'يرجى إدخال مبلغ إيداع صحيح' });
    return;
  }

  const usdEquivalent = convertCurrency(amountNum, currency, 'USD');
  if (usdEquivalent < 5 || usdEquivalent > 50000) {
    res.status(400).json({ error: 'قيمة الإيداع يجب أن تعادل ما بين $5 و $50,000' });
    return;
  }

  if (method.supportsPayPort && typeof walletPhone === 'string') {
    const cleaned = walletPhone.trim();
    if (cleaned.length < 8 || cleaned.length > 20) {
      res.status(400).json({ error: 'يرجى إدخال رقم الهاتف المرسل منه بشكل صحيح' });
      return;
    }
  }

  let matchedPromo: PromoCode | null = null;
  if (typeof promoCode === 'string' && promoCode.trim().length > 0) {
    matchedPromo = findActivePromoByCode(promoCode);
    if (!matchedPromo) {
      res.status(400).json({ error: 'رمز الترويج المدخل غير صحيح أو غير مفعّل حالياً' });
      return;
    }
  }

  const accountAmount = convertCurrency(amountNum, currency, user.accountCurrency);
  const minForBonusAccount = convertCurrency(22.5, 'USD', user.accountCurrency);
  const qualifiesForDepositBonus = Boolean(applyBonus) && accountAmount >= minForBonusAccount;

  let depositBonusAccount = 0;
  if (qualifiesForDepositBonus) {
    const maxBonusAccount = convertCurrency(1134, 'USD', user.accountCurrency);
    depositBonusAccount = Number(Math.min(maxBonusAccount, accountAmount).toFixed(2));
  }

  const promoBonusUsd = matchedPromo ? matchedPromo.bonusUsd : 0;
  const promoBonusAccount =
    promoBonusUsd > 0 ? convertCurrency(promoBonusUsd, 'USD', user.accountCurrency) : 0;

  const totalBonusAccount = Number((depositBonusAccount + promoBonusAccount).toFixed(2));

  // IMPORTANT: Deposits stay PENDING until Admin approves in /dashboard!
  const tx: Transaction = {
    id: crypto.randomUUID(),
    orderNumber: `10506${Math.floor(10000 + Math.random() * 89999)}`,
    type: 'deposit',
    methodId: method.id,
    methodName: method.nameAr,
    currency: user.accountCurrency,
    localAmount: amountNum,
    accountAmount,
    bonusAmount: totalBonusAccount,
    promoCode: matchedPromo?.code,
    promoBonusUsd: promoBonusUsd || undefined,
    walletOrAccount:
      typeof walletPhone === 'string' && walletPhone.trim()
        ? walletPhone.trim()
        : method.badgeText,
    status: 'pending',
    createdAt: Date.now(),
  };

  if (!store.transactionsByUser[user.id]) store.transactionsByUser[user.id] = [];
  store.transactionsByUser[user.id].unshift(tx);
  persistStore();

  broadcastEvent({ type: 'admin_refresh', txId: tx.id });

  res.status(201).json({
    transaction: tx,
    user: sanitizeUser(user),
    transactions: store.transactionsByUser[user.id],
  });
});

app.post('/api/withdrawals', requireAuth, (req: AuthedRequest, res) => {
  const user = req.authUser!;
  const { methodId, amount, destination, firstName, lastName } = req.body || {};

  if (user.accountMode !== 'real') {
    res.status(400).json({
      error: 'لا يمكن سحب الأرباح من الحساب التجريبي. قم بالتبديل إلى الحساب الحقيقي أولاً.',
    });
    return;
  }

  if (!user.hasDeposited) {
    res.status(400).json({ error: 'يرجى الإيداع لأول مرة قبل طلب السحب' });
    return;
  }

  const method = PAYMENT_METHODS.find((m) => m.id === methodId && m.supportsWithdrawal);
  if (!method) {
    res.status(400).json({ error: 'طريقة السحب غير صالحة' });
    return;
  }

  const meta = CURRENCY_META[user.accountCurrency];
  const amountNum = Number(amount);
  if (!Number.isFinite(amountNum) || amountNum < meta.minWithdraw) {
    res.status(400).json({
      error: `الحد الأدنى للسحب هو ${meta.minWithdraw} ${user.accountCurrency}`,
    });
    return;
  }
  if (amountNum > user.realBalance) {
    res.status(400).json({ error: 'الرصيد المتاح في الحساب الحقيقي غير كافٍ' });
    return;
  }
  if (typeof destination !== 'string' || destination.trim().length < 5) {
    res.status(400).json({ error: 'يرجى إدخال بيانات حساب أو محفظة الاستلام' });
    return;
  }

  user.realBalance = Number((user.realBalance - amountNum).toFixed(2));

  const tx: Transaction = {
    id: crypto.randomUUID(),
    orderNumber: `WD${Math.floor(100000 + Math.random() * 899999)}`,
    type: 'withdrawal',
    methodId: method.id,
    methodName: method.nameAr,
    currency: user.accountCurrency,
    localAmount: amountNum,
    accountAmount: amountNum,
    bonusAmount: 0,
    walletOrAccount: `${destination.trim()}${
      firstName ? ` (${String(firstName).trim()} ${String(lastName || '').trim()})` : ''
    }`,
    status: 'processing',
    createdAt: Date.now(),
  };

  if (!store.transactionsByUser[user.id]) store.transactionsByUser[user.id] = [];
  store.transactionsByUser[user.id].unshift(tx);
  persistStore();

  broadcastEvent({ type: 'admin_refresh', txId: tx.id });

  res.status(201).json({
    transaction: tx,
    user: sanitizeUser(user),
    transactions: store.transactionsByUser[user.id],
  });
});

// ---------- Admin Dashboard API Routes ----------
app.get('/api/admin/auth/status', (req, res) => {
  const envPass = getEnvAdminPasscode();
  const hasEnvPass = envPass.length > 0;
  const hasStoredClaim = Boolean(store.adminAuth);
  const token = extractToken(req, 'eo_admin_session');
  const authenticated = token ? Boolean(verifySessionToken(token, 'admin')) : false;

  res.json({
    authenticated,
    needsSetup: !hasEnvPass && !hasStoredClaim,
    usingEnvSecret: hasEnvPass,
  });
});

app.post('/api/admin/auth/setup', (req, res) => {
  const envPass = getEnvAdminPasscode();
  if (envPass.length > 0 || store.adminAuth) {
    res.status(403).json({ error: 'تم إعداد كلمة مرور الإدارة مسبقاً' });
    return;
  }
  const { passcode } = req.body || {};
  if (typeof passcode !== 'string' || passcode.trim().length < 6 || passcode.trim().length > 128) {
    res.status(400).json({ error: 'يجب أن تتكون كلمة مرور الإدارة من 6 أحرف على الأقل' });
    return;
  }
  const { hash, salt } = hashPassword(passcode.trim());
  store.adminAuth = {
    passwordHash: hash,
    passwordSalt: salt,
    claimedAt: Date.now(),
  };
  persistStore();

  const token = signSessionToken('admin', 'admin');
  setSessionCookie(res, 'eo_admin_session', token);
  res.status(201).json({ ok: true, token });
});

app.post('/api/admin/auth/login', (req, res) => {
  const { passcode } = req.body || {};
  if (typeof passcode !== 'string' || !passcode.trim()) {
    res.status(400).json({ error: 'يرجى إدخال كلمة مرور الإدارة' });
    return;
  }
  const envPass = getEnvAdminPasscode();
  let valid = false;
  if (envPass.length > 0) {
    valid = timingSafeCompareText(passcode.trim(), envPass);
  } else if (store.adminAuth) {
    valid = verifyPassword(passcode.trim(), store.adminAuth.passwordHash, store.adminAuth.passwordSalt);
  } else {
    res.status(400).json({ error: 'لم يتم إعداد كلمة مرور الإدارة بعد' });
    return;
  }

  if (!valid) {
    res.status(401).json({ error: 'كلمة مرور الإدارة غير صحيحة' });
    return;
  }

  const token = signSessionToken('admin', 'admin');
  setSessionCookie(res, 'eo_admin_session', token);
  res.json({ ok: true, token });
});

app.post('/api/admin/auth/logout', (_req, res) => {
  clearSessionCookie(res, 'eo_admin_session');
  res.json({ ok: true });
});

app.get('/api/admin/overview', requireAdmin, (_req, res) => {
  const usersList = Object.values(store.users).map((u) => {
    settleExpiredTradesForUser(u.id);
    return sanitizeUser(u);
  });

  const allTransactions: Array<
    Transaction & {
      userId: string;
      userName: string;
      userEmail: string;
      userNumericId: string;
      usdEquivalent: number;
    }
  > = [];

  for (const [uid, txs] of Object.entries(store.transactionsByUser)) {
    const u = store.users[uid];
    if (!u) continue;
    for (const tx of txs) {
      allTransactions.push({
        ...tx,
        userId: uid,
        userName: u.name,
        userEmail: u.email,
        userNumericId: u.numericId,
        usdEquivalent: convertCurrency(tx.accountAmount, u.accountCurrency, 'USD'),
      });
    }
  }
  allTransactions.sort((a, b) => b.createdAt - a.createdAt);

  const allTrades: Array<
    Trade & { userId: string; userName: string; userEmail: string; userNumericId: string }
  > = [];
  const tradingNetProfitByUser: Record<string, { usdNet: number; won: number; lost: number }> = {};

  for (const [uid, trs] of Object.entries(store.tradesByUser)) {
    const u = store.users[uid];
    if (!u) continue;
    if (!tradingNetProfitByUser[uid]) {
      tradingNetProfitByUser[uid] = { usdNet: 0, won: 0, lost: 0 };
    }
    for (const tr of trs) {
      allTrades.push({
        ...tr,
        userId: uid,
        userName: u.name,
        userEmail: u.email,
        userNumericId: u.numericId,
      });
      if (tr.accountMode === 'real') {
        if (tr.status === 'won') {
          tradingNetProfitByUser[uid].won += 1;
          tradingNetProfitByUser[uid].usdNet += convertCurrency(tr.profit, tr.currency, 'USD');
        } else if (tr.status === 'lost') {
          tradingNetProfitByUser[uid].lost += 1;
          tradingNetProfitByUser[uid].usdNet -= convertCurrency(tr.amount, tr.currency, 'USD');
        }
      }
    }
  }
  allTrades.sort((a, b) => b.openedAt - a.openedAt);

  const promoList = Object.values(store.promoCodes).sort((a, b) => b.createdAt - a.createdAt);

  // Build unified Affiliates & Profit Holders table
  const affiliateRows = [
    ...promoList.map((p) => {
      const linkedUid = p.ownerEmail ? store.emailToUserId[p.ownerEmail.toLowerCase()] : undefined;
      const linkedUser = linkedUid ? store.users[linkedUid] : undefined;
      const tradeStats = linkedUid ? tradingNetProfitByUser[linkedUid] : undefined;
      return {
        key: `promo-${p.id}`,
        name: p.ownerName,
        email: p.ownerEmail || '—',
        numericId: linkedUser?.numericId || 'PROMO',
        promoCode: p.code,
        promoActive: p.isActive,
        usageCount: p.usageCount,
        affiliateProfitUsd: Number(p.totalAffiliateProfitUsd.toFixed(2)),
        tradingProfitUsd: Number((tradeStats?.usdNet || 0).toFixed(2)),
        realBalanceUsd: linkedUser
          ? convertCurrency(linkedUser.realBalance, linkedUser.accountCurrency, 'USD')
          : 0,
        totalProfitUsd: Number(
          (p.totalAffiliateProfitUsd + Math.max(0, tradeStats?.usdNet || 0)).toFixed(2)
        ),
        userId: linkedUid,
      };
    }),
    ...usersList
      .filter((u) => {
        const hasPromo = promoList.some(
          (p) => p.ownerEmail && p.ownerEmail.toLowerCase() === u.email.toLowerCase()
        );
        const tNet = tradingNetProfitByUser[u.id]?.usdNet || 0;
        return !hasPromo && (tNet > 0 || u.affiliateEarningsUsd > 0 || u.realBalance > 0);
      })
      .map((u) => {
        const tNet = tradingNetProfitByUser[u.id]?.usdNet || 0;
        const realUsd = convertCurrency(u.realBalance, u.accountCurrency, 'USD');
        return {
          key: `user-${u.id}`,
          name: u.name,
          email: u.email,
          numericId: u.numericId,
          promoCode: '—',
          promoActive: false,
          usageCount: 0,
          affiliateProfitUsd: Number(u.affiliateEarningsUsd.toFixed(2)),
          tradingProfitUsd: Number(tNet.toFixed(2)),
          realBalanceUsd: realUsd,
          totalProfitUsd: Number((u.affiliateEarningsUsd + Math.max(0, tNet)).toFixed(2)),
          userId: u.id,
        };
      }),
  ];

  const pendingDepositsCount = allTransactions.filter(
    (t) => t.type === 'deposit' && t.status === 'pending'
  ).length;
  const approvedDepositsUsd = allTransactions
    .filter((t) => t.type === 'deposit' && t.status === 'completed')
    .reduce((sum, t) => sum + t.usdEquivalent, 0);
  const totalAffiliateProfitsUsd = affiliateRows.reduce((s, r) => s + r.totalProfitUsd, 0);

  res.json({
    stats: {
      totalUsers: usersList.length,
      pendingDepositsCount,
      approvedDepositsUsd: Number(approvedDepositsUsd.toFixed(2)),
      totalAffiliateProfitsUsd: Number(totalAffiliateProfitsUsd.toFixed(2)),
    },
    cashWalletPhone: store.cashWalletPhone || DEFAULT_CASH_WALLET_PHONE,
    users: usersList,
    transactions: allTransactions,
    promoCodes: promoList,
    trades: allTrades.slice(0, 120),
    affiliates: affiliateRows,
  });
});

app.post('/api/admin/deposits/:txId/approve', requireAdmin, (req, res) => {
  const { txId } = req.params;
  let targetUid: string | null = null;
  let targetTx: Transaction | null = null;

  for (const [uid, txs] of Object.entries(store.transactionsByUser)) {
    const found = txs.find((t) => t.id === txId && t.type === 'deposit');
    if (found) {
      targetUid = uid;
      targetTx = found;
      break;
    }
  }

  if (!targetUid || !targetTx) {
    res.status(404).json({ error: 'طلب الإيداع غير موجود' });
    return;
  }
  if (targetTx.status !== 'pending') {
    res.status(400).json({ error: 'تمت معالجة هذا الطلب مسبقاً' });
    return;
  }

  const user = store.users[targetUid];
  if (!user) {
    res.status(404).json({ error: 'حساب المستخدم غير موجود' });
    return;
  }

  targetTx.status = 'completed';
  targetTx.reviewedAt = Date.now();

  const totalCredit = Number((targetTx.accountAmount + targetTx.bonusAmount).toFixed(2));
  user.realBalance = Number((user.realBalance + totalCredit).toFixed(2));
  user.bonusBalance = Number((user.bonusBalance + targetTx.bonusAmount).toFixed(2));
  user.hasDeposited = true;
  user.accountMode = 'real';

  // Credit promo code stats & affiliate commission if promoCode was used
  if (targetTx.promoCode) {
    const promo = Object.values(store.promoCodes).find(
      (p) => p.code.toUpperCase() === targetTx.promoCode!.toUpperCase()
    );
    if (promo) {
      const depUsd = convertCurrency(targetTx.accountAmount, user.accountCurrency, 'USD');
      promo.usageCount += 1;
      promo.totalDepositedUsd = Number((promo.totalDepositedUsd + depUsd).toFixed(2));
      promo.totalAffiliateProfitUsd = Number(
        (promo.totalAffiliateProfitUsd + promo.affiliateCommissionUsd).toFixed(2)
      );

      if (promo.ownerEmail) {
        const affUid = store.emailToUserId[promo.ownerEmail.toLowerCase()];
        if (affUid && store.users[affUid]) {
          store.users[affUid].affiliateEarningsUsd = Number(
            (store.users[affUid].affiliateEarningsUsd + promo.affiliateCommissionUsd).toFixed(2)
          );
        }
      }
    }
  }

  persistStore();
  broadcastEvent({ type: 'user_updated', userId: user.id });

  res.json({ ok: true, transaction: targetTx });
});

app.post('/api/admin/deposits/:txId/reject', requireAdmin, (req, res) => {
  const { txId } = req.params;
  const { reason } = req.body || {};
  let targetUid: string | null = null;
  let targetTx: Transaction | null = null;

  for (const [uid, txs] of Object.entries(store.transactionsByUser)) {
    const found = txs.find((t) => t.id === txId && t.type === 'deposit');
    if (found) {
      targetUid = uid;
      targetTx = found;
      break;
    }
  }

  if (!targetUid || !targetTx) {
    res.status(404).json({ error: 'طلب الإيداع غير موجود' });
    return;
  }
  if (targetTx.status !== 'pending') {
    res.status(400).json({ error: 'تمت معالجة هذا الطلب مسبقاً' });
    return;
  }

  targetTx.status = 'rejected';
  targetTx.rejectReason =
    typeof reason === 'string' && reason.trim() ? reason.trim() : 'تم الرفض من الإدارة';
  targetTx.reviewedAt = Date.now();
  persistStore();

  broadcastEvent({ type: 'user_updated', userId: targetUid });
  res.json({ ok: true, transaction: targetTx });
});

app.post('/api/admin/withdrawals/:txId/approve', requireAdmin, (req, res) => {
  const { txId } = req.params;
  let targetUid: string | null = null;
  let targetTx: Transaction | null = null;

  for (const [uid, txs] of Object.entries(store.transactionsByUser)) {
    const found = txs.find((t) => t.id === txId && t.type === 'withdrawal');
    if (found) {
      targetUid = uid;
      targetTx = found;
      break;
    }
  }

  if (!targetUid || !targetTx) {
    res.status(404).json({ error: 'طلب السحب غير موجود' });
    return;
  }
  if (targetTx.status !== 'processing' && targetTx.status !== 'pending') {
    res.status(400).json({ error: 'تمت معالجة هذا الطلب مسبقاً' });
    return;
  }

  targetTx.status = 'completed';
  targetTx.reviewedAt = Date.now();
  persistStore();
  broadcastEvent({ type: 'user_updated', userId: targetUid });
  res.json({ ok: true, transaction: targetTx });
});

app.post('/api/admin/withdrawals/:txId/reject', requireAdmin, (req, res) => {
  const { txId } = req.params;
  const { reason } = req.body || {};
  let targetUid: string | null = null;
  let targetTx: Transaction | null = null;

  for (const [uid, txs] of Object.entries(store.transactionsByUser)) {
    const found = txs.find((t) => t.id === txId && t.type === 'withdrawal');
    if (found) {
      targetUid = uid;
      targetTx = found;
      break;
    }
  }

  if (!targetUid || !targetTx) {
    res.status(404).json({ error: 'طلب السحب غير موجود' });
    return;
  }
  if (targetTx.status !== 'processing' && targetTx.status !== 'pending') {
    res.status(400).json({ error: 'تمت معالجة هذا الطلب مسبقاً' });
    return;
  }

  const user = store.users[targetUid];
  if (user) {
    user.realBalance = Number((user.realBalance + targetTx.accountAmount).toFixed(2));
  }
  targetTx.status = 'rejected';
  targetTx.rejectReason =
    typeof reason === 'string' && reason.trim() ? reason.trim() : 'تم رفض السحب وإرجاع الرصيد';
  targetTx.reviewedAt = Date.now();
  persistStore();
  broadcastEvent({ type: 'user_updated', userId: targetUid });
  res.json({ ok: true, transaction: targetTx });
});

app.post('/api/admin/promos', requireAdmin, (req, res) => {
  const { code, ownerName, ownerEmail, bonusUsd, affiliateCommissionUsd, isActive } = req.body || {};
  if (typeof code !== 'string' || code.trim().length < 3 || code.trim().length > 24) {
    res.status(400).json({ error: 'يجب أن يكون رمز الترويج بين 3 و 24 حرفاً' });
    return;
  }
  const cleanCode = code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (cleanCode.length < 3) {
    res.status(400).json({ error: 'استخدم حروفاً إنجليزية وأرقاماً فقط لرمز الترويج' });
    return;
  }
  const duplicate = Object.values(store.promoCodes).find((p) => p.code === cleanCode);
  if (duplicate) {
    res.status(409).json({ error: 'رمز الترويج هذا موجود بالفعل' });
    return;
  }

  const promoId = crypto.randomUUID();
  const parsedBonus = Number(bonusUsd);
  const parsedComm = Number(affiliateCommissionUsd);
  const promo: PromoCode = {
    id: promoId,
    code: cleanCode,
    ownerName:
      typeof ownerName === 'string' && ownerName.trim() ? ownerName.trim() : 'مسوق أفلييت',
    ownerEmail: typeof ownerEmail === 'string' ? ownerEmail.trim().toLowerCase() : '',
    bonusUsd: Number.isFinite(parsedBonus) && parsedBonus >= 0 ? parsedBonus : 5,
    affiliateCommissionUsd: Number.isFinite(parsedComm) && parsedComm >= 0 ? parsedComm : 5,
    isActive: typeof isActive === 'boolean' ? isActive : true,
    usageCount: 0,
    totalDepositedUsd: 0,
    totalAffiliateProfitUsd: 0,
    createdAt: Date.now(),
  };

  store.promoCodes[promoId] = promo;
  persistStore();
  res.status(201).json({ promo });
});

app.patch('/api/admin/promos/:id', requireAdmin, (req, res) => {
  const promo = store.promoCodes[req.params.id];
  if (!promo) {
    res.status(404).json({ error: 'رمز الترويج غير موجود' });
    return;
  }
  const { isActive, bonusUsd, affiliateCommissionUsd } = req.body || {};
  if (typeof isActive === 'boolean') promo.isActive = isActive;
  if (Number.isFinite(Number(bonusUsd)) && Number(bonusUsd) >= 0) {
    promo.bonusUsd = Number(bonusUsd);
  }
  if (Number.isFinite(Number(affiliateCommissionUsd)) && Number(affiliateCommissionUsd) >= 0) {
    promo.affiliateCommissionUsd = Number(affiliateCommissionUsd);
  }
  persistStore();
  res.json({ promo });
});

app.delete('/api/admin/promos/:id', requireAdmin, (req, res) => {
  if (!store.promoCodes[req.params.id]) {
    res.status(404).json({ error: 'رمز الترويج غير موجود' });
    return;
  }
  delete store.promoCodes[req.params.id];
  persistStore();
  res.json({ ok: true });
});

app.post('/api/admin/users/:userId/adjust', requireAdmin, (req, res) => {
  const user = store.users[req.params.userId];
  if (!user) {
    res.status(404).json({ error: 'المستخدم غير موجود' });
    return;
  }
  const { deltaReal, deltaAffiliateUsd, leagueLevel } = req.body || {};
  if (Number.isFinite(Number(deltaReal)) && Number(deltaReal) !== 0) {
    user.realBalance = Math.max(0, Number((user.realBalance + Number(deltaReal)).toFixed(2)));
    if (user.realBalance > 0) user.hasDeposited = true;
  }
  if (Number.isFinite(Number(deltaAffiliateUsd)) && Number(deltaAffiliateUsd) !== 0) {
    user.affiliateEarningsUsd = Math.max(
      0,
      Number((user.affiliateEarningsUsd + Number(deltaAffiliateUsd)).toFixed(2))
    );
  }
  if (
    leagueLevel === 'NEWBIE' ||
    leagueLevel === 'BRONZE' ||
    leagueLevel === 'SILVER' ||
    leagueLevel === 'GOLD' ||
    leagueLevel === 'PLATINUM'
  ) {
    user.leagueLevel = leagueLevel;
  }
  persistStore();
  broadcastEvent({ type: 'user_updated', userId: user.id });
  res.json({ user: sanitizeUser(user) });
});

app.patch('/api/admin/settings/cash-wallet', requireAdmin, (req, res) => {
  const { cashWalletPhone } = req.body || {};
  if (typeof cashWalletPhone !== 'string' || cashWalletPhone.trim().length < 8 || cashWalletPhone.trim().length > 24) {
    res.status(400).json({ error: 'يرجى إدخال رقم كاش صحيح' });
    return;
  }
  store.cashWalletPhone = cashWalletPhone.trim();
  persistStore();
  res.json({ cashWalletPhone: store.cashWalletPhone });
});

// ---------- Vite Dev / Static Prod Middleware ----------
async function startServer(): Promise<void> {
  app.use((req, res, next) => {
    const urlPath = req.originalUrl.split('?')[0];
    if (urlPath === '/dashboard') {
      res.redirect('/dashboard/');
      return;
    }
    next();
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'mpa',
    });
    app.use(vite.middlewares);
    app.get('*', async (req, res, next) => {
      if (req.path.startsWith('/api')) return next();
      try {
        const htmlFile = req.path.startsWith('/dashboard')
          ? path.resolve(process.cwd(), 'dashboard/index.html')
          : path.resolve(process.cwd(), 'index.html');
        const template = fs.readFileSync(htmlFile, 'utf8');
        const html = await vite.transformIndexHtml(req.originalUrl, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(html);
      } catch (e) {
        next(e);
      }
    });
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/dashboard/*', (_req, res) => {
      res.sendFile(path.join(distDir, 'dashboard/index.html'));
    });
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Trading platform running on http://localhost:${PORT}`);
  });
}

app.use('/api', (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  const message = err instanceof Error ? err.message : 'حدث خطأ داخلي في الخادم';
  if (!res.headersSent) {
    res.status(500).json({ error: message });
  }
});

if (!IS_VERCEL) {
  void startServer();
}

export default app;
