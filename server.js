require('dotenv').config()

const crypto = require('node:crypto')
const path = require('node:path')
const express = require('express')
const bcrypt = require('bcryptjs')
const { rateLimit } = require('express-rate-limit')

const app = express()
const port = Number(process.env.PORT || 3000)
const sessionDurationMs = 8 * 60 * 60 * 1000
const sessions = new Map()

function getSessionToken(req) {
  const cookies = (req.headers.cookie || '').split(';')
  const sessionCookie = cookies.map((cookie) => cookie.trim()).find((cookie) => cookie.startsWith('teavento_session='))
  return sessionCookie ? sessionCookie.slice('teavento_session='.length) : null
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
    sameSite: 'lax',
    path: '/',
    maxAge: sessionDurationMs
  })
}

function clearSessionCookie(res) {
  res.clearCookie('teavento_session', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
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

  app.use(express.json({ limit: '10kb' }))

  const profileColumns = 'account_id, full_name, phone, address, company_name, updated_at'
  function requireCustomer(req, res, next) {
    const user = getSessionAccount(req)
    if (!user) return res.status(401).json({ error: 'Vui lòng đăng nhập để xem hồ sơ.' })
    if (user.role !== 'customer') return res.status(403).json({ error: 'Chỉ khách hàng mới có hồ sơ này.' })
    req.customer = user
    next()
  }

  function requireAdmin(req, res, next) {
    const user = getSessionAccount(req)
    if (!user) return res.status(401).json({ error: 'Vui lòng đăng nhập tài khoản quản trị.' })
    if (user.role !== 'admin') return res.status(403).json({ error: 'Bạn không có quyền quản trị.' })
    req.admin = user
    next()
  }

  function parseRecordId(value) {
    const id = Number(value)
    return Number.isSafeInteger(id) && id > 0 ? id : null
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

  app.get('/api/admin/customers', requireAdmin, async (_req, res) => {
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

  app.patch('/api/admin/customers/:id', requireAdmin, async (req, res) => {
    const accountId = parseRecordId(req.params.id)
    const body = req.body && typeof req.body === 'object' ? req.body : {}
    if (!accountId) return res.status(400).json({ error: 'Mã khách hàng không hợp lệ.' })
    if (
      typeof body.full_name !== 'string' ||
      (body.phone !== undefined && typeof body.phone !== 'string') ||
      (body.address !== undefined && typeof body.address !== 'string') ||
      (body.company_name !== undefined && typeof body.company_name !== 'string')
    ) {
      return res.status(400).json({ error: 'Thông tin khách hàng không hợp lệ.' })
    }

    const fullName = body.full_name.trim()
    const phone = (body.phone || '').trim()
    const address = (body.address || '').trim()
    const companyName = (body.company_name || '').trim()
    if (!fullName || fullName.length > 150 || phone.length > 30 || address.length > 500 || companyName.length > 150) {
      return res.status(400).json({ error: 'Vui lòng kiểm tra họ tên, số điện thoại, địa chỉ và tên công ty.' })
    }

    const { data: account, error: accountError } = await supabase
      .from('accounts')
      .select('id')
      .eq('id', accountId)
      .eq('role', 'customer')
      .maybeSingle()

    if (accountError) {
      console.error('Supabase admin customer validation failed:', accountError.message)
      return res.status(500).json({ error: 'Không thể xác minh khách hàng.' })
    }
    if (!account) return res.status(404).json({ error: 'Không tìm thấy khách hàng.' })

    const { data: profile, error } = await supabase
      .from('profiles')
      .upsert({
        account_id: accountId,
        full_name: fullName,
        phone: phone || null,
        address: address || null,
        company_name: companyName || null,
        updated_at: new Date().toISOString()
      }, { onConflict: 'account_id' })
      .select(profileColumns)
      .single()

    if (error) {
      console.error('Supabase admin customer update failed:', error.message)
      return res.status(500).json({ error: 'Không thể cập nhật thông tin khách hàng.' })
    }

    return res.json({ profile })
  })

  app.get('/api/admin/orders', requireAdmin, async (_req, res) => {
    const { data: orders, error } = await supabase
      .from('orders')
      .select('id, order_code, account_id, event_date, setup_time_slot, event_address, district, guest_count, subtotal, discount_amount, total_amount, order_status, payment_status, notes, created_at, order_items(id, service_name, package_name, quantity, line_total)')
      .order('created_at', { ascending: false })

    if (error) {
      console.error('Supabase admin order lookup failed:', error.message)
      return res.status(500).json({ error: 'Không thể tải danh sách đơn hàng.' })
    }
    if (!orders.length) return res.json({ orders: [] })

    const accountIds = [...new Set(orders.map((order) => order.account_id))]
    const [accountsResult, profilesResult] = await Promise.all([
      supabase.from('accounts').select('id, username, email').in('id', accountIds),
      supabase.from('profiles').select('account_id, full_name, phone').in('account_id', accountIds)
    ])

    if (accountsResult.error || profilesResult.error) {
      console.error(
        'Supabase admin order customer lookup failed:',
        accountsResult.error?.message || profilesResult.error?.message
      )
      return res.status(500).json({ error: 'Không thể tải thông tin khách hàng của đơn hàng.' })
    }

    const accountsById = new Map(accountsResult.data.map((account) => [String(account.id), account]))
    const profilesByAccountId = new Map(profilesResult.data.map((profile) => [String(profile.account_id), profile]))
    const ordersWithCustomers = orders.map((order) => ({
      ...order,
      customer: {
        ...accountsById.get(String(order.account_id)),
        ...profilesByAccountId.get(String(order.account_id))
      }
    }))

    return res.json({ orders: ordersWithCustomers })
  })

  app.get('/api/admin/bookings', requireAdmin, async (_req, res) => {
    const { data: bookings, error } = await supabase
      .from('bookings')
      .select('id, customer_name, company_name, phone, email, service_id, event_date, event_time, location, guest_count, total_price, notes, status, created_at')
      .order('created_at', { ascending: false })

    if (error) {
      console.error('Supabase admin booking lookup failed:', error.message)
      return res.status(500).json({ error: 'Không thể tải các yêu cầu đặt tiệc cũ.' })
    }
    if (!bookings.length) return res.json({ bookings: [] })

    const serviceIds = [...new Set(bookings.map((booking) => booking.service_id).filter(Boolean))]
    let servicesById = new Map()
    if (serviceIds.length) {
      const { data: services, error: serviceError } = await supabase
        .from('services')
        .select('id, name')
        .in('id', serviceIds)

      if (serviceError) {
        console.error('Supabase admin booking service lookup failed:', serviceError.message)
        return res.status(500).json({ error: 'Không thể tải thông tin dịch vụ của yêu cầu đặt tiệc.' })
      }
      servicesById = new Map(services.map((service) => [String(service.id), service.name]))
    }

    return res.json({
      bookings: bookings.map((booking) => ({
        ...booking,
        service_name: servicesById.get(String(booking.service_id)) || null
      }))
    })
  })

  app.patch('/api/admin/orders/:id/status', requireAdmin, async (req, res) => {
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

    if (lookupError) {
      console.error('Supabase admin order validation failed:', lookupError.message)
      return res.status(500).json({ error: 'Không thể xác minh đơn hàng.' })
    }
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

    if (error) {
      console.error('Supabase admin order update failed:', error.message)
      return res.status(500).json({ error: 'Không thể cập nhật trạng thái đơn hàng.' })
    }

    return res.json({ order })
  })

  app.get('/api/admin/categories', requireAdmin, async (_req, res) => {
    const { data: categories, error } = await supabase
      .from('categories')
      .select('id, name, slug, description, created_at')
      .order('name')

    if (error) {
      console.error('Supabase admin category lookup failed:', error.message)
      return res.status(500).json({ error: 'Không thể tải danh mục sản phẩm.' })
    }

    return res.json({ categories })
  })

  app.post('/api/admin/categories', requireAdmin, async (req, res) => {
    const categoryInput = parseCategoryInput(req.body)
    if (!categoryInput) {
      return res.status(400).json({ error: 'Tên, slug hoặc mô tả danh mục không hợp lệ.' })
    }

    const { data: category, error } = await supabase
      .from('categories')
      .insert(categoryInput)
      .select('id, name, slug, description, created_at')
      .single()

    if (error) {
      if (error.code === '23505') return res.status(409).json({ error: 'Slug danh mục đã tồn tại.' })
      console.error('Supabase admin category creation failed:', error.message)
      return res.status(500).json({ error: 'Không thể tạo danh mục.' })
    }

    return res.status(201).json({ category })
  })

  app.patch('/api/admin/categories/:id', requireAdmin, async (req, res) => {
    const categoryId = parseRecordId(req.params.id)
    const categoryInput = parseCategoryInput(req.body)
    if (!categoryId) return res.status(400).json({ error: 'Mã danh mục không hợp lệ.' })
    if (!categoryInput) {
      return res.status(400).json({ error: 'Tên, slug hoặc mô tả danh mục không hợp lệ.' })
    }

    const { data: category, error } = await supabase
      .from('categories')
      .update(categoryInput)
      .eq('id', categoryId)
      .select('id, name, slug, description, created_at')
      .maybeSingle()

    if (error) {
      if (error.code === '23505') return res.status(409).json({ error: 'Slug danh mục đã tồn tại.' })
      console.error('Supabase admin category update failed:', error.message)
      return res.status(500).json({ error: 'Không thể cập nhật danh mục.' })
    }
    if (!category) return res.status(404).json({ error: 'Không tìm thấy danh mục.' })

    return res.json({ category })
  })

  app.delete('/api/admin/categories/:id', requireAdmin, async (req, res) => {
    const categoryId = parseRecordId(req.params.id)
    if (!categoryId) return res.status(400).json({ error: 'Mã danh mục không hợp lệ.' })

    const { data: category, error } = await supabase
      .from('categories')
      .delete()
      .eq('id', categoryId)
      .select('id')
      .maybeSingle()

    if (error) {
      console.error('Supabase admin category deletion failed:', error.message)
      return res.status(500).json({ error: 'Không thể xóa danh mục.' })
    }
    if (!category) return res.status(404).json({ error: 'Không tìm thấy danh mục.' })

    return res.json({ success: true })
  })

  app.get('/api/orders', requireCustomer, async (req, res) => {
    const { data: orders, error } = await supabase
      .from('orders')
      .select(`
        id, order_code, event_date, setup_time_slot, event_address, district,
        guest_count, subtotal, discount_amount, total_amount, order_status,
        payment_status, created_at,
        order_items(id, service_name, package_name, quantity, line_total)
      `)
      .eq('account_id', req.customer.id)
      .order('created_at', { ascending: false })

    if (error) {
      console.error('Supabase customer order lookup failed:', error.message)
      return res.status(500).json({ error: 'Không thể tải đơn hàng. Hãy kiểm tra cấu trúc bảng orders.' })
    }

    return res.json({ orders })
  })

  app.get('/api/services', async (_req, res) => {
    const [servicesResult, categoriesResult] = await Promise.all([
      supabase
        .from('services')
        .select('id, category_id, name, description, price_per_guest, min_guests, image_url, is_featured')
        .order('id'),
      supabase.from('categories').select('id, name, slug')
    ])

    if (servicesResult.error || categoriesResult.error) {
      console.error(
        'Supabase service catalog lookup failed:',
        servicesResult.error?.message || categoriesResult.error?.message
      )
      return res.status(500).json({ error: 'Không thể tải danh sách dịch vụ lúc này.' })
    }

    const categoriesById = new Map(categoriesResult.data.map((category) => [String(category.id), category]))
    const services = servicesResult.data.map((service) => {
      const category = categoriesById.get(String(service.category_id))
      return {
        ...service,
        category_name: category?.name || 'Chưa phân loại',
        category_slug: category?.slug || null
      }
    })

    return res.json({ services })
  })

  app.get('/api/vouchers', async (_req, res) => {
    const { data: vouchers, error } = await supabase
      .from('vouchers')
      .select('id, code, description, type, value, min_order, max_discount, expiry_date, usage_limit, used_count')
      .eq('is_active', true)
      .order('created_at', { ascending: false })

    if (error) {
      console.error('Supabase voucher lookup failed:', error.message)
      return res.status(500).json({ error: 'Không thể tải danh sách voucher lúc này.' })
    }

    return res.json({ vouchers })
  })

  app.get('/api/profile', requireCustomer, async (req, res) => {
    const { data: existingProfile, error: profileError } = await supabase
      .from('profiles')
      .select(profileColumns)
      .eq('account_id', req.customer.id)
      .maybeSingle()

    if (profileError) {
      console.error('Supabase profile lookup failed:', profileError.message)
      return res.status(500).json({ error: 'Không thể tải hồ sơ. Hãy kiểm tra cấu trúc bảng profiles.' })
    }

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

    if (error) {
      console.error('Supabase profile creation failed:', error.message)
      return res.status(500).json({ error: 'Không thể khởi tạo hồ sơ khách hàng.' })
    }

    return res.json({ profile: { ...profile, email: req.customer.email } })
  })

  app.patch('/api/profile', requireCustomer, async (req, res) => {
    const body = req.body && typeof req.body === 'object' ? req.body : {}
    if (
      typeof body.full_name !== 'string' ||
      (body.phone !== undefined && typeof body.phone !== 'string') ||
      (body.address !== undefined && typeof body.address !== 'string') ||
      (body.company_name !== undefined && typeof body.company_name !== 'string')
    ) {
      return res.status(400).json({ error: 'Dữ liệu hồ sơ không hợp lệ.' })
    }

    const fullName = body.full_name.trim()
    const phone = (body.phone || '').trim()
    const address = (body.address || '').trim()
    const companyName = (body.company_name || '').trim()

    if (!fullName || fullName.length > 150 || phone.length > 30 || address.length > 500 || companyName.length > 150) {
      return res.status(400).json({ error: 'Vui lòng kiểm tra họ tên, số điện thoại, địa chỉ và tên công ty.' })
    }

    const { data: profile, error } = await supabase
      .from('profiles')
      .upsert({
        account_id: req.customer.id,
        full_name: fullName,
        phone: phone || null,
        address: address || null,
        company_name: companyName || null,
        updated_at: new Date().toISOString()
      }, { onConflict: 'account_id' })
      .select(profileColumns)
      .single()

    if (error) {
      console.error('Supabase profile update failed:', error.message)
      return res.status(500).json({ error: 'Không thể lưu hồ sơ khách hàng.' })
    }

    const token = getSessionToken(req)
    const session = token && sessions.get(token)
    if (session) {
      session.account = { ...session.account, full_name: profile.full_name, phone: profile.phone }
    }

    return res.json({ profile: { ...profile, email: req.customer.email } })
  })

  app.post('/api/auth/login', loginRateLimit, async (req, res) => {
    const body = req.body && typeof req.body === 'object' ? req.body : {}
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
    const password = typeof body.password === 'string' ? body.password : ''

    if (!email || email.length > 254 || !password || Buffer.byteLength(password, 'utf8') > 72) {
      return res.status(400).json({ error: 'Vui lòng nhập email và mật khẩu hợp lệ.' })
    }

    const { data: account, error } = await supabase
      .from('accounts')
      .select('id, username, email, password_hash, role, is_active')
      .eq('email', email)
      .maybeSingle()

    if (error) {
      console.error('Supabase account lookup failed:', error.message)
      return res.status(500).json({ error: 'Không thể đăng nhập lúc này. Vui lòng thử lại.' })
    }

    const validPassword = account && await bcrypt.compare(password, account.password_hash)
    if (!validPassword || !account.is_active) {
      return res.status(401).json({ error: 'Email hoặc mật khẩu không chính xác.' })
    }

    const user = {
      id: account.id,
      username: account.username,
      email: account.email,
      full_name: account.username,
      phone: null,
      role: account.role
    }

    setSessionCookie(res, createSession(user))
    return res.json({ user })
  })

  app.get('/api/auth/session', (req, res) => {
    const user = getSessionAccount(req)
    return res.json({ user })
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
    if (user.role !== 'admin') return res.status(403).send('Bạn không có quyền truy cập trang quản trị.')
    next()
  })

  app.use('/pages/profile', (req, res, next) => {
    const user = getSessionAccount(req)
    if (!user) return res.redirect('/?login=required&next=profile')
    if (user.role !== 'customer') return res.status(403).send('Trang này dành cho khách hàng.')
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
