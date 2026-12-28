require('dotenv').config()

const crypto = require('node:crypto')
const path = require('node:path')
const express = require('express')
const bcrypt = require('bcryptjs')
const nodemailer = require('nodemailer')
const multer = require('multer')
const { rateLimit } = require('express-rate-limit')
const {
  createMomoSignature,
  createVnpayUrl,
  verifyMomoCallback,
  verifyVnpay
} = require('./server/payment-gateways')
const { calculateVoucherDiscount } = require('./server/vouchers')

const app = express()
const port = Number(process.env.PORT || 3000)
const sessionDurationMs = 8 * 60 * 60 * 1000
const sessions = new Map()

function parseAllowedOrigins(value) {
  return new Set(value.split(',').map((entry) => entry.trim()).filter(Boolean).map((entry) => {
    let url
    try {
      url = new URL(entry)
    } catch {
      throw new Error(`Invalid CORS origin: ${entry}`)
    }
    if (!['http:', 'https:'].includes(url.protocol) || url.origin !== entry.replace(/\/$/, '')) {
      throw new Error(`CORS entries must be origins without paths: ${entry}`)
    }
    return url.origin
  }))
}

const STAFF_ROLES = new Set(['admin', 'manager', 'staff'])
const ALLOWED_ROLES = new Set(['admin', 'manager', 'staff', 'customer'])
const ROLE_HOME = {
  admin: '/pages/admin/index.html',
  manager: '/pages/admin/index.html',
  staff: '/pages/admin/index.html',
  customer: '/pages/profile/index.html'
}
const ROLE_PERMISSIONS = {
  admin: ['*'],
  manager: [
    'customers:read',
    'customers:write',
    'orders:read',
    'orders:update',
    'categories:read',
    'categories:write',
    'shipments:read',
    'shipments:write',
    'payments:read',
    'payments:write',
    'vouchers:read',
    'vouchers:write',
    'products:read',
    'products:write',
    'services:read',
    'services:write'
  ],
  staff: [
    'customers:read',
    'orders:read',
    'orders:update'
  ],
  customer: ['profile:self', 'orders:self']
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
}

const getHomeByRole = (role) => ROLE_HOME[role] || '/'
const getPermissionsByRole = (role) => ROLE_PERMISSIONS[role] || []
const hasPermission = (role, permission) => {
  const perms = getPermissionsByRole(role)
  return perms.includes('*') || perms.includes(permission)
}

function getSessionToken(req) {
  const cookie = (req.headers.cookie || '')
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith('teavento_session='))
  return cookie ? cookie.slice('teavento_session='.length) : null
}

function getSessionAccount(req) {
  const token = getSessionToken(req)
  if (!token) return null
  const session = sessions.get(token)
  if (!session) return null
  if (session.expiresAt <= Date.now()) {
    sessions.delete(token)
    return null
  }
  return session.account
}

function createSession(account) {
  const now = Date.now()
  for (const [token, session] of sessions) {
    if (session.expiresAt <= now) sessions.delete(token)
  }
  const token = crypto.randomBytes(32).toString('hex')
  sessions.set(token, { account, expiresAt: now + sessionDurationMs })
  return token
}

function setSessionCookie(res, token) {
  res.cookie('teavento_session', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    path: '/',
    maxAge: sessionDurationMs
  })
}

function clearSessionCookie(res) {
  res.clearCookie('teavento_session', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    path: '/'
  })
}

const loginRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => res.status(429).json({ error: 'Bạn đã thử đăng nhập quá nhiều lần. Vui lòng thử lại sau.' })
})

const registerRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => res.status(429).json({ error: 'Bạn đã đăng ký quá nhiều lần. Vui lòng thử lại sau.' })
})

const paymentRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => res.status(429).json({ error: 'Bạn đã yêu cầu thanh toán quá nhiều lần. Vui lòng thử lại sau.' })
})

const voucherRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => res.status(429).json({ error: 'Bạn đã kiểm tra voucher quá nhiều lần. Vui lòng thử lại sau.' })
})

function formatVnpayDate(timestamp) {
  const date = new Date(timestamp + 7 * 60 * 60 * 1000)
  const pad = (value) => String(value).padStart(2, '0')
  return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}` +
    `${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}`
}

function parseUniqueVnpayQuery(originalUrl) {
  const queryString = originalUrl.includes('?') ? originalUrl.slice(originalUrl.indexOf('?') + 1) : ''
  const searchParams = new URLSearchParams(queryString)
  const params = {}
  for (const [key, value] of searchParams) {
    if (Object.prototype.hasOwnProperty.call(params, key)) return null
    params[key] = value
  }
  return params
}

function getPublicApiOrigin() {
  const configuredUrl = process.env.PUBLIC_API_URL || process.env.RENDER_EXTERNAL_URL
  if (!configuredUrl) return null
  try {
    const url = new URL(configuredUrl)
    if (url.protocol !== 'https:' || url.pathname !== '/' || url.search || url.hash ||
      url.username || url.password) return null
    return url.origin
  } catch {
    return null
  }
}

function getFrontendOrderHistoryUrl(orderCode, paymentResult) {
  const configuredUrl = process.env.FRONTEND_URL
  if (!configuredUrl) return null
  try {
    const base = new URL(configuredUrl)
    if (!['https:', 'http:'].includes(base.protocol) || base.search || base.hash ||
      base.username || base.password ||
      (base.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(base.hostname))) {
      return null
    }
    if (!base.pathname.endsWith('/')) base.pathname += '/'
    const target = new URL('pages/orders/history/index.html', base)
    target.searchParams.set('payment', paymentResult)
    target.searchParams.set('order', orderCode)
    return target
  } catch {
    return null
  }
}

function getPaymentMode() {
  return process.env.PAYMENT_MODE || (process.env.NODE_ENV === 'production' ? 'production' : 'sandbox')
}

async function startServer() {
  const supabaseUrl = process.env.SUPABASE_URL
  const supabaseSecretKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!supabaseUrl || !supabaseSecretKey) {
    throw new Error('Set SUPABASE_URL and SUPABASE_SECRET_KEY before starting the server.')
  }

  const { createClient } = await import('@supabase/supabase-js')
  const supabase = createClient(supabaseUrl, supabaseSecretKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  })

  app.set('trust proxy', 1)
  app.use(express.json({ limit: '64kb' }))
  const allowedOrigins = parseAllowedOrigins(process.env.CORS_ALLOWED_ORIGINS || '')
  app.use((req, res, next) => {
    res.vary('Origin')
    const origin = req.get('Origin')
    if (!origin) return next()

    const sameOrigin = origin === `${req.protocol}://${req.get('host')}`
    if (!sameOrigin && !allowedOrigins.has(origin)) {
      return res.status(403).json({ error: 'Nguồn truy cập không được phép.' })
    }

    if (!sameOrigin) {
      res.setHeader('Access-Control-Allow-Origin', origin)
      res.setHeader('Access-Control-Allow-Credentials', 'true')
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS')
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
    }
    if (req.method === 'OPTIONS') return res.sendStatus(204)
    next()
  })

  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }))
  app.get('/api/health/supabase', async (_req, res) => {
    const { error } = await supabase.from('categories').select('id', { head: true, count: 'exact' })
    if (error) {
      console.error('Supabase health check failed:', error.code || 'unknown')
      return res.status(503).json({ status: 'unavailable', database: 'unavailable' })
    }
    return res.json({ status: 'ok', database: 'ok' })
  })

  const imageUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) {
        return cb(new Error('Chỉ hỗ trợ JPG, PNG hoặc WebP.'))
      }
      cb(null, true)
    }
  })

  app.post('/api/admin/upload-image', requireStaff, (req, res, next) => {
    if (!hasPermission(req.admin.role, 'products:write') && !hasPermission(req.admin.role, 'services:write')) {
      return res.status(403).json({ error: 'Bạn không có quyền tải ảnh.' })
    }
    next()
  }, imageUpload.single('image'), async (req, res) => {
    if (!req.file) return res.status(400).json({ error: 'Vui lòng chọn ảnh.' })
    const bucket = process.env.SUPABASE_STORAGE_BUCKET || 'teavento-images'
    const extension = req.file.mimetype === 'image/png' ? 'png' : req.file.mimetype === 'image/webp' ? 'webp' : 'jpg'
    const fileName = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}.${extension}`
    const { error } = await supabase.storage.from(bucket).upload(fileName, req.file.buffer, {
      contentType: req.file.mimetype,
      upsert: false
    })
    if (error) return res.status(500).json({ error: `Không thể tải ảnh lên Storage: ${error.message}` })
    const { data } = supabase.storage.from(bucket).getPublicUrl(fileName)
    return res.status(201).json({ url: data.publicUrl, path: fileName })
  })

  const contactRateLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => res.status(429).json({ error: 'Bạn đã gửi quá nhiều yêu cầu tư vấn. Vui lòng thử lại sau.' })
  })

  app.post('/api/contact/consultation', contactRateLimit, async (req, res) => {
    const name = typeof req.body?.contactName === 'string' ? req.body.contactName.trim() : ''
    const email = typeof req.body?.contactEmail === 'string' ? req.body.contactEmail.trim() : ''
    const message = typeof req.body?.contactMessage === 'string' ? req.body.contactMessage.trim() : ''

    if (!name || name.length > 150 || !email || email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !message || message.length > 300) {
      return res.status(400).json({ error: 'Vui lòng kiểm tra họ tên, email và nội dung tư vấn (tối đa 300 ký tự).' })
    }

    const smtpHost = process.env.SMTP_HOST
    const smtpUser = process.env.SMTP_USER
    const smtpPass = process.env.SMTP_PASS
    if (!smtpHost || !smtpUser || !smtpPass) {
      return res.status(503).json({ error: 'Chức năng gửi email chưa được cấu hình trên máy chủ.' })
    }

    const adminEmail = process.env.ADMIN_EMAIL || 'nguyenntk0703@gmail.com'
    const smtpPort = Number(process.env.SMTP_PORT || 587)
    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: process.env.SMTP_SECURE === 'true' || smtpPort === 465,
      auth: { user: smtpUser, pass: smtpPass }
    })

    try {
      await transporter.sendMail({
        from: process.env.SMTP_FROM || smtpUser,
        to: adminEmail,
        replyTo: email,
        subject: `[TEAVENTO] Yêu cầu tư vấn mới từ ${name}`,
        text: `Họ và tên: ${name}\nEmail khách hàng: ${email}\n\nNội dung tư vấn:\n${message}`,
        html: `<h2>Yêu cầu tư vấn mới</h2>
          <p><strong>Họ và tên:</strong> ${escapeHtml(name)}</p>
          <p><strong>Email khách hàng:</strong> ${escapeHtml(email)}</p>
          <p><strong>Nội dung tư vấn:</strong></p>
          <p>${escapeHtml(message).replace(/\n/g, '<br>')}</p>`
      })

      const customerText = [
        'Cảm ơn quý khách đã gửi thông tin đến TEAVENTO.',
        'Đội ngũ nhân viên của chúng tôi sẽ liên hệ lại trong vòng 3 ngày làm việc.',
        '',
        'Nội dung quý khách cần tư vấn:',
        message
      ].join('\n')
      const customerHtml = `<p>Cảm ơn quý khách đã gửi thông tin đến TEAVENTO.</p>
        <p>Đội ngũ nhân viên của chúng tôi sẽ liên hệ lại trong vòng 3 ngày làm việc.</p>
        <p><strong>Nội dung quý khách cần tư vấn:</strong></p>
        <p>${escapeHtml(message).replace(/\n/g, '<br>')}</p>`

      await transporter.sendMail({
        from: process.env.SMTP_FROM || smtpUser,
        to: email,
        subject: 'Teavento xin chân thành cám ơn',
        text: customerText,
        html: customerHtml
      })

      return res.status(200).json({ success: true, message: 'Yêu cầu tư vấn đã được gửi đến admin và email xác nhận đã được gửi đến khách hàng.' })
    } catch (error) {
      console.error('Consultation email failed:', error.message)
      return res.status(500).json({ error: 'Không thể gửi email lúc này. Vui lòng thử lại sau.' })
    }
  })

  const adminTableConfig = {
    categories: { primary: ['id'], identity: ['id'] },
    services: { primary: ['id'], identity: ['id'] },
    bookings: { primary: ['id'], identity: ['id'] },
    reviews: { primary: ['id'], identity: ['id'] },
    consultations: { primary: ['id'], identity: ['id'] },
    accounts: { primary: ['id'], identity: ['id'] },
    profiles: { primary: ['account_id'], identity: [] },
    vouchers: { primary: ['id'], identity: ['id'] },
    orders: { primary: ['id'], identity: ['id'] },
    order_items: { primary: ['id'], identity: ['id'] },
    quotation: { primary: ['id'], identity: [] },
    companies: { primary: ['symbol'], identity: [] },
    shipment: { primary: ['shipment_type'], identity: [] },
    products: { primary: ['id'], identity: ['id'] },
    roles: { primary: ['id'], identity: ['id'] },
    payment_methods: { primary: ['id'], identity: ['id'] },
    service_packages: { primary: ['id'], identity: ['id'] },
    service_products: { primary: ['service_id', 'product_id'], identity: [] },
    addon_services: { primary: ['id'], identity: ['id'] },
    reference_menus: { primary: ['id'], identity: ['id'] },
    reference_menu_items: { primary: ['menu_id', 'product_id'], identity: [] }
  }

  app.get('/api/admin/data/:table', requireStaff, requireAdminOnly, async (req, res) => {
    const table = req.params.table
    if (!adminTableConfig[table]) return res.status(404).json({ error: 'Bảng không được hỗ trợ.' })
    const { data, error } = await supabase.from(table).select('*').limit(1000)
    if (error) return res.status(500).json({ error: `Không thể tải bảng ${table}: ${error.message}` })
    return res.json({ table, primaryKey: adminTableConfig[table].primary, rows: data || [] })
  })

  app.post('/api/admin/data/:table', requireStaff, requireAdminOnly, async (req, res) => {
    const table = req.params.table
    const config = adminTableConfig[table]
    if (!config) return res.status(404).json({ error: 'Bảng không được hỗ trợ.' })
    const payload = req.body && typeof req.body.row === 'object' ? req.body.row : req.body
    if (!payload || typeof payload !== 'object') return res.status(400).json({ error: 'Dữ liệu không hợp lệ.' })
    const insertPayload = { ...payload }
    for (const key of config.identity) {
      if (insertPayload[key] === '' || insertPayload[key] == null) delete insertPayload[key]
    }
    const { data, error } = await supabase.from(table).insert(insertPayload).select('*').maybeSingle()
    if (error) return res.status(500).json({ error: `Không thể thêm dòng: ${error.message}` })
    return res.status(201).json({ row: data })
  })

  app.patch('/api/admin/data/:table', requireStaff, requireAdminOnly, async (req, res) => {
    const table = req.params.table
    const config = adminTableConfig[table]
    if (!config) return res.status(404).json({ error: 'Bảng không được hỗ trợ.' })
    const row = req.body?.row
    const key = req.body?.key
    if (!row || typeof row !== 'object' || !key || typeof key !== 'object') return res.status(400).json({ error: 'Thiếu dữ liệu hoặc khóa dòng.' })
    let query = supabase.from(table).update(row).select('*')
    for (const field of config.primary) {
      if (key[field] == null) return res.status(400).json({ error: `Thiếu khóa ${field}.` })
      query = query.eq(field, key[field])
    }
    const { data, error } = await query.maybeSingle()
    if (error) return res.status(500).json({ error: `Không thể cập nhật dòng: ${error.message}` })
    return res.json({ row: data })
  })

  app.delete('/api/admin/data/:table', requireStaff, requireAdminOnly, async (req, res) => {
    const table = req.params.table
    const config = adminTableConfig[table]
    if (!config) return res.status(404).json({ error: 'Bảng không được hỗ trợ.' })
    const key = req.body?.key
    if (!key || typeof key !== 'object') return res.status(400).json({ error: 'Thiếu khóa dòng.' })
    let query = supabase.from(table).delete().select('*')
    for (const field of config.primary) {
      if (key[field] == null) return res.status(400).json({ error: `Thiếu khóa ${field}.` })
      query = query.eq(field, key[field])
    }
    const { data, error } = await query.maybeSingle()
    if (error) return res.status(500).json({ error: `Không thể xóa dòng: ${error.message}` })
    return res.json({ row: data })
  })

  const profileColumns = 'account_id, full_name, phone, address, company_name, updated_at'
  const serviceColumns = 'id, category_id, name, description, price_per_guest, min_guests, image_url, is_featured, tag, unit, lead_time_hours'

  function requireCustomer(req, res, next) {
    const user = getSessionAccount(req)
    if (!user) return res.status(401).json({ error: 'Vui lòng đăng nhập để xem hồ sơ.' })
    if (user.role !== 'customer') return res.status(403).json({ error: 'Chỉ khách hàng mới có hồ sơ này.' })
    req.customer = user
    next()
  }

  function requireStaff(req, res, next) {
    const user = getSessionAccount(req)
    if (!user) return res.status(401).json({ error: 'Vui lòng đăng nhập tài khoản quản trị.' })
    if (!STAFF_ROLES.has(user.role)) return res.status(403).json({ error: 'Bạn không có quyền quản trị.' })
    req.admin = user
    next()
  }

  function requirePermission(permission) {
    return (req, res, next) => {
      const user = req.admin || getSessionAccount(req)
      if (!user) return res.status(401).json({ error: 'Vui lòng đăng nhập tài khoản quản trị.' })
      if (!hasPermission(user.role, permission)) {
        return res.status(403).json({ error: 'Vai trò hiện tại không có quyền thực hiện thao tác này.' })
      }
      req.admin = user
      next()
    }
  }

  function requireAdminOnly(req, res, next) {
    const user = req.admin || getSessionAccount(req)
    if (!user) return res.status(401).json({ error: 'Vui lòng đăng nhập tài khoản quản trị.' })
    if (user.role !== 'admin') {
      return res.status(403).json({ error: 'Chỉ tài khoản admin mới có quyền thực hiện thao tác này.' })
    }
    req.admin = user
    next()
  }

  function parseRecordId(value) {
    const id = Number(value)
    return Number.isSafeInteger(id) && id > 0 ? id : null
  }

  async function assertCategoryExists(categoryId) {
    if (categoryId == null) return true
    const { data, error } = await supabase
      .from('categories')
      .select('id')
      .eq('id', categoryId)
      .maybeSingle()
    if (error) throw error
    return Boolean(data)
  }

  async function syncServiceRelations(serviceId, metadata) {
    const { error: packageDeleteError } = await supabase.from('service_packages').delete().eq('service_id', serviceId)
    if (packageDeleteError) throw packageDeleteError
    const { error: productDeleteError } = await supabase.from('service_products').delete().eq('service_id', serviceId)
    if (productDeleteError) throw productDeleteError

    const packages = Array.isArray(metadata?.packages) ? metadata.packages : []
    if (packages.length) {
      const { error } = await supabase.from('service_packages').insert(
        packages.map((item) => ({
          service_id: serviceId,
          package_name: item.name,
          price: Number(item.price) || 0,
          included_setup: true,
          description: item.description || null
        }))
      )
      if (error) throw error
    }

    const menuNames = [...new Set((Array.isArray(metadata?.sample_menu) ? metadata.sample_menu : []).map((name) => String(name).trim()).filter(Boolean))]
    if (menuNames.length) {
      const { data: products, error } = await supabase
        .from('products')
        .select('id, name')
        .in('name', menuNames)
      if (error) throw error
      if (products?.length) {
        const { error: linkError } = await supabase.from('service_products').insert(
          products.map((product, index) => ({
            service_id: serviceId,
            product_id: product.id,
            display_order: index,
            note: null
          }))
        )
        if (linkError) throw linkError
      }
    }
  }

  function parseCategoryInput(body) {
    if (!body || typeof body !== 'object') return null
    if (typeof body.name !== 'string' || typeof body.slug !== 'string') return null
    if (body.description !== undefined && body.description !== null && typeof body.description !== 'string') return null

    const name = body.name.trim()
    const slug = body.slug.trim().toLowerCase()
    const description = typeof body.description === 'string' ? body.description.trim() : ''
    if (!name || name.length > 150 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 100 || description.length > 1000) {
      return null
    }
    return { name, slug, description: description || null }
  }

  function parseShipmentInput(body) {
    if (!body || typeof body !== 'object') return null
    const shipmentType = typeof body.shipment_type === 'string' ? body.shipment_type.trim() : ''
    const description = typeof body.description === 'string' ? body.description.trim() : ''
    if (!shipmentType || shipmentType.length > 100 || description.length > 1000) return null
    return { shipment_type: shipmentType, description: description || null }
  }

  function parsePaymentMethodInput(body) {
    if (!body || typeof body !== 'object') return null
    const code = typeof body.code === 'string' ? body.code.trim().toUpperCase() : ''
    const name = typeof body.name === 'string' ? body.name.trim() : ''
    const description = typeof body.description === 'string' ? body.description.trim() : ''
    const isActive = body.is_active === true || body.is_active === 'true' || body.is_active === 1
    if (!code || code.length > 100 || !name || name.length > 255 || description.length > 2000) return null
    return { code, name, description: description || null, is_active: isActive }
  }

  function parseVoucherInput(body) {
    if (!body || typeof body !== 'object') return null
    const code = typeof body.code === 'string' ? body.code.trim().toUpperCase() : ''
    const description = typeof body.description === 'string' ? body.description.trim() : ''
    const type = typeof body.type === 'string' ? body.type.trim() : ''
    const value = Number(body.value)
    const minOrder = Number(body.min_order ?? 0)
    const maxDiscount = body.max_discount === null || body.max_discount === '' ? null : Number(body.max_discount)
    const expiryDate = typeof body.expiry_date === 'string' ? body.expiry_date.trim() : ''
    const usageLimit = Number(body.usage_limit)
    const isActive = body.is_active === true || body.is_active === 'true' || body.is_active === 1

    if (!code || code.length > 100 || description.length > 1000) return null
    if (!['percent', 'fixed'].includes(type) || !Number.isFinite(value) || value <= 0) return null
    if (type === 'percent' && value > 100) return null
    if (!Number.isFinite(minOrder) || minOrder < 0) return null
    if (maxDiscount !== null && (!Number.isFinite(maxDiscount) || maxDiscount < 0)) return null
    if (!/^\d{4}-\d{2}-\d{2}$/.test(expiryDate)) return null
    if (!Number.isInteger(usageLimit) || usageLimit < 0) return null

    return {
      code,
      description: description || null,
      type,
      value,
      min_order: minOrder,
      max_discount: maxDiscount,
      expiry_date: expiryDate,
      usage_limit: usageLimit,
      is_active: isActive
    }
  }

  function parseProductInput(body) {
    if (!body || typeof body !== 'object') return null
    const productCode = typeof body.product_code === 'string' ? body.product_code.trim() : ''
    const name = typeof body.name === 'string' ? body.name.trim() : ''
    const description = typeof body.description === 'string' ? body.description.trim() : ''
    const category = typeof body.category === 'string' ? body.category.trim() : ''
    const imageUrl = typeof body.image_url === 'string' ? body.image_url.trim() : ''
    const price = Number(body.price)
    const stockQuantity = Number(body.stock_quantity)
    const isActive = body.is_active === true || body.is_active === 'true' || body.is_active === 1

    if (!productCode || productCode.length > 100 || !name || name.length > 255) return null
    if (description.length > 5000 || category.length > 150 || imageUrl.length > 1000) return null
    if (!Number.isFinite(price) || price < 0 || !Number.isInteger(stockQuantity) || stockQuantity < 0) return null

    return {
      product_code: productCode,
      name,
      description: description || null,
      price,
      stock_quantity: stockQuantity,
      category: category || null,
      image_url: imageUrl || null,
      is_active: isActive
    }
  }

  function parseServiceMetadata(raw) {
    if (!raw || typeof raw !== 'object') {
      return { badge: null, lead_time: '48 giờ', image_alt: null, gallery: [], sample_menu: [], packages: [] }
    }
    const badge = typeof raw.badge === 'string' ? raw.badge.trim().slice(0, 80) || null : null
    const leadTime = typeof raw.lead_time === 'string' ? raw.lead_time.trim().slice(0, 40) || '48 giờ' : '48 giờ'
    const imageAlt = typeof raw.image_alt === 'string' ? raw.image_alt.trim().slice(0, 160) || null : null
    const gallery = Array.isArray(raw.gallery)
      ? raw.gallery.filter((u) => typeof u === 'string' && u.trim()).map((u) => u.trim().slice(0, 500)).slice(0, 12)
      : []
    const sampleMenu = Array.isArray(raw.sample_menu)
      ? raw.sample_menu.filter((m) => typeof m === 'string' && m.trim()).map((m) => m.trim().slice(0, 150)).slice(0, 50)
      : []
    const packages = Array.isArray(raw.packages)
      ? raw.packages
          .map((p) => ({
            name: typeof p?.name === 'string' ? p.name.trim().slice(0, 80) : '',
            price: Math.max(0, Number(p?.price) || 0),
            unit: typeof p?.unit === 'string' ? p.unit.trim().slice(0, 20) || '/khách' : '/khách',
            description: typeof p?.description === 'string' ? p.description.trim().slice(0, 300) : '',
            is_recommended: Boolean(p?.is_recommended)
          }))
          .filter((p) => p.name)
          .slice(0, 12)
      : []

    return { badge, lead_time: leadTime, image_alt: imageAlt, gallery, sample_menu: sampleMenu, packages }
  }

  function parseServiceInput(body) {
    if (!body || typeof body !== 'object') return null
    const name = typeof body.name === 'string' ? body.name.trim() : ''
    const description = typeof body.description === 'string' ? body.description.trim() : ''
    const imageUrl = typeof body.image_url === 'string' ? body.image_url.trim() : ''
    const hasCategory = body.category_id !== undefined && body.category_id !== null && body.category_id !== ''
    const categoryId = hasCategory ? parseRecordId(body.category_id) : null
    const pricePerGuest = Number(body.price_per_guest)
    const minGuests = Number(body.min_guests)
    const isFeatured = body.is_featured === true || body.is_featured === 'true' || body.is_featured === 1
    const metadata = parseServiceMetadata(body.metadata)
    const leadTimeMatch = String(metadata.lead_time || '').match(/\d+/)
    const leadTimeHours = leadTimeMatch ? Number(leadTimeMatch[0]) : 24
    const tag = metadata.badge || null
    const unit = typeof body.unit === 'string' && body.unit.trim() ? body.unit.trim() : 'khách'

    if (!name || name.length > 150) return null
    if (description.length > 1500 || imageUrl.length > 500) return null
    if (hasCategory && !categoryId) return null
    if (!Number.isFinite(pricePerGuest) || pricePerGuest < 0) return null
    if (!Number.isInteger(minGuests) || minGuests < 1) return null
    if (!Number.isInteger(leadTimeHours) || leadTimeHours < 0) return null

    return {
      category_id: categoryId,
      name,
      description: description || null,
      image_url: imageUrl || null,
      price_per_guest: pricePerGuest,
      min_guests: minGuests,
      is_featured: isFeatured,
      tag,
      unit,
      lead_time_hours: leadTimeHours,
      metadata
    }
  }

  function parseProfileFields(body) {
    const b = body && typeof body === 'object' ? body : {}
    if (
      typeof b.full_name !== 'string' ||
      (b.phone !== undefined && b.phone !== null && typeof b.phone !== 'string') ||
      (b.address !== undefined && b.address !== null && typeof b.address !== 'string') ||
      (b.company_name !== undefined && b.company_name !== null && typeof b.company_name !== 'string')
    ) {
      return null
    }
    const fullName = b.full_name.trim()
    const phone = (b.phone || '').trim()
    const address = (b.address || '').trim()
    const companyName = (b.company_name || '').trim()
    if (!fullName || fullName.length > 150 || phone.length > 30 || address.length > 500 || companyName.length > 150) {
      return null
    }
    return {
      full_name: fullName,
      phone: phone || null,
      address: address || null,
      company_name: companyName || null,
      updated_at: new Date().toISOString()
    }
  }

  app.get('/api/admin/customers', requireStaff, requirePermission('customers:read'), async (_req, res) => {
    const { data: customers, error } = await supabase
      .from('accounts')
      .select('id, username, email, is_active, created_at, profiles(account_id, full_name, phone, address, company_name, updated_at)')
      .eq('role', 'customer')
      .order('created_at', { ascending: false })

    if (error) {
      console.error('Supabase admin customer lookup failed:', error.message)
      return res.status(500).json({ error: 'Không thể tải danh sách khách hàng.' })
    }
    return res.json({ customers })
  })

  app.post('/api/admin/customers', requireStaff, requireAdminOnly, async (req, res) => {
    const body = req.body && typeof req.body === 'object' ? req.body : {}
    const username = typeof body.username === 'string' ? body.username.trim() : ''
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
    const password = typeof body.password === 'string' ? body.password : ''

    if (!username || username.length > 80 || !email || email.length > 254 || password.length < 8) {
      return res.status(400).json({ error: 'Thông tin khách hàng không hợp lệ (mật khẩu tối thiểu 8 ký tự).' })
    }

    const passwordHash = await bcrypt.hash(password, 10)
    const { data: account, error } = await supabase
      .from('accounts')
      .insert({ username, email, password_hash: passwordHash, role: 'customer', is_active: true })
      .select('id, username, email, role, is_active, created_at')
      .single()

    if (error) {
      if (error.code === '23505') return res.status(409).json({ error: 'Email hoặc username đã tồn tại.' })
      console.error('Supabase create customer failed:', error)
      return res.status(500).json({ error: 'Không thể thêm khách hàng.' })
    }
    return res.status(201).json({ customer: account })
  })

  app.patch('/api/admin/customers/:id', requireStaff, requirePermission('customers:write'), async (req, res) => {
    const accountId = parseRecordId(req.params.id)
    if (!accountId) return res.status(400).json({ error: 'Mã khách hàng không hợp lệ.' })

    const fields = parseProfileFields(req.body)
    if (!fields) {
      return res.status(400).json({ error: 'Vui lòng kiểm tra họ tên, số điện thoại, địa chỉ và tên công ty.' })
    }

    const { data: account, error: accountError } = await supabase
      .from('accounts')
      .select('id')
      .eq('id', accountId)
      .eq('role', 'customer')
      .maybeSingle()

    if (accountError) return res.status(500).json({ error: 'Không thể xác minh khách hàng.' })
    if (!account) return res.status(404).json({ error: 'Không tìm thấy khách hàng.' })

    const { data: profile, error } = await supabase
      .from('profiles')
      .upsert({ account_id: accountId, ...fields }, { onConflict: 'account_id' })
      .select(profileColumns)
      .single()

    if (error) return res.status(500).json({ error: 'Không thể cập nhật thông tin khách hàng.' })
    return res.json({ profile })
  })

  app.delete('/api/admin/customers/:id', requireStaff, requireAdminOnly, async (req, res) => {
    const accountId = parseRecordId(req.params.id)
    if (!accountId) return res.status(400).json({ error: 'Mã khách hàng không hợp lệ.' })

    const { data: account, error } = await supabase
      .from('accounts')
      .delete()
      .eq('id', accountId)
      .eq('role', 'customer')
      .select('id')
      .maybeSingle()

    if (error) {
      console.error('Supabase delete customer failed:', error)
      return res.status(500).json({ error: 'Không thể xóa khách hàng.' })
    }
    if (!account) return res.status(404).json({ error: 'Không tìm thấy khách hàng.' })
    return res.json({ success: true })
  })

  app.get('/api/admin/orders', requireStaff, requirePermission('orders:read'), async (_req, res) => {
    const { data: orders, error } = await supabase
      .from('orders')
      .select('id, order_code, account_id, event_date, setup_time_slot, event_address, district, guest_count, subtotal, discount_amount, total_amount, order_status, payment_status, payment_method_id, notes, shipment_type, created_at, order_items(id, service_name, package_name, quantity, line_total)')
      .order('created_at', { ascending: false })

    if (error) return res.status(500).json({ error: 'Không thể tải danh sách đơn hàng.' })
    if (!orders.length) return res.json({ orders: [] })

    const accountIds = [...new Set(orders.map((order) => order.account_id))]
    const [accountsResult, profilesResult, shipmentsResult, paymentMethodsResult] = await Promise.all([
      supabase.from('accounts').select('id, username, email').in('id', accountIds),
      supabase.from('profiles').select('account_id, full_name, phone').in('account_id', accountIds),
      supabase.from('shipment').select('shipment_type, description'),
      supabase.from('payment_methods').select('id, code, name')
    ])

    if (accountsResult.error || profilesResult.error || shipmentsResult.error || paymentMethodsResult.error) {
      return res.status(500).json({ error: 'Không thể tải thông tin khách hàng của đơn hàng.' })
    }

    const accountsById = new Map(accountsResult.data.map((a) => [String(a.id), a]))
    const profilesByAccountId = new Map(profilesResult.data.map((p) => [String(p.account_id), p]))
    const shipmentsByType = new Map((shipmentsResult.data || []).map((shipment) => [String(shipment.shipment_type), shipment.description]))
    const paymentMethodsById = new Map((paymentMethodsResult.data || []).map((method) => [String(method.id), method]))

    return res.json({
      orders: orders.map((order) => ({
        ...order,
        shipment_description: shipmentsByType.get(String(order.shipment_type)) || null,
        payment_method: paymentMethodsById.get(String(order.payment_method_id)) || null,
        customer: {
          ...accountsById.get(String(order.account_id)),
          ...profilesByAccountId.get(String(order.account_id))
        }
      }))
    })
  })

  app.get('/api/admin/bookings', requireStaff, requirePermission('bookings:read'), async (_req, res) => {
    const { data: bookings, error } = await supabase
      .from('bookings')
      .select('id, customer_name, company_name, phone, email, service_id, event_date, event_time, location, guest_count, total_price, notes, status, created_at')
      .order('created_at', { ascending: false })

    if (error) return res.status(500).json({ error: 'Không thể tải các yêu cầu đặt tiệc cũ.' })
    if (!bookings.length) return res.json({ bookings: [] })

    const serviceIds = [...new Set(bookings.map((b) => b.service_id).filter(Boolean))]
    let servicesById = new Map()
    if (serviceIds.length) {
      const { data: services, error: serviceError } = await supabase
        .from('services')
        .select('id, name')
        .in('id', serviceIds)
      if (serviceError) return res.status(500).json({ error: 'Không thể tải thông tin dịch vụ của yêu cầu đặt tiệc.' })
      servicesById = new Map(services.map((s) => [String(s.id), s.name]))
    }

    return res.json({
      bookings: bookings.map((b) => ({ ...b, service_name: servicesById.get(String(b.service_id)) || null }))
    })
  })

  app.patch('/api/admin/orders/:id/status', requireStaff, requirePermission('orders:update'), async (req, res) => {
    const orderId = parseRecordId(req.params.id)
    const requestedStatus = req.body && req.body.order_status
    const validStatuses = ['pending', 'assigned', 'setting_up', 'completed', 'cancelled']
    if (!orderId || !validStatuses.includes(requestedStatus)) {
      return res.status(400).json({ error: 'Mã đơn hàng hoặc trạng thái không hợp lệ.' })
    }

    const { data: currentOrder, error: lookupError } = await supabase
      .from('orders')
      .select('id, order_status')
      .eq('id', orderId)
      .maybeSingle()

    if (lookupError) return res.status(500).json({ error: 'Không thể xác minh đơn hàng.' })
    if (!currentOrder) return res.status(404).json({ error: 'Không tìm thấy đơn hàng.' })

    const transitions = {
      pending: ['assigned', 'cancelled'],
      assigned: ['setting_up', 'cancelled'],
      setting_up: ['completed', 'cancelled'],
      completed: [],
      cancelled: []
    }
    if (
      requestedStatus !== currentOrder.order_status &&
      !(transitions[currentOrder.order_status] || []).includes(requestedStatus)
    ) {
      return res.status(409).json({ error: 'Trạng thái đơn hàng không thể chuyển theo luồng hiện tại.' })
    }
    if (requestedStatus === currentOrder.order_status) return res.json({ order: currentOrder })

    const { data: order, error } = await supabase
      .from('orders')
      .update({ order_status: requestedStatus, updated_at: new Date().toISOString() })
      .eq('id', orderId)
      .select('id, order_code, order_status, updated_at')
      .single()

    if (error) return res.status(500).json({ error: 'Không thể cập nhật trạng thái đơn hàng.' })
    return res.json({ order })
  })

  app.get('/api/admin/categories', requireStaff, requirePermission('categories:read'), async (_req, res) => {
    const [categoriesResult, servicesResult] = await Promise.all([
      supabase.from('categories').select('id, name, slug, description, created_at').order('name'),
      supabase.from('services').select('id, category_id')
    ])

    if (categoriesResult.error || servicesResult.error) {
      return res.status(500).json({ error: 'Không thể tải danh mục sản phẩm.' })
    }

    const countByCategoryId = new Map()
    for (const service of servicesResult.data || []) {
      if (service.category_id == null) continue
      const key = String(service.category_id)
      countByCategoryId.set(key, (countByCategoryId.get(key) || 0) + 1)
    }

    const categories = (categoriesResult.data || []).map((category, index) => ({
      ...category,
      sort_order: index + 1,
      services_count: countByCategoryId.get(String(category.id)) || 0
    }))

    return res.json({ categories })
  })

  app.post('/api/admin/categories', requireStaff, requirePermission('categories:write'), async (req, res) => {
    const categoryInput = parseCategoryInput(req.body)
    if (!categoryInput) return res.status(400).json({ error: 'Tên, slug hoặc mô tả danh mục không hợp lệ.' })

    const { data: category, error } = await supabase
      .from('categories')
      .insert(categoryInput)
      .select('id, name, slug, description, created_at')
      .single()

    if (error) {
      if (error.code === '23505') return res.status(409).json({ error: 'Slug danh mục đã tồn tại.' })
      return res.status(500).json({ error: 'Không thể tạo danh mục.' })
    }
    return res.status(201).json({ category: { ...category, sort_order: 0, services_count: 0 } })
  })

  app.patch('/api/admin/categories/:id', requireStaff, requirePermission('categories:write'), async (req, res) => {
    const categoryId = parseRecordId(req.params.id)
    const categoryInput = parseCategoryInput(req.body)
    if (!categoryId || !categoryInput) return res.status(400).json({ error: 'Mã hoặc dữ liệu danh mục không hợp lệ.' })

    const { data: category, error } = await supabase
      .from('categories')
      .update(categoryInput)
      .eq('id', categoryId)
      .select('id, name, slug, description, created_at')
      .maybeSingle()

    if (error) {
      if (error.code === '23505') return res.status(409).json({ error: 'Slug danh mục đã tồn tại.' })
      return res.status(500).json({ error: 'Không thể cập nhật danh mục.' })
    }
    if (!category) return res.status(404).json({ error: 'Không tìm thấy danh mục.' })
    return res.json({ category })
  })

  app.delete('/api/admin/categories/:id', requireStaff, requirePermission('categories:write'), async (req, res) => {
    const categoryId = parseRecordId(req.params.id)
    if (!categoryId) return res.status(400).json({ error: 'Mã danh mục không hợp lệ.' })

    const { data: category, error } = await supabase
      .from('categories')
      .delete()
      .eq('id', categoryId)
      .select('id')
      .maybeSingle()

    if (error) return res.status(500).json({ error: 'Không thể xóa danh mục.' })
    if (!category) return res.status(404).json({ error: 'Không tìm thấy danh mục.' })
    return res.json({ success: true })
  })

  app.get('/api/admin/shipments', requireStaff, requirePermission('shipments:read'), async (_req, res) => {
    const { data: shipments, error } = await supabase
      .from('shipment')
      .select('shipment_type, description')
      .order('shipment_type')

    if (error) return res.status(500).json({ error: 'Không thể tải danh mục vận chuyển.' })
    return res.json({ shipments: shipments || [] })
  })

  app.post('/api/admin/shipments', requireStaff, requirePermission('shipments:write'), async (req, res) => {
    const payload = parseShipmentInput(req.body)
    if (!payload) return res.status(400).json({ error: 'Dữ liệu hình thức vận chuyển không hợp lệ.' })

    const { data: shipment, error } = await supabase
      .from('shipment')
      .insert(payload)
      .select('shipment_type, description')
      .single()

    if (error) {
      if (error.code === '23505') return res.status(409).json({ error: 'Loại vận chuyển đã tồn tại.' })
      return res.status(500).json({ error: 'Không thể tạo hình thức vận chuyển.' })
    }
    return res.status(201).json({ shipment })
  })

  app.patch('/api/admin/shipments/:shipmentType', requireStaff, requirePermission('shipments:write'), async (req, res) => {
    const shipmentType = String(req.params.shipmentType || '').trim()
    const payload = parseShipmentInput(req.body)
    if (!shipmentType || !payload) return res.status(400).json({ error: 'Loại hoặc dữ liệu vận chuyển không hợp lệ.' })

    const { data: shipment, error } = await supabase
      .from('shipment')
      .update({ description: payload.description })
      .eq('shipment_type', shipmentType)
      .select('shipment_type, description')
      .maybeSingle()

    if (error) return res.status(500).json({ error: 'Không thể cập nhật hình thức vận chuyển.' })
    if (!shipment) return res.status(404).json({ error: 'Không tìm thấy hình thức vận chuyển.' })
    return res.json({ shipment })
  })

  app.delete('/api/admin/shipments/:shipmentType', requireStaff, requirePermission('shipments:write'), async (req, res) => {
    const shipmentType = String(req.params.shipmentType || '').trim()
    if (!shipmentType) return res.status(400).json({ error: 'Loại vận chuyển không hợp lệ.' })

    const { data: shipment, error } = await supabase
      .from('shipment')
      .delete()
      .eq('shipment_type', shipmentType)
      .select('shipment_type')
      .maybeSingle()

    if (error) return res.status(500).json({ error: 'Không thể xóa hình thức vận chuyển.' })
    if (!shipment) return res.status(404).json({ error: 'Không tìm thấy hình thức vận chuyển.' })
    return res.json({ success: true })
  })

  app.get('/api/admin/payment-methods', requireStaff, requirePermission('payments:read'), async (_req, res) => {
    const { data: methods, error } = await supabase
      .from('payment_methods')
      .select('id, code, name, description, is_active, created_at')
      .order('created_at', { ascending: false })

    if (error) return res.status(500).json({ error: 'Không thể tải hình thức thanh toán.' })
    return res.json({ paymentMethods: methods || [] })
  })

  app.post('/api/admin/payment-methods', requireStaff, requirePermission('payments:write'), async (req, res) => {
    const payload = parsePaymentMethodInput(req.body)
    if (!payload) return res.status(400).json({ error: 'Dữ liệu hình thức thanh toán không hợp lệ.' })

    const { data: method, error } = await supabase
      .from('payment_methods')
      .insert(payload)
      .select('id, code, name, description, is_active, created_at')
      .single()

    if (error) {
      if (error.code === '23505') return res.status(409).json({ error: 'Mã hình thức thanh toán đã tồn tại.' })
      return res.status(500).json({ error: 'Không thể thêm hình thức thanh toán.' })
    }
    return res.status(201).json({ paymentMethod: method })
  })

  app.patch('/api/admin/payment-methods/:id', requireStaff, requirePermission('payments:write'), async (req, res) => {
    const methodId = parseRecordId(req.params.id)
    const payload = parsePaymentMethodInput(req.body)
    if (!methodId || !payload) return res.status(400).json({ error: 'Mã hoặc dữ liệu hình thức thanh toán không hợp lệ.' })

    const { data: method, error } = await supabase
      .from('payment_methods')
      .update(payload)
      .eq('id', methodId)
      .select('id, code, name, description, is_active, created_at')
      .maybeSingle()

    if (error) {
      if (error.code === '23505') return res.status(409).json({ error: 'Mã hình thức thanh toán đã tồn tại.' })
      return res.status(500).json({ error: 'Không thể cập nhật hình thức thanh toán.' })
    }
    if (!method) return res.status(404).json({ error: 'Không tìm thấy hình thức thanh toán.' })
    return res.json({ paymentMethod: method })
  })

  app.delete('/api/admin/payment-methods/:id', requireStaff, requirePermission('payments:write'), async (req, res) => {
    const methodId = parseRecordId(req.params.id)
    if (!methodId) return res.status(400).json({ error: 'Mã hình thức thanh toán không hợp lệ.' })

    const { data: method, error } = await supabase
      .from('payment_methods')
      .delete()
      .eq('id', methodId)
      .select('id')
      .maybeSingle()

    if (error) return res.status(500).json({ error: 'Không thể xóa hình thức thanh toán.' })
    if (!method) return res.status(404).json({ error: 'Không tìm thấy hình thức thanh toán.' })
    return res.json({ success: true })
  })

  app.get('/api/admin/vouchers', requireStaff, requirePermission('vouchers:read'), async (_req, res) => {
    const { data: vouchers, error } = await supabase
      .from('vouchers')
      .select('id, code, description, type, value, min_order, max_discount, expiry_date, usage_limit, used_count, is_active, created_at')
      .order('created_at', { ascending: false })

    if (error) return res.status(500).json({ error: 'Không thể tải danh sách voucher.' })
    return res.json({ vouchers: vouchers || [] })
  })

  app.post('/api/admin/vouchers', requireStaff, requirePermission('vouchers:write'), async (req, res) => {
    const payload = parseVoucherInput(req.body)
    if (!payload) return res.status(400).json({ error: 'Dữ liệu voucher không hợp lệ.' })

    const { data: voucher, error } = await supabase
      .from('vouchers')
      .insert({ ...payload, used_count: 0 })
      .select('id, code, description, type, value, min_order, max_discount, expiry_date, usage_limit, used_count, is_active, created_at')
      .single()

    if (error) {
      if (error.code === '23505') return res.status(409).json({ error: 'Mã voucher đã tồn tại.' })
      return res.status(500).json({ error: 'Không thể thêm voucher.' })
    }
    return res.status(201).json({ voucher })
  })

  app.patch('/api/admin/vouchers/:id', requireStaff, requirePermission('vouchers:write'), async (req, res) => {
    const voucherId = parseRecordId(req.params.id)
    const payload = parseVoucherInput(req.body)
    if (!voucherId || !payload) return res.status(400).json({ error: 'Mã hoặc dữ liệu voucher không hợp lệ.' })

    const { data: voucher, error } = await supabase
      .from('vouchers')
      .update(payload)
      .eq('id', voucherId)
      .select('id, code, description, type, value, min_order, max_discount, expiry_date, usage_limit, used_count, is_active, created_at')
      .maybeSingle()

    if (error) {
      if (error.code === '23505') return res.status(409).json({ error: 'Mã voucher đã tồn tại.' })
      return res.status(500).json({ error: 'Không thể cập nhật voucher.' })
    }
    if (!voucher) return res.status(404).json({ error: 'Không tìm thấy voucher.' })
    return res.json({ voucher })
  })

  app.delete('/api/admin/vouchers/:id', requireStaff, requirePermission('vouchers:write'), async (req, res) => {
    const voucherId = parseRecordId(req.params.id)
    if (!voucherId) return res.status(400).json({ error: 'Mã voucher không hợp lệ.' })

    const { data: voucher, error } = await supabase
      .from('vouchers')
      .delete()
      .eq('id', voucherId)
      .select('id')
      .maybeSingle()

    if (error) return res.status(500).json({ error: 'Không thể xóa voucher.' })
    if (!voucher) return res.status(404).json({ error: 'Không tìm thấy voucher.' })
    return res.json({ success: true })
  })

  app.get('/api/admin/products', requireStaff, requirePermission('products:read'), async (_req, res) => {
    const { data: products, error } = await supabase
      .from('products')
      .select('id, product_code, name, description, price, stock_quantity, category, image_url, is_active, created_at, updated_at')
      .order('created_at', { ascending: false })

    if (error) return res.status(500).json({ error: 'Không thể tải danh sách sản phẩm.' })
    return res.json({ products: products || [] })
  })

  app.post('/api/admin/products', requireStaff, requirePermission('products:write'), async (req, res) => {
    const payload = parseProductInput(req.body)
    if (!payload) return res.status(400).json({ error: 'Dữ liệu sản phẩm không hợp lệ.' })

    const { data: product, error } = await supabase
      .from('products')
      .insert(payload)
      .select('id, product_code, name, description, price, stock_quantity, category, image_url, is_active, created_at, updated_at')
      .single()

    if (error) {
      if (error.code === '23505') return res.status(409).json({ error: 'Mã sản phẩm đã tồn tại.' })
      return res.status(500).json({ error: 'Không thể tạo sản phẩm.' })
    }
    return res.status(201).json({ product })
  })

  app.patch('/api/admin/products/:id', requireStaff, requirePermission('products:write'), async (req, res) => {
    const productId = parseRecordId(req.params.id)
    const payload = parseProductInput(req.body)
    if (!productId || !payload) return res.status(400).json({ error: 'Mã hoặc dữ liệu sản phẩm không hợp lệ.' })

    const { data: product, error } = await supabase
      .from('products')
      .update({ ...payload, updated_at: new Date().toISOString() })
      .eq('id', productId)
      .select('id, product_code, name, description, price, stock_quantity, category, image_url, is_active, created_at, updated_at')
      .maybeSingle()

    if (error) {
      if (error.code === '23505') return res.status(409).json({ error: 'Mã sản phẩm đã tồn tại.' })
      return res.status(500).json({ error: 'Không thể cập nhật sản phẩm.' })
    }
    if (!product) return res.status(404).json({ error: 'Không tìm thấy sản phẩm.' })
    return res.json({ product })
  })

  app.delete('/api/admin/products/:id', requireStaff, requirePermission('products:write'), async (req, res) => {
    const productId = parseRecordId(req.params.id)
    if (!productId) return res.status(400).json({ error: 'Mã sản phẩm không hợp lệ.' })

    const { data: product, error } = await supabase
      .from('products')
      .delete()
      .eq('id', productId)
      .select('id')
      .maybeSingle()

    if (error) return res.status(500).json({ error: 'Không thể xóa sản phẩm.' })
    if (!product) return res.status(404).json({ error: 'Không tìm thấy sản phẩm.' })
    return res.json({ success: true })
  })

  app.post('/api/admin/services', requireStaff, requirePermission('services:write'), async (req, res) => {
    const payload = parseServiceInput(req.body)
    if (!payload) return res.status(400).json({ error: 'Dữ liệu gói dịch vụ không hợp lệ.' })
    const { metadata, ...servicePayload } = payload

    try {
      if (!(await assertCategoryExists(payload.category_id))) {
        return res.status(400).json({ error: 'Danh mục liên kết không tồn tại.' })
      }
    } catch {
      return res.status(500).json({ error: 'Không thể xác minh danh mục.' })
    }

    const { data: service, error } = await supabase
      .from('services')
      .insert(servicePayload)
      .select(serviceColumns)
      .single()

    if (error) return res.status(500).json({ error: 'Không thể tạo gói dịch vụ.' })
    try {
      await syncServiceRelations(service.id, metadata)
    } catch (relationError) {
      return res.status(500).json({ error: `Đã tạo dịch vụ nhưng không thể lưu gói/món: ${relationError.message}` })
    }
    return res.status(201).json({ service })
  })

  app.patch('/api/admin/services/:id', requireStaff, requirePermission('services:write'), async (req, res) => {
    const serviceId = parseRecordId(req.params.id)
    const payload = parseServiceInput(req.body)
    if (!serviceId || !payload) return res.status(400).json({ error: 'Mã hoặc dữ liệu gói dịch vụ không hợp lệ.' })
    const { metadata, ...servicePayload } = payload

    try {
      if (!(await assertCategoryExists(payload.category_id))) {
        return res.status(400).json({ error: 'Danh mục liên kết không tồn tại.' })
      }
    } catch {
      return res.status(500).json({ error: 'Không thể xác minh danh mục.' })
    }

    const { data: service, error } = await supabase
      .from('services')
      .update(servicePayload)
      .eq('id', serviceId)
      .select(serviceColumns)
      .maybeSingle()

    if (error) return res.status(500).json({ error: 'Không thể cập nhật gói dịch vụ.' })
    if (!service) return res.status(404).json({ error: 'Không tìm thấy gói dịch vụ.' })
    try {
      await syncServiceRelations(serviceId, metadata)
    } catch (relationError) {
      return res.status(500).json({ error: `Đã cập nhật dịch vụ nhưng không thể lưu gói/món: ${relationError.message}` })
    }
    return res.json({ service })
  })

  app.delete('/api/admin/services/:id', requireStaff, requirePermission('services:write'), async (req, res) => {
    const serviceId = parseRecordId(req.params.id)
    if (!serviceId) return res.status(400).json({ error: 'Mã gói dịch vụ không hợp lệ.' })

    const { data: service, error } = await supabase
      .from('services')
      .delete()
      .eq('id', serviceId)
      .select('id')
      .maybeSingle()

    if (error) return res.status(500).json({ error: 'Không thể xóa gói dịch vụ.' })
    if (!service) return res.status(404).json({ error: 'Không tìm thấy gói dịch vụ.' })
    return res.json({ success: true })
  })

  app.get('/api/admin/users', requireStaff, requireAdminOnly, async (_req, res) => {
    const { data: users, error } = await supabase
      .from('accounts')
      .select('id, username, email, role, is_active, created_at')
      .order('created_at', { ascending: false })

    if (error) return res.status(500).json({ error: 'Không thể tải danh sách tài khoản.' })
    return res.json({ users })
  })

  app.post('/api/admin/users', requireStaff, requireAdminOnly, async (req, res) => {
    const body = req.body && typeof req.body === 'object' ? req.body : {}
    const username = typeof body.username === 'string' ? body.username.trim() : ''
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
    const password = typeof body.password === 'string' ? body.password : ''
    const role = typeof body.role === 'string' ? body.role.trim().toLowerCase() : ''

    if (!ALLOWED_ROLES.has(role)) {
      return res.status(400).json({ error: 'Vai trò không hợp lệ.' })
    }
    if (!username || username.length > 80 || !email || email.length > 254 || password.length < 8) {
      return res.status(400).json({ error: 'Thông tin tài khoản không hợp lệ (mật khẩu tối thiểu 8 ký tự).' })
    }

    const passwordHash = await bcrypt.hash(password, 10)
    if (!passwordHash || !passwordHash.startsWith('$2')) {
      return res.status(500).json({ error: 'Không thể mã hóa mật khẩu khi tạo tài khoản.' })
    }
    const { data: user, error } = await supabase
      .from('accounts')
      .insert({ username, email, password_hash: passwordHash, role, is_active: true })
      .select('id, username, email, role, is_active, created_at')
      .single()

    if (error) {
      if (error.code === '23505') return res.status(409).json({ error: 'Email hoặc username đã tồn tại.' })
      if (error.code === '23514' || String(error.message || '').includes('accounts_role_check')) {
        return res.status(500).json({ error: 'Lỗi CHECK role accounts_role_check. Hãy chạy database/sync_accounts_roles.sql trong Supabase rồi thử lại.' })
      }
      console.error('Supabase create account failed:', {
        code: error.code,
        message: error.message,
        details: error.details,
        hint: error.hint
      })
      const detail = [error.message, error.details, error.hint].filter(Boolean).join(' | ').slice(0, 500)
      return res.status(500).json({ error: detail ? `Không thể tạo tài khoản: ${detail}` : 'Không thể tạo tài khoản.' })
    }
    return res.status(201).json({ user })
  })

  app.patch('/api/admin/users/:id', requireStaff, requirePermission('*'), async (req, res) => {
    const targetId = parseRecordId(req.params.id)
    const body = req.body && typeof req.body === 'object' ? req.body : {}
    if (!targetId) return res.status(400).json({ error: 'Mã tài khoản không hợp lệ.' })

    const updates = {}
    if (body.role !== undefined) {
      const role = typeof body.role === 'string' ? body.role.trim().toLowerCase() : ''
      if (!ALLOWED_ROLES.has(role)) return res.status(400).json({ error: 'Vai trò không hợp lệ.' })
      updates.role = role
    }
    if (body.is_active !== undefined) {
      updates.is_active = body.is_active === true || body.is_active === 'true' || body.is_active === 1
    }
    if (!Object.keys(updates).length) return res.status(400).json({ error: 'Không có trường nào để cập nhật.' })

    const { data: user, error } = await supabase
      .from('accounts')
      .update(updates)
      .eq('id', targetId)
      .select('id, username, email, role, is_active, created_at')
      .maybeSingle()

    if (error) {
      console.error('Supabase update account failed:', {
        targetId,
        updates,
        code: error.code,
        message: error.message,
        details: error.details,
        hint: error.hint
      })
      const detail = [error.message, error.details, error.hint].filter(Boolean).join(' | ').slice(0, 500)
      return res.status(500).json({ error: detail ? `Không thể cập nhật tài khoản: ${detail}` : 'Không thể cập nhật tài khoản.' })
    }
    if (!user) return res.status(404).json({ error: 'Không tìm thấy tài khoản.' })
    return res.json({ user })
  })

  app.delete('/api/admin/users/:id', requireStaff, requireAdminOnly, async (req, res) => {
    const targetId = parseRecordId(req.params.id)
    if (!targetId) return res.status(400).json({ error: 'Mã tài khoản không hợp lệ.' })
    if (String(targetId) === String(req.admin.id)) return res.status(400).json({ error: 'Không thể tự xóa tài khoản đang đăng nhập.' })

    const { data: user, error } = await supabase
      .from('accounts')
      .delete()
      .eq('id', targetId)
      .select('id')
      .maybeSingle()

    if (error) {
      console.error('Supabase delete account failed:', {
        targetId,
        code: error.code,
        message: error.message,
        details: error.details,
        hint: error.hint
      })
      const detail = [error.message, error.details, error.hint].filter(Boolean).join(' | ').slice(0, 500)
      return res.status(500).json({ error: detail ? `Không thể xóa tài khoản: ${detail}` : 'Không thể xóa tài khoản.' })
    }
    if (!user) return res.status(404).json({ error: 'Không tìm thấy tài khoản.' })
    return res.json({ success: true })
  })

  app.patch('/api/admin/users/:id/password', requireStaff, requireAdminOnly, async (req, res) => {
    const targetId = parseRecordId(req.params.id)
    const body = req.body && typeof req.body === 'object' ? req.body : {}
    const newPassword = typeof body.password === 'string' ? body.password : ''

    if (!targetId) {
      return res.status(400).json({ error: 'Mã tài khoản không hợp lệ.' })
    }
    if (newPassword.length < 8 || Buffer.byteLength(newPassword, 'utf8') > 72) {
      return res.status(400).json({ error: 'Mật khẩu mới phải từ 8 ký tự và tối đa 72 byte.' })
    }

    const passwordHash = await bcrypt.hash(newPassword, 10)
    if (!passwordHash || !passwordHash.startsWith('$2')) {
      return res.status(500).json({ error: 'Không thể mã hóa mật khẩu mới.' })
    }
    const { data: user, error } = await supabase
      .from('accounts')
      .update({ password_hash: passwordHash })
      .eq('id', targetId)
      .select('id, username, email, role, is_active, created_at')
      .maybeSingle()

    if (error) return res.status(500).json({ error: 'Không thể cập nhật mật khẩu.' })
    if (!user) return res.status(404).json({ error: 'Không tìm thấy tài khoản.' })
    return res.json({ success: true, user })
  })

  const bookingDistricts = {
    q7: { name: 'Quận 7', fee: 300000 },
    q4: { name: 'Quận 4', fee: 350000 },
    q1: { name: 'Quận 1', fee: 350000 },
    q8: { name: 'Quận 8', fee: 350000 },
    nhabe: { name: 'Huyện Nhà Bè', fee: 350000 },
    q3: { name: 'Quận 3', fee: 400000 },
    q5: { name: 'Quận 5', fee: 400000 },
    q10: { name: 'Quận 10', fee: 400000 },
    q11: { name: 'Quận 11', fee: 400000 },
    binhthanh: { name: 'Quận Bình Thạnh', fee: 400000 },
    phunhuan: { name: 'Quận Phú Nhuận', fee: 400000 },
    tanbinh: { name: 'Quận Tân Bình', fee: 400000 },
    thuduc: { name: 'TP. Thủ Đức', fee: 420000 },
    q6: { name: 'Quận 6', fee: 450000 },
    tanphu: { name: 'Quận Tân Phú', fee: 450000 },
    govap: { name: 'Quận Gò Vấp', fee: 450000 },
    binhtan: { name: 'Quận Bình Tân', fee: 500000 },
    q12: { name: 'Quận 12', fee: 500000 },
    binhchanh: { name: 'Huyện Bình Chánh', fee: 500000 },
    hocmon: { name: 'Huyện Hóc Môn', fee: 500000 },
    cuchi: { name: 'Huyện Củ Chi', fee: 500000 },
    cangio: { name: 'Huyện Cần Giờ', fee: 500000 }
  }
  const bookingAddons = {
    staff: { name: 'Nhân sự trực tiệc tại chỗ', price: 100000, max: 12 },
    flower: { name: 'Bình hoa tươi trang trí bàn tiệc', price: 100000, max: 20 },
    vipSet: { name: 'Bộ khay kệ tầng & ấm tách sứ VIP', price: 150000, max: 10 },
    standee: { name: 'Bảng tên sự kiện / Menu để bàn in màu', price: 80000, max: 10 }
  }

  app.post('/api/orders', requireCustomer, async (req, res) => {
    const body = req.body && typeof req.body === 'object' ? req.body : {}
    const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : ''
    const phone = typeof body.phone === 'string' ? body.phone.trim() : ''
    const company = typeof body.company === 'string' ? body.company.trim() : ''
    const eventDate = typeof body.eventDate === 'string' ? body.eventDate.trim() : ''
    const setupTimeSlot = typeof body.setupTimeSlot === 'string' ? body.setupTimeSlot.trim() : ''
    const eventAddress = typeof body.eventAddress === 'string' ? body.eventAddress.trim() : ''
    const notes = typeof body.notes === 'string' ? body.notes.trim() : ''
    const district = typeof body.districtId === 'string' &&
      Object.prototype.hasOwnProperty.call(bookingDistricts, body.districtId)
      ? bookingDistricts[body.districtId]
      : null

    if (!fullName || fullName.length > 150 || !/^0\d{9}$/.test(phone) ||
      company.length > 150 || !/^\d{4}-\d{2}-\d{2}$/.test(eventDate) ||
      !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(setupTimeSlot) ||
      !eventAddress || eventAddress.length > 500 || !district || notes.length > 2000) {
      return res.status(400).json({ error: 'Thông tin khách hàng hoặc sự kiện không hợp lệ.' })
    }

    const eventDateCheck = new Date(`${eventDate}T00:00:00Z`)
    if (!Number.isFinite(eventDateCheck.getTime()) || eventDateCheck.toISOString().slice(0, 10) !== eventDate) {
      return res.status(400).json({ error: 'Ngày tổ chức không hợp lệ.' })
    }

    if (!Array.isArray(body.items) || body.items.length !== 1) {
      return res.status(400).json({
        error: 'Bạn chỉ có thể đặt 1 gói dịch vụ trong một lần. Vui lòng chỉ chọn một gói để tiếp tục.'
      })
    }

    const requestedItems = []
    for (const item of body.items) {
      if (item?.type === 'service_package') {
        const serviceId = parseRecordId(item.serviceId)
        const packageId = item.packageId == null || item.packageId === ''
          ? null
          : parseRecordId(item.packageId)
        const packageName = typeof item.packageName === 'string' ? item.packageName.trim() : ''
        const quantity = Number(item.quantity)
        const packageNotes = typeof item.packageNotes === 'string' ? item.packageNotes.trim() : ''
        const rawEventOverride = item.eventOverride
        if (!serviceId || (item.packageId != null && item.packageId !== '' && !packageId) ||
          !packageName || packageName.length > 80 ||
          (!packageId && packageName !== 'Tiêu chuẩn') ||
          !Number.isInteger(quantity) || quantity < 1 || quantity > 100000 ||
          packageNotes.length > 1000 ||
          (item.packageNotes != null && typeof item.packageNotes !== 'string')) {
          return res.status(400).json({ error: 'Thông tin gói tiệc hoặc số khách không hợp lệ.' })
        }
        let eventOverride = null
        if (rawEventOverride != null) {
          const overrideDistrictId = typeof rawEventOverride.districtId === 'string'
            ? rawEventOverride.districtId
            : ''
          const overrideDistrict = Object.prototype.hasOwnProperty.call(bookingDistricts, overrideDistrictId)
            ? bookingDistricts[overrideDistrictId]
            : null
          const overrideDate = typeof rawEventOverride.eventDate === 'string'
            ? rawEventOverride.eventDate.trim()
            : ''
          const overrideTime = typeof rawEventOverride.setupTimeSlot === 'string'
            ? rawEventOverride.setupTimeSlot.trim()
            : ''
          const overrideAddress = typeof rawEventOverride.eventAddress === 'string'
            ? rawEventOverride.eventAddress.trim()
            : ''
          const overrideDateCheck = new Date(`${overrideDate}T00:00:00Z`)
          if (!overrideDistrict || !/^\d{4}-\d{2}-\d{2}$/.test(overrideDate) ||
            !Number.isFinite(overrideDateCheck.getTime()) ||
            overrideDateCheck.toISOString().slice(0, 10) !== overrideDate ||
            !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(overrideTime) ||
            !overrideAddress || overrideAddress.length > 500) {
            return res.status(400).json({ error: 'Thông tin sự kiện riêng của gói không hợp lệ.' })
          }
          eventOverride = {
            event_date: overrideDate,
            setup_time_slot: overrideTime,
            event_address: overrideAddress,
            district: overrideDistrict.name,
            district_id: overrideDistrictId
          }
        }
        requestedItems.push({
          type: 'service_package',
          serviceId,
          packageId,
          packageName,
          quantity,
          packageNotes,
          eventOverride
        })
      } else if (item?.type === 'product') {
        const productId = parseRecordId(item.productId)
        const quantity = Number(item.quantity)
        if (!productId || !Number.isInteger(quantity) || quantity < 1 || quantity > 100000) {
          return res.status(400).json({ error: 'Thông tin món lẻ hoặc số lượng không hợp lệ.' })
        }
        requestedItems.push({ type: 'product', productId, quantity })
      } else {
        return res.status(400).json({ error: 'Loại sản phẩm đặt tiệc không hợp lệ.' })
      }
    }

    const packageItems = requestedItems.filter(item => item.type === 'service_package')
    if (requestedItems.length !== 1 || packageItems.length !== 1) {
      return res.status(400).json({
        error: 'Bạn chỉ có thể đặt 1 gói dịch vụ trong một lần. Vui lòng chỉ chọn một gói để tiếp tục.'
      })
    }

    const serviceIds = [...new Set(packageItems.map(item => item.serviceId))]
    const productIds = [...new Set(
      requestedItems.filter(item => item.type === 'product').map(item => item.productId)
    )]
    const [servicesResult, packagesResult, productsResult] = await Promise.all([
      supabase.from('services')
        .select('id, name, price_per_guest, min_guests, unit, lead_time_hours')
        .in('id', serviceIds),
      supabase.from('service_packages')
        .select('id, service_id, package_name, price')
        .in('service_id', serviceIds),
      productIds.length
        ? supabase.from('products')
          .select('id, name, category, price, is_active')
          .in('id', productIds)
          .eq('is_active', true)
        : Promise.resolve({ data: [], error: null })
    ])

    if (servicesResult.error || packagesResult.error || productsResult.error) {
      console.error('Order price lookup failed:', {
        services: servicesResult.error?.message,
        packages: packagesResult.error?.message,
        products: productsResult.error?.message
      })
      return res.status(500).json({ error: 'Không thể xác thực giá đặt tiệc lúc này.' })
    }

    const servicesById = new Map((servicesResult.data || []).map(service => [String(service.id), service]))
    const productsById = new Map((productsResult.data || []).map(product => [String(product.id), product]))
    const orderItems = []
    let guestCount = 0
    let packageSubtotal = 0
    let productSubtotal = 0
    let leadTimeHours = 24
    const packageUnits = []

    for (const item of requestedItems) {
      if (item.type === 'service_package') {
        const service = servicesById.get(String(item.serviceId))
        if (!service) return res.status(400).json({ error: 'Dịch vụ trong giỏ hàng không còn tồn tại.' })
        if (item.quantity < Number(service.min_guests || 1)) {
          return res.status(400).json({
            error: `${service.name} yêu cầu tối thiểu ${Number(service.min_guests || 1)} ${service.unit || 'khách'}.`
          })
        }

        const packageRecord = (packagesResult.data || []).find(pkg =>
          String(pkg.service_id) === String(service.id) &&
          (item.packageId
            ? String(pkg.id) === String(item.packageId)
            : pkg.package_name === item.packageName)
        )
        if (item.packageId && (!packageRecord || packageRecord.package_name !== item.packageName)) {
          return res.status(400).json({ error: 'Gói dịch vụ đã chọn không còn hợp lệ. Vui lòng chọn lại.' })
        }
        if (!item.packageId && packageRecord) {
          return res.status(400).json({ error: 'Vui lòng chọn lại gói dịch vụ để xác thực mã gói.' })
        }
        const isDefaultPackage = item.packageName === 'Tiêu chuẩn' && !packageRecord
        const unitPrice = Number(packageRecord?.price ?? (isDefaultPackage ? service.price_per_guest : NaN))
        const lineTotal = unitPrice * item.quantity
        if (!Number.isSafeInteger(unitPrice) || unitPrice < 0 ||
          !Number.isSafeInteger(lineTotal) || lineTotal < 0) {
          return res.status(400).json({ error: `Không tìm thấy giá hợp lệ cho gói ${item.packageName}.` })
        }
        const itemEvent = item.eventOverride || {
          event_date: eventDate,
          setup_time_slot: setupTimeSlot,
          event_address: eventAddress,
          district: district.name
        }
        const itemLeadTimeHours = Math.max(24, Number(service.lead_time_hours || 24))
        const itemSetupDateTime = Date.parse(
          `${itemEvent.event_date}T${itemEvent.setup_time_slot}:00+07:00`
        )
        if (!Number.isFinite(itemSetupDateTime) ||
          itemSetupDateTime < Date.now() + itemLeadTimeHours * 60 * 60 * 1000) {
          return res.status(400).json({
            error: `Thời gian tổ chức của gói ${item.packageName} cần đặt trước tối thiểu ${itemLeadTimeHours} giờ.`
          })
        }

        orderItems.push({
          service_id: service.id,
          service_name: service.name,
          package_name: packageRecord?.package_name || item.packageName,
          quantity: item.quantity,
          unit_price: unitPrice,
          customization: {
            item_type: 'service_package',
            package_id: packageRecord?.id || null,
            package_notes: item.packageNotes || null,
            event_override: item.eventOverride
          }
        })
        packageSubtotal += lineTotal
        guestCount += item.quantity
        packageUnits.push(service.unit || 'khách')
        leadTimeHours = Math.max(leadTimeHours, Number(service.lead_time_hours || 24))
      } else {
        const product = productsById.get(String(item.productId))
        if (!product) return res.status(400).json({ error: 'Món lẻ trong giỏ hàng không còn kinh doanh.' })
        const unitPrice = Number(product.price)
        const lineTotal = unitPrice * item.quantity
        if (!Number.isSafeInteger(unitPrice) || unitPrice < 0 ||
          !Number.isSafeInteger(lineTotal) || lineTotal < 0) {
          return res.status(400).json({ error: 'Không xác thực được giá món lẻ.' })
        }

        orderItems.push({
          service_id: null,
          service_name: product.category || 'Món lẻ',
          package_name: product.name,
          quantity: item.quantity,
          unit_price: unitPrice,
          customization: { item_type: 'product', product_id: product.id }
        })
        productSubtotal += lineTotal
      }
    }

    if (!Number.isSafeInteger(guestCount) || guestCount < 1) {
      return res.status(400).json({ error: 'Tổng số khách không hợp lệ.' })
    }

    const setupDateTime = Date.parse(`${eventDate}T${setupTimeSlot}:00+07:00`)
    if (!Number.isFinite(setupDateTime) ||
      setupDateTime < Date.now() + leadTimeHours * 60 * 60 * 1000) {
      return res.status(400).json({
        error: `Thời gian tổ chức cần đặt trước tối thiểu ${leadTimeHours} giờ.`
      })
    }

    const addonQuantities = body.addonQuantities && typeof body.addonQuantities === 'object'
      ? body.addonQuantities
      : {}
    const unknownAddons = Object.keys(addonQuantities).filter(key =>
      !Object.prototype.hasOwnProperty.call(bookingAddons, key)
    )
    if (unknownAddons.length) return res.status(400).json({ error: 'Dịch vụ bổ sung không hợp lệ.' })

    let addonsTotal = 0
    for (const [id, addon] of Object.entries(bookingAddons)) {
      const quantity = Number(addonQuantities[id] ?? 0)
      if (!Number.isInteger(quantity) || quantity < 0 || quantity > addon.max) {
        return res.status(400).json({ error: `Số lượng ${addon.name} không hợp lệ.` })
      }
      if (quantity > 0) {
        const lineTotal = addon.price * quantity
        addonsTotal += lineTotal
        orderItems.push({
          service_id: null,
          service_name: 'Dịch vụ bổ sung',
          package_name: addon.name,
          quantity,
          unit_price: addon.price,
          customization: { item_type: 'addon', addon_id: id }
        })
      }
    }

    const smallPartyFee = guestCount >= 15 && guestCount < 30 &&
      packageUnits.every(unit => unit === 'khách') ? 500000 : 0
    const subtotalBeforeVat = packageSubtotal + productSubtotal +
      smallPartyFee + district.fee + addonsTotal
    const includeVat = body.includeVat !== false
    const vatAmount = includeVat ? Math.round(subtotalBeforeVat * 0.08) : 0
    const subtotal = subtotalBeforeVat + vatAmount
    if (!Number.isSafeInteger(subtotal) || subtotal < 0 || subtotal > 999999999999) {
      return res.status(400).json({ error: 'Tổng tiền đặt tiệc vượt giới hạn hợp lệ.' })
    }

    if (smallPartyFee > 0) {
      orderItems.push({
        service_id: null,
        service_name: 'Phụ phí',
        package_name: 'Phí phục vụ tiệc nhỏ (15–29 khách)',
        quantity: 1,
        unit_price: smallPartyFee,
        customization: { item_type: 'small_party_fee' }
      })
    }
    orderItems.push({
      service_id: null,
      service_name: 'Phí vận chuyển & setup',
      package_name: district.name,
      quantity: 1,
      unit_price: district.fee,
      customization: { item_type: 'setup_fee', district_id: body.districtId }
    })
    if (vatAmount > 0) {
      orderItems.push({
        service_id: null,
        service_name: 'Thuế GTGT',
        package_name: 'VAT 8%',
        quantity: 1,
        unit_price: vatAmount,
        customization: { item_type: 'vat', rate: 8 }
      })
    }

    const voucherCode = typeof body.voucherCode === 'string'
      ? body.voucherCode.trim().toUpperCase()
      : ''
    let voucher = null
    let discountAmount = 0

    if (voucherCode) {
      if (voucherCode.length > 100) return res.status(400).json({ error: 'Mã voucher không hợp lệ.' })
      const { data, error } = await supabase.from('vouchers')
        .select('id, code, type, value, min_order, max_discount, expiry_date, usage_limit, used_count')
        .eq('code', voucherCode)
        .eq('is_active', true)
        .maybeSingle()
      if (error) return res.status(500).json({ error: 'Không thể xác thực voucher lúc này.' })
      if (!data) return res.status(400).json({ error: 'Voucher không tồn tại hoặc đã bị tắt.' })

      const voucherCalculation = calculateVoucherDiscount(data, subtotal)
      if (!voucherCalculation.valid) return res.status(400).json({ error: voucherCalculation.error })
      discountAmount = voucherCalculation.discount
      voucher = data
    }

    const token = getSessionToken(req)
    const session = token && sessions.get(token)
    const profileValues = {
      full_name: fullName,
      phone,
      company_name: company || null,
      updated_at: new Date().toISOString()
    }
    const { error: profileError } = await supabase.from('profiles')
      .upsert({ account_id: req.customer.id, ...profileValues }, { onConflict: 'account_id' })
    if (profileError) {
      console.error('Booking profile update failed:', profileError.message)
      return res.status(500).json({ error: 'Không thể lưu thông tin khách hàng.' })
    }
    if (session) {
      session.account = { ...session.account, full_name: fullName, phone }
    }

    if (voucher) {
      const usedCount = Number(voucher.used_count || 0)
      const { data: reservedVoucher, error: voucherError } = await supabase.from('vouchers')
        .update({ used_count: usedCount + 1 })
        .eq('id', voucher.id)
        .eq('used_count', usedCount)
        .select('id')
        .maybeSingle()
      if (voucherError) return res.status(500).json({ error: 'Không thể sử dụng voucher lúc này.' })
      if (!reservedVoucher) {
        return res.status(409).json({ error: 'Voucher vừa được sử dụng hết. Vui lòng thử lại.' })
      }
    }

    const orderCode = `TV-${eventDate.replace(/-/g, '')}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`
    const orderNotes = [notes, voucher ? `Voucher đã áp dụng: ${voucher.code}` : '']
      .filter(Boolean)
      .join('\n')
    const { data: order, error: orderError } = await supabase.from('orders').insert({
      order_code: orderCode,
      account_id: req.customer.id,
      event_date: eventDate,
      setup_time_slot: setupTimeSlot,
      event_address: eventAddress,
      district: district.name,
      guest_count: guestCount,
      subtotal,
      discount_amount: discountAmount,
      total_amount: subtotal - discountAmount,
      notes: orderNotes || null,
      order_items: orderItems
    }).select(`
      id, order_code, event_date, setup_time_slot, event_address, district,
      guest_count, subtotal, discount_amount, total_amount, order_status,
      payment_status, order_items(id, service_name, package_name, quantity, unit_price, line_total)
    `).single()

    if (orderError) {
      if (voucher) {
        const { data: releasedVoucher, error: releaseError } = await supabase.from('vouchers')
          .update({ used_count: Number(voucher.used_count || 0) })
          .eq('id', voucher.id)
          .eq('used_count', Number(voucher.used_count || 0) + 1)
          .select('id')
          .maybeSingle()
        if (releaseError || !releasedVoucher) {
          console.error('Voucher reservation rollback failed:', releaseError?.message || 'Reservation was concurrently changed.')
        }
      }
      console.error('Order insert failed:', orderError.message)
      return res.status(500).json({ error: 'Không thể lưu đơn đặt tiệc. Vui lòng thử lại.' })
    }

    return res.status(201).json({ order })
  })

  app.get('/api/orders', requireCustomer, async (req, res) => {
    const { data: orders, error } = await supabase
      .from('orders')
      .select(`
        id, order_code, event_date, setup_time_slot, event_address, district,
        guest_count, subtotal, discount_amount, total_amount, order_status,
        payment_status, created_at,
        order_items(id, service_name, package_name, quantity, unit_price, line_total, customization)
      `)
      .eq('account_id', req.customer.id)
      .order('created_at', { ascending: false })

    if (error) return res.status(500).json({ error: 'Không thể tải đơn hàng.' })
    return res.json({ orders })
  })

  app.get('/api/orders/:id', requireCustomer, async (req, res) => {
    const orderId = parseRecordId(req.params.id)
    if (!orderId) return res.status(400).json({ error: 'Mã đơn hàng không hợp lệ.' })
    const { data: order, error } = await supabase
      .from('orders')
      .select(`
        id, order_code, event_date, setup_time_slot, event_address, district,
        guest_count, subtotal, discount_amount, total_amount, order_status,
        payment_status, notes, created_at,
        order_items(id, service_name, package_name, quantity, unit_price, line_total, customization)
      `)
      .eq('id', orderId)
      .eq('account_id', req.customer.id)
      .maybeSingle()
    if (error) return res.status(500).json({ error: 'Không thể tải chi tiết đơn hàng.' })
    if (!order) return res.status(404).json({ error: 'Không tìm thấy đơn hàng.' })
    return res.json({ order })
  })

  async function persistPaymentResult(orderId, amount, paymentStatus) {
    const { data: order, error: lookupError } = await supabase
      .from('orders')
      .select('id, order_code, total_amount, payment_status, order_status')
      .eq('id', orderId)
      .maybeSingle()
    if (lookupError) return { kind: 'error' }
    if (!order) return { kind: 'not_found' }
    if (!Number.isSafeInteger(amount) || Number(order.total_amount) !== amount) {
      return { kind: 'amount_mismatch' }
    }
    if (order.order_status === 'cancelled') return { kind: 'conflict', order }
    if (order.payment_status === paymentStatus) return { kind: 'ok', order }
    if (order.payment_status !== 'pending') return { kind: 'conflict', order }

    const { data: updatedOrder, error: updateError } = await supabase
      .from('orders')
      .update({ payment_status: paymentStatus, updated_at: new Date().toISOString() })
      .eq('id', orderId)
      .eq('payment_status', 'pending')
      .select('id, order_code, total_amount, payment_status')
      .maybeSingle()
    if (updateError) return { kind: 'error' }
    if (updatedOrder) return { kind: 'ok', order: updatedOrder }

    const { data: latestOrder, error: latestError } = await supabase
      .from('orders')
      .select('id, order_code, total_amount, payment_status')
      .eq('id', orderId)
      .maybeSingle()
    if (latestError) return { kind: 'error' }
    if (latestOrder?.payment_status === paymentStatus) return { kind: 'ok', order: latestOrder }
    return latestOrder ? { kind: 'conflict', order: latestOrder } : { kind: 'not_found' }
  }

  app.post('/api/payments/create', paymentRateLimit, requireCustomer, async (req, res) => {
    const orderId = parseRecordId(req.body?.orderId)
    const gateway = req.body?.gateway
    const paymentMode = getPaymentMode()
    if (!orderId || !['vnpay', 'momo'].includes(gateway)) {
      return res.status(400).json({ error: 'Mã đơn hàng hoặc cổng thanh toán không hợp lệ.' })
    }
    if (!['sandbox', 'production'].includes(paymentMode)) {
      return res.status(503).json({ error: 'PAYMENT_MODE cần là sandbox hoặc production.' })
    }

    const { data: order, error: orderError } = await supabase
      .from('orders')
      .select('id, order_code, total_amount, payment_status, order_status')
      .eq('id', orderId)
      .eq('account_id', req.customer.id)
      .maybeSingle()
    if (orderError) return res.status(500).json({ error: 'Không thể tải đơn hàng để thanh toán.' })
    if (!order) return res.status(404).json({ error: 'Không tìm thấy đơn hàng.' })
    if (order.order_status === 'cancelled' || order.payment_status === 'paid') {
      return res.status(409).json({ error: 'Đơn hàng đã hủy hoặc đã thanh toán.' })
    }
    if (!['pending', 'failed', 'cancelled'].includes(order.payment_status)) {
      return res.status(409).json({ error: 'Trạng thái thanh toán hiện tại không cho phép tạo giao dịch mới.' })
    }
    const amount = Number(order.total_amount)
    if (!Number.isSafeInteger(amount) || amount <= 0 ||
      (gateway === 'vnpay' && (!Number.isSafeInteger(amount * 100) || amount * 100 > 999999999999))) {
      return res.status(400).json({ error: 'Số tiền đơn hàng không hợp lệ.' })
    }

    const configuredValues = gateway === 'vnpay'
      ? [process.env.VNPAY_TMN_CODE, process.env.VNPAY_HASH_SECRET]
      : [process.env.MOMO_PARTNER_CODE, process.env.MOMO_ACCESS_KEY, process.env.MOMO_SECRET_KEY]
    const hasPartialConfiguration = configuredValues.some(Boolean) &&
      configuredValues.some((value) => !value)
    if (hasPartialConfiguration) {
      return res.status(503).json({ error: `Cấu hình ${gateway} trên máy chủ chưa đầy đủ.` })
    }

    async function reopenPaymentForRetry() {
      if (order.payment_status === 'pending') return true
      const { data: reopenedOrder, error } = await supabase.from('orders')
        .update({ payment_status: 'pending', updated_at: new Date().toISOString() })
        .eq('id', order.id)
        .eq('account_id', req.customer.id)
        .eq('payment_status', order.payment_status)
        .select('id')
        .maybeSingle()
      if (error) return false
      if (!reopenedOrder) return false
      order.payment_status = 'pending'
      return true
    }

    if (configuredValues.every((value) => !value)) {
      if (paymentMode === 'sandbox') {
        if (!await reopenPaymentForRetry()) {
          return res.status(409).json({ error: 'Trạng thái đơn hàng vừa thay đổi. Vui lòng tải lại đơn.' })
        }
        return res.json({
          mode: 'sandbox-simulator',
          order: { id: order.id, order_code: order.order_code, total_amount: amount }
        })
      }
      return res.status(503).json({ error: `Cổng ${gateway} chưa được cấu hình cho production.` })
    }

    const publicApiOrigin = getPublicApiOrigin()
    if (!publicApiOrigin) {
      return res.status(503).json({ error: 'PUBLIC_API_URL hoặc Render RENDER_EXTERNAL_URL chưa hợp lệ.' })
    }

    if (gateway === 'vnpay') {
      const returnUrl = `${publicApiOrigin}/api/payments/vnpay/return`
      const now = Date.now()
      const vnpayUrl = process.env.VNPAY_URL ||
        (paymentMode === 'sandbox'
          ? 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html'
          : 'https://pay.vnpay.vn/vpcpay.html')
      let vnpayEndpoint
      try {
        vnpayEndpoint = new URL(vnpayUrl)
      } catch {
        return res.status(503).json({ error: 'VNPAY_URL không hợp lệ.' })
      }
      if (vnpayEndpoint.protocol !== 'https:') {
        return res.status(503).json({ error: 'VNPAY_URL cần sử dụng HTTPS.' })
      }
      if (!await reopenPaymentForRetry()) {
        return res.status(409).json({ error: 'Trạng thái đơn hàng vừa thay đổi. Vui lòng tải lại đơn.' })
      }
      const paymentUrl = createVnpayUrl(
        vnpayEndpoint.href,
        {
          vnp_Version: '2.1.0',
          vnp_Command: 'pay',
          vnp_TmnCode: process.env.VNPAY_TMN_CODE,
          vnp_Amount: String(amount * 100),
          vnp_CreateDate: formatVnpayDate(now),
          vnp_CurrCode: 'VND',
          vnp_IpAddr: req.ip || '127.0.0.1',
          vnp_Locale: 'vn',
          vnp_OrderInfo: `TEAVENTO order ${order.id}`,
          vnp_OrderType: 'other',
          vnp_ReturnUrl: returnUrl,
          vnp_TxnRef: `TV${order.id}${now}`,
          vnp_ExpireDate: formatVnpayDate(now + 15 * 60 * 1000)
        },
        process.env.VNPAY_HASH_SECRET
      )
      return res.json({ mode: 'provider', gateway, paymentUrl })
    }

    const frontendReturnUrl = getFrontendOrderHistoryUrl(order.order_code, 'returned')
    if (!frontendReturnUrl) {
      return res.status(503).json({ error: 'FRONTEND_URL chưa được cấu hình hợp lệ.' })
    }
    const momoApiUrl = process.env.MOMO_API_URL ||
      (paymentMode === 'sandbox'
        ? 'https://test-payment.momo.vn/v2/gateway/api/create'
        : 'https://payment.momo.vn/v2/gateway/api/create')
    let momoEndpoint
    try {
      momoEndpoint = new URL(momoApiUrl)
    } catch {
      return res.status(503).json({ error: 'MOMO_API_URL không hợp lệ.' })
    }
    if (momoEndpoint.protocol !== 'https:') {
      return res.status(503).json({ error: 'MOMO_API_URL cần sử dụng HTTPS.' })
    }
    if (!await reopenPaymentForRetry()) {
      return res.status(409).json({ error: 'Trạng thái đơn hàng vừa thay đổi. Vui lòng tải lại đơn.' })
    }

    const requestId = crypto.randomUUID()
    const momoOrderId = `${order.order_code}-${crypto.randomBytes(4).toString('hex')}`
    const request = {
      partnerCode: process.env.MOMO_PARTNER_CODE,
      partnerName: process.env.MOMO_PARTNER_NAME || 'TEAVENTO',
      storeId: process.env.MOMO_STORE_ID || 'TEAVENTO',
      requestId,
      amount,
      orderId: momoOrderId,
      orderInfo: `TEAVENTO order ${order.id}`,
      redirectUrl: frontendReturnUrl.href,
      ipnUrl: `${publicApiOrigin}/api/payments/momo/ipn`,
      lang: 'vi',
      requestType: 'captureWallet',
      autoCapture: true,
      extraData: Buffer.from(String(order.id)).toString('base64')
    }
    request.signature = createMomoSignature({
      accessKey: process.env.MOMO_ACCESS_KEY,
      amount: request.amount,
      extraData: request.extraData,
      ipnUrl: request.ipnUrl,
      orderId: request.orderId,
      orderInfo: request.orderInfo,
      partnerCode: request.partnerCode,
      redirectUrl: request.redirectUrl,
      requestId: request.requestId,
      requestType: request.requestType
    }, process.env.MOMO_SECRET_KEY)

    let momoResponse
    try {
      const response = await fetch(momoEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
        signal: AbortSignal.timeout(10000)
      })
      momoResponse = await response.json()
      let momoPaymentUrl
      try {
        momoPaymentUrl = new URL(momoResponse.payUrl)
      } catch {
        return res.status(502).json({ error: 'MoMo trả về liên kết thanh toán không hợp lệ.' })
      }
      if (!response.ok || Number(momoResponse.resultCode) !== 0 ||
        momoPaymentUrl.protocol !== 'https:') {
        console.error('MoMo create payment failed:', { status: response.status, resultCode: momoResponse.resultCode })
        return res.status(502).json({ error: 'MoMo không thể tạo giao dịch. Vui lòng thử lại.' })
      }
      momoResponse.payUrl = momoPaymentUrl.href
    } catch (error) {
      console.error('MoMo create payment request failed:', error.name || 'network error')
      return res.status(502).json({ error: 'Không thể kết nối MoMo để tạo giao dịch.' })
    }
    return res.json({ mode: 'provider', gateway, paymentUrl: momoResponse.payUrl })
  })

  app.get('/api/payments/:orderId', requireCustomer, async (req, res) => {
    const orderId = parseRecordId(req.params.orderId)
    if (!orderId) return res.status(400).json({ error: 'Mã đơn hàng không hợp lệ.' })
    const { data: order, error } = await supabase
      .from('orders')
      .select('id, order_code, total_amount, payment_status')
      .eq('id', orderId)
      .eq('account_id', req.customer.id)
      .maybeSingle()
    if (error) return res.status(500).json({ error: 'Không thể tải trạng thái thanh toán.' })
    if (!order) return res.status(404).json({ error: 'Không tìm thấy đơn hàng.' })
    return res.json({ order })
  })

  app.post('/api/payments/:orderId/sandbox-result', requireCustomer, async (req, res) => {
    if (getPaymentMode() !== 'sandbox') {
      return res.status(404).json({ error: 'Sandbox payment simulation is disabled.' })
    }
    const orderId = parseRecordId(req.params.orderId)
    const statusByResult = { success: 'paid', failed: 'failed', cancelled: 'cancelled' }
    const paymentStatus = statusByResult[req.body?.result]
    if (!orderId || !paymentStatus) {
      return res.status(400).json({ error: 'Mã đơn hàng hoặc kết quả sandbox không hợp lệ.' })
    }

    const { data: order, error } = await supabase
      .from('orders')
      .select('id, order_code, total_amount, payment_status, order_status')
      .eq('id', orderId)
      .eq('account_id', req.customer.id)
      .maybeSingle()
    if (error) return res.status(500).json({ error: 'Không thể tải đơn hàng.' })
    if (!order) return res.status(404).json({ error: 'Không tìm thấy đơn hàng.' })
    if (order.order_status === 'cancelled') {
      return res.status(409).json({ error: 'Đơn hàng đã bị hủy.' })
    }

    const result = await persistPaymentResult(orderId, Number(order.total_amount), paymentStatus)
    if (result.kind === 'error') return res.status(500).json({ error: 'Không thể cập nhật trạng thái thanh toán.' })
    if (result.kind === 'conflict') return res.status(409).json({ error: 'Giao dịch đã được xử lý trước đó.' })
    return res.json({ order: result.order })
  })

  app.get('/api/payments/vnpay/return', async (req, res) => {
    const params = parseUniqueVnpayQuery(req.originalUrl)
    const secret = process.env.VNPAY_HASH_SECRET
    const orderId = params && /^TEAVENTO order (\d+)$/.exec(params.vnp_OrderInfo || '')
    if (!secret || !params || params.vnp_TmnCode !== process.env.VNPAY_TMN_CODE ||
      !verifyVnpay(params, secret) || !orderId) {
      return res.status(400).json({ error: 'Không thể xác minh kết quả trả về từ VNPAY.' })
    }

    const { data: order, error } = await supabase
      .from('orders')
      .select('id, order_code, total_amount')
      .eq('id', Number(orderId[1]))
      .maybeSingle()
    if (error) return res.status(503).json({ error: 'Không thể tải đơn hàng sau khi thanh toán.' })
    if (!order || Number(params.vnp_Amount) !== Number(order.total_amount) * 100) {
      return res.status(400).json({ error: 'Thông tin đơn hàng trả về từ VNPAY không khớp.' })
    }
    const target = getFrontendOrderHistoryUrl(order.order_code, 'returned')
    if (!target) return res.status(503).json({ error: 'FRONTEND_URL chưa được cấu hình hợp lệ.' })
    return res.redirect(303, target.href)
  })

  app.get('/api/payments/vnpay/ipn', async (req, res) => {
    const params = parseUniqueVnpayQuery(req.originalUrl)
    const secret = process.env.VNPAY_HASH_SECRET
    const parsedOrderId = params && /^TEAVENTO order (\d+)$/.exec(params.vnp_OrderInfo || '')
    if (!secret || !params || params.vnp_TmnCode !== process.env.VNPAY_TMN_CODE ||
      !verifyVnpay(params, secret) || !parsedOrderId) {
      return res.json({ RspCode: '97', Message: 'Invalid signature' })
    }
    const amountInHundredths = Number(params.vnp_Amount)
    if (!Number.isSafeInteger(amountInHundredths) || amountInHundredths % 100 !== 0) {
      return res.json({ RspCode: '04', Message: 'Invalid amount' })
    }
    const paymentStatus = params.vnp_ResponseCode === '00' && params.vnp_TransactionStatus === '00'
      ? 'paid'
      : params.vnp_ResponseCode === '24' ? 'cancelled' : 'failed'
    const result = await persistPaymentResult(
      Number(parsedOrderId[1]),
      amountInHundredths / 100,
      paymentStatus
    )
    if (result.kind === 'not_found') return res.json({ RspCode: '01', Message: 'Order not found' })
    if (result.kind === 'amount_mismatch') return res.json({ RspCode: '04', Message: 'Invalid amount' })
    if (result.kind === 'conflict') return res.json({ RspCode: '02', Message: 'Order already confirmed' })
    if (result.kind === 'error') return res.json({ RspCode: '99', Message: 'Unable to update order' })
    return res.json({ RspCode: '00', Message: 'Confirm Success' })
  })

  app.post('/api/payments/momo/ipn', async (req, res) => {
    const accessKey = process.env.MOMO_ACCESS_KEY
    const secret = process.env.MOMO_SECRET_KEY
    if (!accessKey || !secret || req.body?.partnerCode !== process.env.MOMO_PARTNER_CODE ||
      !verifyMomoCallback(req.body || {}, secret, accessKey)) {
      return res.status(400).json({ resultCode: 97, message: 'Invalid signature' })
    }
    let orderId
    try {
      const decodedOrderId = Buffer.from(req.body.extraData || '', 'base64').toString('utf8')
      if (!/^\d+$/.test(decodedOrderId)) throw new Error('Invalid order reference')
      orderId = parseRecordId(decodedOrderId)
    } catch {
      return res.status(400).json({ resultCode: 1, message: 'Order not found' })
    }
    if (!orderId) return res.status(400).json({ resultCode: 1, message: 'Order not found' })

    const amount = Number(req.body.amount)
    const responseCode = String(req.body.resultCode)
    const paymentStatus = responseCode === '0' ? 'paid' : responseCode === '1006' ? 'cancelled' : 'failed'
    const result = await persistPaymentResult(orderId, amount, paymentStatus)
    if (result.kind === 'not_found') return res.status(404).json({ resultCode: 1, message: 'Order not found' })
    if (result.kind === 'amount_mismatch') return res.status(400).json({ resultCode: 4, message: 'Invalid amount' })
    if (result.kind === 'conflict') return res.status(409).json({ resultCode: 2, message: 'Order already confirmed' })
    if (result.kind === 'error') return res.status(500).json({ resultCode: 99, message: 'Unable to update order' })
    return res.json({ resultCode: 0, message: 'Confirm Success' })
  })

  app.get('/api/services', async (_req, res) => {
    const [servicesResult, packagesResult] = await Promise.all([
      supabase.from('services').select(serviceColumns).order('id'),
      supabase.from('service_packages').select('id, service_id, package_name, price, included_setup, description').order('id')
    ])

    if (servicesResult.error || packagesResult.error) {
      console.error('GET /api/services error:', {
        servicesError: servicesResult.error,
        packagesError: packagesResult.error
      })
      const detail = [servicesResult.error?.message, packagesResult.error?.message]
        .filter(Boolean)
        .join(' | ')
        .slice(0, 300)
      return res.status(500).json({
        error: detail ? `Không thể tải danh sách dịch vụ lúc này: ${detail}` : 'Không thể tải danh sách dịch vụ lúc này.'
      })
    }

    const [categoriesResult, linksResult, productsResult] = await Promise.all([
      supabase.from('categories').select('id, name, slug'),
      supabase.from('service_products').select('service_id, product_id, display_order, note').order('display_order'),
      supabase.from('products').select('id, name').order('name')
    ])
    if (categoriesResult.error) console.error('GET /api/services category enrichment failed:', categoriesResult.error.message)
    if (linksResult.error) console.error('GET /api/services menu enrichment failed:', linksResult.error.message)
    if (productsResult.error) console.error('GET /api/services product enrichment failed:', productsResult.error.message)
    const categoriesById = new Map((categoriesResult.data || []).map((c) => [String(c.id), c]))
    const productsById = new Map((productsResult.data || []).map((product) => [String(product.id), product]))
    const packagesByServiceId = new Map()
    for (const pkg of packagesResult.data || []) {
      const key = String(pkg.service_id)
      const items = packagesByServiceId.get(key) || []
      items.push({
        id: pkg.id,
        name: pkg.package_name,
        price: Number(pkg.price) || 0,
        unit: '/khách',
        description: pkg.description || '',
        is_recommended: false
      })
      packagesByServiceId.set(key, items)
    }
    const menuByServiceId = new Map()
    for (const link of linksResult.data || []) {
      const key = String(link.service_id)
      const items = menuByServiceId.get(key) || []
      const product = productsById.get(String(link.product_id))
      if (product?.name) items.push(product.name)
      menuByServiceId.set(key, items)
    }
    const services = (servicesResult.data || []).map((service) => {
      const category = categoriesById.get(String(service.category_id))
      const metadata = parseServiceMetadata(service.metadata)
      return {
        ...service,
        metadata: {
          ...metadata,
          badge: service.tag || metadata.badge,
          lead_time: service.lead_time_hours ? `${service.lead_time_hours} giờ` : metadata.lead_time,
          packages: packagesByServiceId.get(String(service.id))?.length
            ? packagesByServiceId.get(String(service.id))
            : metadata.packages,
          sample_menu: menuByServiceId.get(String(service.id)) || []
        },
        category_name: category?.name || 'Chưa phân loại',
        category_slug: category?.slug || null
      }
    })
    return res.json({ services })
  })

  app.get('/api/categories', async (_req, res) => {
    const { data: categories, error } = await supabase
      .from('categories')
      .select('id, name, slug, description, created_at')
      .order('id')

    if (error) {
      console.error('GET /api/categories error:', error)
      return res.status(500).json({ error: 'Không thể tải danh mục.' })
    }
    return res.json({ categories: categories || [] })
  })

  app.get('/api/products', async (_req, res) => {
    const { data: products, error } = await supabase
      .from('products')
      .select('id, product_code, name, description, price, stock_quantity, category, image_url, is_active')
      .eq('is_active', true)
      .order('id')

    if (error) {
      console.error('GET /api/products error:', error)
      return res.status(500).json({ error: 'Không thể tải danh sách sản phẩm.' })
    }
    return res.json({ products: products || [] })
  })

  app.get('/api/catalog', async (_req, res) => {
    const [categoriesResult, servicesResult, productsResult, serviceProductsResult, packagesResult] = await Promise.all([
      supabase.from('categories').select('id, name, slug, description').order('id'),
      supabase.from('services').select('id, category_id, name, description, price_per_guest, min_guests, image_url, is_featured, tag, unit, lead_time_hours').order('id'),
      supabase.from('products').select('id, product_code, name, description, price, stock_quantity, category, image_url, is_active').eq('is_active', true).order('id'),
      supabase.from('service_products').select('service_id, product_id, display_order, note').order('display_order'),
      supabase.from('service_packages').select('id, service_id, package_name, price, included_setup, description').order('id')
    ])

    const firstError = [categoriesResult.error, servicesResult.error, productsResult.error, serviceProductsResult.error, packagesResult.error].find(Boolean)
    if (firstError) {
      console.error('GET /api/catalog error:', firstError)
      return res.status(500).json({ error: 'Không thể tải dữ liệu danh mục.' })
    }

    const packagesByServiceId = new Map()
    for (const item of packagesResult.data || []) {
      const key = String(item.service_id)
      const list = packagesByServiceId.get(key) || []
      list.push(item)
      packagesByServiceId.set(key, list)
    }

    const serviceIdsByProductId = new Map()
    for (const link of serviceProductsResult.data || []) {
      const key = String(link.product_id)
      const ids = serviceIdsByProductId.get(key) || []
      ids.push(link.service_id)
      serviceIdsByProductId.set(key, ids)
    }

    const products = (productsResult.data || []).map((product) => ({
      ...product,
      serviceIds: serviceIdsByProductId.get(String(product.id)) || []
    }))

    return res.json({
      categories: categoriesResult.data || [],
      services: (servicesResult.data || []).map((service) => ({
        ...service,
        packages: packagesByServiceId.get(String(service.id)) || []
      })),
      products
    })
  })

  app.post('/api/vouchers/validate', voucherRateLimit, async (req, res) => {
    const code = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase() : ''
    const subtotal = Number(req.body?.subtotal)
    if (!/^[A-Z0-9_-]{1,100}$/.test(code) ||
      !Number.isSafeInteger(subtotal) || subtotal <= 0) {
      return res.status(400).json({ error: 'Mã voucher hoặc giá trị đơn hàng không hợp lệ.' })
    }

    const { data: voucher, error } = await supabase.from('vouchers')
      .select('id, code, description, type, value, min_order, max_discount, expiry_date, usage_limit, used_count')
      .eq('code', code)
      .eq('is_active', true)
      .maybeSingle()
    if (error) return res.status(500).json({ error: 'Không thể xác thực voucher lúc này.' })
    if (!voucher) return res.status(400).json({ error: 'Voucher không tồn tại hoặc đã bị tắt.' })

    const calculation = calculateVoucherDiscount(voucher, subtotal)
    if (!calculation.valid) return res.status(400).json({ error: calculation.error })
    return res.json({
      valid: true,
      voucher: {
        code: voucher.code,
        description: voucher.description,
        type: voucher.type,
        value: voucher.value,
        min_order: voucher.min_order,
        max_discount: voucher.max_discount,
        expiry_date: voucher.expiry_date
      },
      subtotal,
      discount: calculation.discount,
      finalTotal: subtotal - calculation.discount
    })
  })

  app.get('/api/vouchers', async (_req, res) => {
    const { data: vouchers, error } = await supabase
      .from('vouchers')
      .select('id, code, description, type, value, min_order, max_discount, expiry_date, usage_limit, used_count')
      .eq('is_active', true)
      .order('created_at', { ascending: false })

    if (error) return res.status(500).json({ error: 'Không thể tải danh sách voucher lúc này.' })
    return res.json({ vouchers })
  })

  app.get('/api/profile', requireCustomer, async (req, res) => {
    const { data: existingProfile, error: profileError } = await supabase
      .from('profiles')
      .select(profileColumns)
      .eq('account_id', req.customer.id)
      .maybeSingle()

    if (profileError) return res.status(500).json({ error: 'Không thể tải hồ sơ.' })
    if (existingProfile) {
      return res.json({ profile: { ...existingProfile, email: req.customer.email } })
    }

    const { data: profile, error } = await supabase
      .from('profiles')
      .upsert({
        account_id: req.customer.id,
        full_name: req.customer.username,
        phone: null,
        address: null,
        company_name: null
      }, { onConflict: 'account_id' })
      .select(profileColumns)
      .single()

    if (error) return res.status(500).json({ error: 'Không thể khởi tạo hồ sơ khách hàng.' })
    return res.json({ profile: { ...profile, email: req.customer.email } })
  })

  app.patch('/api/profile', requireCustomer, async (req, res) => {
    const fields = parseProfileFields(req.body)
    if (!fields) {
      return res.status(400).json({ error: 'Vui lòng kiểm tra họ tên, số điện thoại, địa chỉ và tên công ty.' })
    }

    const { data: profile, error } = await supabase
      .from('profiles')
      .upsert({ account_id: req.customer.id, ...fields }, { onConflict: 'account_id' })
      .select(profileColumns)
      .single()

    if (error) return res.status(500).json({ error: 'Không thể lưu hồ sơ khách hàng.' })

    const token = getSessionToken(req)
    const session = token && sessions.get(token)
    if (session) {
      session.account = { ...session.account, full_name: profile.full_name, phone: profile.phone }
    }
    return res.json({ profile: { ...profile, email: req.customer.email } })
  })

  app.post('/api/auth/register', registerRateLimit, async (req, res) => {
    const body = req.body && typeof req.body === 'object' ? req.body : {}
    const username = typeof body.username === 'string' ? body.username.trim().toLowerCase() : ''
    const fullName = typeof body.full_name === 'string' ? body.full_name.trim() : ''
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
    const phone = typeof body.phone === 'string' ? body.phone.trim() : ''
    const password = typeof body.password === 'string' ? body.password : ''

    if (!/^[a-z0-9_.-]{3,30}$/.test(username)) {
      return res.status(400).json({ error: 'Tên đăng nhập cần có 3–30 ký tự (chữ, số, ., _ hoặc -).' })
    }
    if (!fullName || fullName.length > 150) {
      return res.status(400).json({ error: 'Vui lòng nhập họ tên (tối đa 150 ký tự).' })
    }
    if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Vui lòng nhập email hợp lệ.' })
    }
    if (phone && !/^0\d{9}$/.test(phone)) {
      return res.status(400).json({ error: 'Số điện thoại cần gồm 10 chữ số, bắt đầu bằng 0.' })
    }
    if (password.length < 8 || Buffer.byteLength(password, 'utf8') > 72) {
      return res.status(400).json({ error: 'Mật khẩu cần có ít nhất 8 ký tự và không vượt quá 72 byte.' })
    }

    const passwordHash = await bcrypt.hash(password, 10)
    const { data: account, error: accountError } = await supabase
      .from('accounts')
      .insert({
        username,
        email,
        password_hash: passwordHash,
        role: 'customer',
        is_active: true
      })
      .select('id')
      .single()

    if (accountError) {
      if (accountError.code === '23505') {
        return res.status(409).json({ error: 'Tên đăng nhập hoặc email đã được sử dụng.' })
      }
      console.error('Supabase customer registration failed:', accountError.code)
      return res.status(500).json({ error: 'Không thể tạo tài khoản lúc này. Vui lòng thử lại.' })
    }

    const { error: profileError } = await supabase
      .from('profiles')
      .upsert({
        account_id: account.id,
        full_name: fullName,
        phone: phone || null,
        address: null,
        company_name: null
      }, { onConflict: 'account_id' })

    if (profileError) {
      const { error: rollbackError } = await supabase
        .from('accounts')
        .delete()
        .eq('id', account.id)
      if (rollbackError) {
        console.error('Supabase customer registration rollback failed:', rollbackError.code)
      }
      console.error('Supabase customer profile creation failed:', profileError.code)
      return res.status(500).json({ error: 'Không thể lưu hồ sơ đăng ký. Vui lòng thử lại.' })
    }

    return res.status(201).json({
      success: true,
      message: 'Tài khoản đã được tạo. Bạn có thể đăng nhập.'
    })
  })

  app.post('/api/auth/login', loginRateLimit, async (req, res) => {
    const body = req.body && typeof req.body === 'object' ? req.body : {}
    const identifier = typeof body.identifier === 'string'
      ? body.identifier.trim()
      : (typeof body.email === 'string' ? body.email.trim() : '')
    const password = typeof body.password === 'string' ? body.password : ''

    if (!identifier || identifier.length > 254 || !password || Buffer.byteLength(password, 'utf8') > 72) {
      return res.status(400).json({ error: 'Vui lòng nhập email hoặc tên đăng nhập và mật khẩu hợp lệ.' })
    }

    const isEmail = identifier.includes('@')
    if (
      (isEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier)) ||
      (!isEmail && !/^[a-z0-9_.-]{3,30}$/i.test(identifier))
    ) {
      return res.status(400).json({ error: 'Email hoặc tên đăng nhập không hợp lệ.' })
    }

    const accountQuery = supabase
      .from('accounts')
      .select('id, username, email, password_hash, role, is_active')
      .eq(isEmail ? 'email' : 'username', identifier.toLowerCase())
      .maybeSingle()
    const { data: account, error } = await accountQuery

    if (error) return res.status(500).json({ error: 'Không thể đăng nhập lúc này. Vui lòng thử lại.' })

    const validPassword = account && await bcrypt.compare(password, account.password_hash)
    if (!validPassword || !account.is_active) {
      return res.status(401).json({ error: 'Email/tên đăng nhập hoặc mật khẩu không chính xác.' })
    }

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('full_name, phone')
      .eq('account_id', account.id)
      .maybeSingle()

    if (profileError) return res.status(500).json({ error: 'Không thể tải thông tin tài khoản lúc này.' })

    const user = {
      id: account.id,
      username: account.username,
      email: account.email,
      full_name: profile?.full_name || account.username,
      phone: profile?.phone || null,
      role: account.role
    }

    setSessionCookie(res, createSession(user))
    return res.json({
      user,
      homeUrl: getHomeByRole(user.role),
      permissions: getPermissionsByRole(user.role)
    })
  })

  app.get('/api/auth/session', (req, res) => {
    const user = getSessionAccount(req)
    return res.json({
      user,
      homeUrl: user ? getHomeByRole(user.role) : '/',
      permissions: user ? getPermissionsByRole(user.role) : []
    })
  })

  app.post('/api/auth/logout', (req, res) => {
    const token = getSessionToken(req)
    if (token) sessions.delete(token)
    clearSessionCookie(res)
    return res.json({ success: true })
  })

  app.use('/pages/admin', (req, res, next) => {
    const user = getSessionAccount(req)
    if (!user) return res.redirect('/?login=required&next=admin')
    if (!STAFF_ROLES.has(user.role)) return res.redirect(getHomeByRole(user.role))
    next()
  })

  app.use('/pages/profile', (req, res, next) => {
    const user = getSessionAccount(req)
    if (!user) return res.redirect('/?login=required&next=profile')
    if (user.role !== 'customer') return res.redirect(getHomeByRole(user.role))
    next()
  })

  app.get(['/', '/index.html'], (_req, res) => res.sendFile(path.join(__dirname, 'index.html')))
  for (const directory of ['css', 'js', 'images', 'pages']) {
    app.use(`/${directory}`, express.static(path.join(__dirname, directory)))
  }

  app.use((err, _req, res, _next) => {
    console.error('Request failed:', err.message)
    res.status(500).json({ error: 'Đã xảy ra lỗi máy chủ.' })
  })

  app.listen(port, () => {
    console.log(`TEAVENTO is running at http://localhost:${port}`)
  })
}

startServer().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})