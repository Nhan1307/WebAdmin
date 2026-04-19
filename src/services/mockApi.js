const API_BASE = 'https://smcride-001-site1.jtempurl.com'
const USE_MOCK = false

const wait = (ms = 300) => new Promise((resolve) => setTimeout(resolve, ms))

const DEFAULT_MOCK_USERS = [
  { fullName: 'Admin User', email: 'admin@smc.local', password: 'Admin@123', systemRole: 'admin' },
  { fullName: 'Staff User', email: 'staff@smc.local', password: 'Staff@123', systemRole: 'staff' },
]

const USERS_STORAGE_KEY = 'smc.mock.users'

function loadUsers() {
  try {
    const raw = localStorage.getItem(USERS_STORAGE_KEY)
    if (!raw) {
      localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(DEFAULT_MOCK_USERS))
      return [...DEFAULT_MOCK_USERS]
    }

    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed) || parsed.length === 0) {
      localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(DEFAULT_MOCK_USERS))
      return [...DEFAULT_MOCK_USERS]
    }

    return parsed
  } catch {
    return [...DEFAULT_MOCK_USERS]
  }
}

function saveUsers(users) {
  localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users))
}

async function request(path, options = {}) {
  const token = localStorage.getItem('smc.session.token')

  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
    ...options,
  })

  if (!res.ok) {
    const text = await res.text()
    throw new Error(text || `Request failed: ${res.status}`)
  }

  const ct = res.headers.get('content-type') || ''
  if (!ct.includes('application/json')) return null
  return res.json()
}

export async function systemUserLogin({ email, password }) {
  if (!USE_MOCK) {
    return request('/api/auth/systemuser-login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    })
  }

  await wait()
  const users = loadUsers()
  const user = users.find((u) => u.email.toLowerCase() === email.toLowerCase().trim() && u.password === password)
  if (!user) throw new Error('Sai email hoặc mật khẩu')

  return {
    token: 'mock-jwt-token',
    refreshToken: 'mock-refresh-token',
    user: { fullName: user.fullName, email: user.email, systemRole: user.systemRole },
  }
}

export async function systemUserRegister({ fullName, email, password, systemRole }) {
  if (!USE_MOCK) {
    const roleRaw = String(systemRole || 'staff').toLowerCase()
    const roleValue = roleRaw === 'admin' ? 'Admin' : 'Staff'

    const form = new FormData()
    form.append('FullName', fullName)
    form.append('Email', email)
    form.append('Password', password)
    form.append('SystemRole', roleValue)

    let res = await fetch(`${API_BASE}/api/auth/systemuser-register`, { method: 'POST', body: form })

    if (!res.ok) {
      // fallback: some backends accept JSON payload instead of multipart/form-data
      res = await fetch(`${API_BASE}/api/auth/systemuser-register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName,
          email,
          password,
          systemRole: roleValue,
          SystemRole: roleValue,
        }),
      })
    }

    if (!res.ok) {
      const text = await res.text()
      throw new Error(text || `Đăng ký thất bại (${res.status})`)
    }

    return { success: true }
  }

  await wait()
  if (!fullName || !email || !password) throw new Error('Vui lòng nhập đầy đủ thông tin')

  const users = loadUsers()
  if (users.some((u) => u.email.toLowerCase() === email.toLowerCase().trim())) throw new Error('Email đã tồn tại')

  const newUser = {
    fullName,
    email: email.toLowerCase().trim(),
    password,
    systemRole: (systemRole || 'staff').toLowerCase() === 'admin' ? 'admin' : 'staff',
  }
  users.push(newUser)
  saveUsers(users)
  return { success: true, user: { fullName: newUser.fullName, email: newUser.email, systemRole: newUser.systemRole } }
}

export async function getAdminSummary({ from, to } = {}) {
  if (!USE_MOCK) {
    let qFrom = from
    let qTo = to

    if (!qFrom || !qTo) {
      const now = new Date()
      const fromDate = new Date(now)
      fromDate.setDate(now.getDate() - 30)
      qFrom = fromDate.toISOString().slice(0, 10)
      qTo = now.toISOString().slice(0, 10)
    }

    const raw = await request(`/api/Admin/dashboard/summary?from=${encodeURIComponent(qFrom)}&to=${encodeURIComponent(qTo)}`)
    const src = raw?.data || raw

    const totalUsers =
      src?.totalUsers ??
      src?.TotalUsers ??
      src?.userCount ??
      src?.UserCount ??
      src?.participation?.activeStudents ??
      src?.participation?.participatingStudents ??
      0

    const totalTrips =
      src?.totalTrips ??
      src?.TotalTrips ??
      src?.tripCount ??
      src?.TripCount ??
      src?.trips?.total ??
      0

    const revenue =
      src?.revenue?.grossPoint ??
      src?.revenue?.grossPoints ??
      src?.revenue?.gross ??
      src?.Revenue?.grossPoint ??
      src?.Revenue?.grossPoints ??
      src?.totalRevenue ??
      src?.TotalRevenue ??
      src?.revenue ??
      0

    const completionRate =
      src?.completionRate ??
      src?.CompletionRate ??
      src?.tripCompletionRate ??
      src?.TripCompletionRate ??
      src?.trips?.completionRatePercent ??
      0

    const complaintRate =
      src?.complaintRate ??
      src?.complaints?.complaintRatePercent ??
      0

    const participationRate =
      src?.participationRate ??
      src?.participation?.participationRatePercent ??
      0

    return {
      totalUsers,
      totalTrips,
      revenue,
      completionRate,
      complaintRate,
      participationRate,
      raw: src,
    }
  }

  await wait(220)
  return {
    totalUsers: 40689,
    totalTrips: 10293,
    revenue: 36630000,
    completionRate: 90,
    complaintRate: 2.7,
    participationRate: 100,
  }
}

export async function getAdminVouchers() {
  if (!USE_MOCK) return request('/api/Admin/vouchers')
  await wait(240)
  return [
    { voucherId: 1, code: 'MORNING30', voucherType: 'MASS', createdAt: '2026-04-11', available: true, name: 'Giảm 30% chuyến sáng' },
    { voucherId: 2, code: 'KTX20', voucherType: 'AREA', createdAt: '2026-04-11', available: false, name: 'Giảm 20k khu KTX' },
    { voucherId: 3, code: 'SUPPORT50', voucherType: 'COMPENSATE', createdAt: '2026-04-10', available: true, name: 'Bù phí sự cố' },
  ]
}

export async function createAdminVoucher(payload) {
  if (!USE_MOCK) {
    return request('/api/Admin/vouchers', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  }

  await wait(240)
  return {
    voucherId: Math.floor(Math.random() * 100000),
    ...payload,
  }
}

export async function updateAdminVoucher(voucherId, payload) {
  if (!USE_MOCK) {
    return request(`/api/Admin/vouchers/${voucherId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    })
  }

  await wait(220)
  return { success: true, voucherId, ...payload }
}

export async function deleteAdminVoucher(voucherId) {
  if (!USE_MOCK) {
    return request(`/api/Admin/vouchers/${voucherId}`, {
      method: 'DELETE',
    })
  }

  await wait(220)
  return { success: true }
}

export async function setAdminVoucherActive(voucherId, isActive, expiredAt = null) {
  if (!USE_MOCK) {
    const params = new URLSearchParams()
    params.set('isActive', String(Boolean(isActive)))

    if (isActive) {
      const fallbackExpiredAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
      const resolvedExpiredAt = expiredAt ? (expiredAt instanceof Date ? expiredAt.toISOString() : String(expiredAt)) : fallbackExpiredAt.toISOString()
      params.set('expiredAt', resolvedExpiredAt)
    } else if (expiredAt) {
      const normalizedExpiredAt = expiredAt instanceof Date ? expiredAt.toISOString() : String(expiredAt)
      params.set('expiredAt', normalizedExpiredAt)
    }

    return request(`/api/Admin/vouchers/${voucherId}/active?${params.toString()}`, {
      method: 'PUT',
    })
  }

  await wait(220)
  return { success: true }
}

export async function grantAdminVoucherToStudent(voucherId, studentId, reason = '') {
  if (!USE_MOCK) {
    return request(`/api/Admin/vouchers/${voucherId}/grant/${studentId}?reason=${encodeURIComponent(reason)}`, {
      method: 'POST',
    })
  }

  await wait(220)
  return { success: true }
}

export async function grantAdminVoucherToAll(voucherId, reason = '') {
  if (!USE_MOCK) {
    return request(`/api/Admin/vouchers/${voucherId}/grant-all`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    })
  }

  await wait(220)
  return { success: true }
}

export async function getAdminTripQuality() {
  if (!USE_MOCK) {
    const now = new Date()
    const fromDate = new Date(now)
    fromDate.setDate(now.getDate() - 30)
    const from = fromDate.toISOString().slice(0, 10)
    const to = now.toISOString().slice(0, 10)

    const raw = await request(`/api/Admin/dashboard/summary?from=${from}&to=${to}`)
    const src = raw?.data || raw

    const totalTrips = src?.trips?.total ?? src?.totalTrips ?? src?.data?.totalTrips ?? 0
    const completionRate = src?.trips?.completionRatePercent ?? src?.completionRate ?? src?.tripCompletionRate ?? src?.data?.completionRate ?? 0
    const complaintRate = src?.complaints?.complaintRatePercent ?? src?.complaintRate ?? src?.data?.complaintRate ?? 0

    return {
      stats: [
        { title: 'Tổng chuyến', value: String(totalTrips), trend: 'Từ dashboard summary', up: true },
        { title: 'Tỷ lệ hoàn thành', value: `${completionRate}%`, trend: 'Từ dashboard summary', up: true },
        { title: 'Khiếu nại hợp lệ', value: `${complaintRate}%`, trend: 'Từ dashboard summary', up: false },
        { title: 'Khiếu nại đã xử lý', value: '—', trend: 'Chưa có field riêng', up: true },
      ],
      weeklyCompletion: [85, 92, 88, 95, 90, 93, 89],
      complaintReasons: [
        { name: 'Driver đến trễ', value: '34%' },
        { name: 'Sai điểm đón/trả', value: '26%' },
        { name: 'Ứng xử không phù hợp', value: '22%' },
        { name: 'Khác', value: '18%' },
      ],
    }
  }

  await wait(220)
  return {
    stats: [
      { title: 'Tổng chuyến', value: '14,289', trend: '+ 3.2% tháng này', up: true },
      { title: 'Tỷ lệ hoàn thành', value: '92.8%', trend: '+ 1.4%', up: true },
      { title: 'Khiếu nại hợp lệ', value: '2.1%', trend: '+ 0.3%', up: false },
      { title: 'Khiếu nại đã xử lý', value: '96%', trend: 'SLA ổn định', up: true },
    ],
    weeklyCompletion: [85, 92, 88, 95, 90, 93, 89],
    complaintReasons: [
      { name: 'Driver đến trễ', value: '34%' },
      { name: 'Sai điểm đón/trả', value: '26%' },
      { name: 'Ứng xử không phù hợp', value: '22%' },
      { name: 'Khác', value: '18%' },
    ],
  }
}

export async function getAdminHotspots() {
  if (!USE_MOCK) {
    const raw = await request('/api/Admin/dashboard/heatmap?type=pickup&top=10')
    const list = Array.isArray(raw) ? raw : raw?.items || raw?.data?.items || raw?.data || []

    const mapped = list.map((item, idx) => {
      const locationText = item?.location || item?.locationName || item?.label || `Khu vực ${idx + 1}`
      const [namePart, coordPart] = String(locationText).split('|@')
      const latMatch = coordPart?.match(/lat:([\d.-]+)/i)
      const lngMatch = coordPart?.match(/lng:([\d.-]+)/i)

      return {
        name: (namePart || locationText).trim(),
        value: `${item?.count ?? item?.value ?? 0} lượt`,
        count: Number(item?.count ?? item?.value ?? 0),
        lat: latMatch ? Number(latMatch[1]) : null,
        lng: lngMatch ? Number(lngMatch[1]) : null,
      }
    })

    // Gộp theo tên khu vực để tránh cùng 1 điểm xuất hiện nhiều lần.
    const byName = new Map()
    for (const item of mapped) {
      const key = String(item.name || '').trim().toLowerCase()
      if (!key) continue
      const existing = byName.get(key)
      if (!existing) {
        byName.set(key, { ...item })
        continue
      }
      const nextCount = Number(existing.count || 0) + Number(item.count || 0)
      byName.set(key, {
        ...existing,
        count: nextCount,
        value: `${nextCount.toLocaleString('vi-VN')} lượt`,
        // Giữ tọa độ đầu tiên nếu đã có; fallback sang item mới khi thiếu.
        lat: existing.lat ?? item.lat,
        lng: existing.lng ?? item.lng,
      })
    }

    const uniqueMapped = [...byName.values()]
    const sorted = [...uniqueMapped].sort((a, b) => b.count - a.count)
    const high = sorted.slice(0, 5)
    const highNames = new Set(high.map((x) => String(x.name).trim().toLowerCase()))
    const low = [...sorted]
      .reverse()
      .filter((x) => !highNames.has(String(x.name).trim().toLowerCase()))
      .slice(0, 5)

    return {
      high,
      low,
    }
  }

  await wait(220)
  return {
    high: [
      { name: 'Cổng A - ĐH X', value: '1,240 lượt' },
      { name: 'KTX Khu B', value: '1,012 lượt' },
      { name: 'Thư viện trung tâm', value: '903 lượt' },
    ],
    low: [
      { name: 'Nhà thi đấu cũ', value: '76 lượt' },
      { name: 'Khu thực hành C', value: '59 lượt' },
      { name: 'Bãi xe phụ', value: '41 lượt' },
    ],
  }
}

export async function getAdminParticipation(options = {}) {
  if (!USE_MOCK) {
    const period = options?.period || 'month'
    const periods = Number(options?.periods || 6)
    const raw = await request(`/api/Admin/dashboard/participation?period=${period}&periods=${periods}`)
    const src = raw?.data || raw || {}

    const series =
      src?.growthByPeriod ||
      src?.trend ||
      src?.series ||
      src?.items ||
      src?.data ||
      []

    const growthFromApi = Array.isArray(series)
      ? series
          .map((x) =>
            Number(
              x?.total ??
                x?.value ??
                x?.count ??
                x?.participants ??
                (Number(x?.students || 0) + Number(x?.drivers || 0) + Number(x?.staff || 0) + Number(x?.admins || 0)),
            ),
          )
          .filter((n) => Number.isFinite(n))
      : []

    const growth = growthFromApi.length ? growthFromApi : [30, 45, 38, 50, 60, 56]

    const split = src?.currentSplit || src?.split || src?.roleSplit || {}

    const student = Number(split?.studentPercent ?? split?.student ?? split?.students ?? 67)
    const driver = Number(split?.driverPercent ?? split?.driver ?? split?.drivers ?? 23)
    const system = Number(
      split?.system ??
        split?.systemPercent ??
        (Number(split?.staffPercent ?? split?.staff ?? 8) + Number(split?.adminPercent ?? split?.admin ?? 2)),
    )

    const total = student + driver + system || 1
    const normalizedSplit = {
      student: Math.round((student / total) * 100),
      driver: Math.round((driver / total) * 100),
      system: Math.max(0, 100 - Math.round((student / total) * 100) - Math.round((driver / total) * 100)),
    }

    return {
      growth,
      split: normalizedSplit,
      raw: src,
    }
  }

  await wait(220)
  return {
    growth: [30, 45, 38, 50, 60, 56],
    split: { student: 67, driver: 23, system: 10 },
    raw: null,
  }
}

export async function getAdminAccounts() {
  if (!USE_MOCK) {
    const raw = await request('/api/Admin/accounts/system-users?page=1&size=20')
    const list = raw?.items || raw?.data?.items || raw?.data || (Array.isArray(raw) ? raw : [])

    return list.map((u, idx) => ({
      id: u?.systemUserId ?? u?.id ?? idx + 1,
      name: u?.fullName || u?.name || u?.email || `User ${idx + 1}`,
      role: String(u?.role || 'staff').toUpperCase(),
      status: u?.isActive === false ? 'Đã khoá' : 'Đang hoạt động',
      action: 'Khoá · Phân quyền',
    }))
  }

  await wait(220)
  return [
    { id: 1, name: 'Ngô Hải Nam', role: 'STAFF', status: 'Đang hoạt động', action: 'Khoá · Phân quyền' },
    { id: 2, name: 'Lê Thu Hương', role: 'STAFF', status: 'Đang hoạt động', action: 'Khoá · Phân quyền' },
    { id: 3, name: 'Trần Hoàng An', role: 'STAFF', status: 'Đã khoá', action: 'Mở khoá · Phân quyền' },
    { id: 4, name: 'Admin System', role: 'ADMIN', status: 'Đang hoạt động', action: 'Xem' },
  ]
}

export async function setAdminAccountActive(systemUserId, isActive) {
  if (!USE_MOCK) {
    const activeValue = isActive ? 'true' : 'false'
    try {
      // Swagger expects isActive in query string.
      return await request(`/api/Admin/accounts/system-users/${systemUserId}/active?isActive=${activeValue}`, {
        method: 'PUT',
      })
    } catch {
      // Fallback for backends still accepting JSON body.
      return request(`/api/Admin/accounts/system-users/${systemUserId}/active`, {
        method: 'PUT',
        body: JSON.stringify({ isActive, IsActive: isActive }),
      })
    }
  }

  await wait(200)
  return { success: true }
}

export async function setAdminAccountRole(systemUserId, role) {
  if (!USE_MOCK) {
    const roleValue = String(role || 'staff').toLowerCase() === 'admin' ? 'Admin' : 'Staff'
    try {
      // Swagger expects role in query string.
      return await request(`/api/Admin/accounts/system-users/${systemUserId}/role?role=${encodeURIComponent(roleValue)}`, {
        method: 'PUT',
      })
    } catch {
      // Fallback for backends still accepting JSON body.
      return request(`/api/Admin/accounts/system-users/${systemUserId}/role`, {
        method: 'PUT',
        body: JSON.stringify({ role: roleValue, Role: roleValue, systemRole: roleValue }),
      })
    }
  }

  await wait(200)
  return { success: true }
}

export async function getAdminNotifications() {
  if (!USE_MOCK) {
    const raw = await request('/api/Admin/notifications/config')
    const src = raw?.data || raw || {}

    const prettyKey = (key) => {
      const k = String(key || '')
      const map = {
        inApp: { name: 'Thông báo trong ứng dụng', desc: 'Gửi thông báo trực tiếp trong app' },
        email: { name: 'Email', desc: 'Gửi thông báo qua email' },
        sms: { name: 'SMS', desc: 'Gửi thông báo qua tin nhắn SMS' },
        push: { name: 'Push Notification', desc: 'Thông báo đẩy trên thiết bị' },
        broadcastEnabled: { name: 'Bật phát thông báo diện rộng', desc: 'Cho phép gửi broadcast notification' },
        digestEnabled: { name: 'Bật bản tin tổng hợp', desc: 'Cho phép gửi digest định kỳ' },
        digestCron: { name: 'Lịch gửi bản tin', desc: 'Chu kỳ cron để gửi digest' },
        quietHours: { name: 'Giờ yên lặng', desc: 'Khoảng thời gian hạn chế gửi thông báo' },
      }
      return map[k] || { name: k, desc: `Cấu hình ${k}` }
    }

    const toEnabled = (value, fallback = true) => {
      if (typeof value === 'boolean') return value
      if (typeof value === 'number') return value !== 0
      if (typeof value === 'string') {
        const v = value.trim().toLowerCase()
        if (['true', 'on', 'enabled', '1', 'active'].includes(v)) return true
        if (['false', 'off', 'disabled', '0', 'inactive'].includes(v)) return false
      }
      return fallback
    }

    const channelSource = src?.channels || src?.notificationChannels || src?.channelConfigs || src?.items || src?.list || []

    const scheduleSource = src?.schedules || src?.scheduleConfigs || src?.jobs || src?.timers || src?.rules || []

    const channels = Array.isArray(channelSource)
      ? channelSource.map((item, idx) => ({
          key: item?.key || item?.name || item?.channelName || `channel_${idx + 1}`,
          group: 'channels',
          name: item?.name || item?.channelName || item?.title || `Kênh ${idx + 1}`,
          desc: item?.desc || item?.description || item?.note || 'Không có mô tả',
          enabled: toEnabled(item?.enabled ?? item?.isEnabled ?? item?.status, true),
        }))
      : channelSource && typeof channelSource === 'object'
        ? Object.entries(channelSource).map(([key, value]) => ({
            key,
            group: 'channels',
            name: prettyKey(key).name,
            desc: prettyKey(key).desc,
            enabled: toEnabled(value, false),
          }))
        : []

    const schedulesFromArray = Array.isArray(scheduleSource)
      ? scheduleSource.map((item, idx) => ({
          key: item?.key || item?.name || item?.jobName || `schedule_${idx + 1}`,
          group: 'schedule',
          name: item?.name || item?.jobName || item?.title || `Lịch ${idx + 1}`,
          desc:
            item?.desc ||
            item?.description ||
            item?.cronExpression ||
            item?.time ||
            item?.runAt ||
            'Không có mô tả',
          enabled: toEnabled(item?.enabled ?? item?.isEnabled ?? item?.status, true),
        }))
      : []

    const schedulesFromObject = src?.schedule && typeof src.schedule === 'object'
      ? Object.entries(src.schedule).map(([key, value]) => ({
          key,
          group: 'schedule',
          name: prettyKey(key).name,
          desc: typeof value === 'string' ? `${prettyKey(key).desc}: ${value}` : prettyKey(key).desc,
          enabled: typeof value === 'boolean' ? value : null,
        }))
      : []

    const quietHoursRows = src?.quietHours && typeof src.quietHours === 'object'
      ? [
          {
            key: 'quietHours.enabled',
            group: 'quietHours',
            name: prettyKey('quietHours').name,
            desc: `from ${src.quietHours.from || '--:--'} to ${src.quietHours.to || '--:--'}`,
            enabled: toEnabled(src.quietHours.enabled, false),
          },
        ]
      : []

    const schedules = [...schedulesFromArray, ...schedulesFromObject, ...quietHoursRows]

    return { channels, schedules, raw: src }
  }
  await wait(200)
  return {
    channels: [
      { key: 'inApp', group: 'channels', name: 'Thông báo in-app', desc: 'Gửi tới Student/Driver ngay trong ứng dụng', enabled: true },
      { key: 'email', group: 'channels', name: 'Email thông báo', desc: 'Nhận tổng hợp sự cố và cảnh báo hàng ngày', enabled: true },
      { key: 'sms', group: 'channels', name: 'SMS khẩn cấp', desc: 'Chỉ gửi cho sự cố mức nghiêm trọng', enabled: false },
    ],
    schedules: [
      { key: 'broadcastEnabled', group: 'schedule', name: 'Lịch gửi báo cáo hệ thống', desc: 'Mỗi ngày 07:00', enabled: true },
      { key: 'digestEnabled', group: 'schedule', name: 'Lịch nhắc kiểm tra tài khoản Driver', desc: 'Mỗi thứ 2 hàng tuần', enabled: true },
    ],
    raw: {},
  }
}

export async function updateAdminNotificationsConfig(payload) {
  if (!USE_MOCK) {
    return request('/api/Admin/notifications/config', {
      method: 'PUT',
      body: JSON.stringify(payload),
    })
  }
  await wait(220)
  return { success: true, data: payload }
}

export async function getStaffPendingDrivers() {
  if (!USE_MOCK) {
    const raw = await request('/api/Staff/pending/drivers')
    const list = raw?.items || raw?.data?.items || raw?.data || (Array.isArray(raw) ? raw : [])
    return list.map((x, idx) => ({
      id: x?.driverProfileId || x?.id || x?.driverId || idx + 1,
      systemUserId: x?.systemUserId || x?.userId || x?.staffUserId || null,
      fullName: x?.fullName || x?.name || x?.driverName || `Driver #${idx + 1}`,
      status: x?.status || x?.documentStatus || 'Đầy đủ',
      submittedAt: x?.submittedAt || x?.createdAt || '-',
    }))
  }
  await wait(220)
  return [
    { id: 1, fullName: 'Nguyễn Văn A', status: 'Đầy đủ', submittedAt: '11/04' },
    { id: 2, fullName: 'Trần Bảo K', status: 'Thiếu GPLX', submittedAt: '11/04' },
    { id: 3, fullName: 'Lê Minh Q', status: 'Đầy đủ', submittedAt: '10/04' },
  ]
}

export async function setStaffDriverApproval(driverProfileId, isApproved, rejectionReason = '', systemUserIdInput = null) {
  if (!USE_MOCK) {
    const normalizedReason = String(rejectionReason || '').trim()
    const systemUserId = Number(systemUserIdInput ?? 0)
    const payload = {
      isApproved,
      rejectionReason: isApproved ? '' : normalizedReason,
      systemUserId: Number.isFinite(systemUserId) && systemUserId > 0 ? systemUserId : undefined,
    }
    return request(`/api/DriverProfile/Approval/${driverProfileId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    })
  }

  await wait(220)
  return { success: true }
}

export async function getStaffComplaints() {
  if (!USE_MOCK) {
    const raw = await request('/api/Staff/complaints')
    const list = raw?.items || raw?.data?.items || raw?.data || (Array.isArray(raw) ? raw : [])
    return list.map((x, idx) => ({
      id: x?.id || x?.complaintId || `C-${1200 + idx}`,
      sender: x?.sender || x?.createdByRole || x?.reporterRole || 'User',
      type: x?.type || x?.category || x?.complaintType || 'Khác',
      status: x?.status || x?.state || 'Mới tạo',
    }))
  }
  await wait(220)
  return [
    { id: 'C-1291', sender: 'Student', type: 'Sai tuyến', status: 'Đang xử lý' },
    { id: 'C-1288', sender: 'Driver', type: 'Thanh toán', status: 'Mới tạo' },
    { id: 'C-1283', sender: 'Student', type: 'Thái độ tài xế', status: 'Chờ phản hồi' },
    { id: 'C-1279', sender: 'Driver', type: 'Tài khoản', status: 'Đang xử lý' },
  ]
}

export async function updateStaffComplaintStatus(complaintId, status) {
  if (!complaintId) throw new Error('Missing complaintId')
  if (!status) throw new Error('Missing status')

  return request(`/api/Staff/complaints/${complaintId}/status`, {
    method: 'PUT',
    body: JSON.stringify({
      status,
      Status: status, // phòng trường hợp backend bind theo PascalCase
    }),
  })
}

export async function sendStaffComplaintResponse(complaintId, responseText) {
  if (!complaintId) throw new Error('Missing complaintId')
  if (responseText == null) throw new Error('Missing responseText')

  const text = String(responseText)

  return request(`/api/Staff/complaints/${complaintId}/response`, {
    method: 'POST',
    body: JSON.stringify({
      response: text,
      Response: text,
      resolutionNote: text,
      ResolutionNote: text,
      note: text,
    }),
  })
}

export async function getStaffIncidents() {
  if (!USE_MOCK) {
    try {
      // /api/Staff/pending/incidents đang bị 404 trong hệ thống này,
      // nên lấy tất cả Incident rồi filter Pending từ /api/Incident/all.
      console.debug('[getStaffIncidents] loading from /api/Incident/all')
      const rawAll = await request('/api/Incident/all')
      const all = rawAll?.items || rawAll?.data || (Array.isArray(rawAll) ? rawAll : [])

      const pendingList = all.filter((x) => String(x?.status ?? x?.Status ?? '').toLowerCase() === 'pending')

      // Đếm 7 ngày gần nhất theo createdAt
      const daily = Array(7).fill(0)
      const now = new Date()
      const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
      const msPerDay = 24 * 60 * 60 * 1000

      for (const x of pendingList) {
        const createdAt = x?.createdAt ?? x?.CreatedAt ?? null
        if (!createdAt) continue
        const d = new Date(String(createdAt))
        if (Number.isNaN(d.getTime())) continue

        const created = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
        const diffDays = Math.floor((startOfToday - created) / msPerDay)
        // diffDays = 0 => hôm nay => index 6, diffDays = 6 => 6 ngày trước => index 0
        if (diffDays >= 0 && diffDays < 7) daily[6 - diffDays] += 1
      }

      const typeCounts = new Map()
      for (const x of pendingList) {
        const t = String(x?.incidentType ?? x?.IncidentType ?? x?.type ?? x?.Type ?? 'Khác').trim()
        const key = t || 'Khác'
        typeCounts.set(key, (typeCounts.get(key) || 0) + 1)
      }
      const sortedTypes = Array.from(typeCounts.entries()).sort((a, b) => b[1] - a[1])

      return {
        daily,
        levels: [
          { name: 'Tổng sự cố chờ xử lý', value: `${pendingList.length} ca` },
          ...sortedTypes.slice(0, 3).map(([name, count]) => ({
            name,
            value: `${count} ca`,
          })),
        ],
      }
    } catch (e) {
      console.error('[getStaffIncidents] failed:', e)
      return {
        daily: Array(7).fill(0),
        levels: [{ name: 'Tổng sự cố chờ xử lý', value: '0 ca' }],
      }
    }
  }

  await wait(220)
  return {
    daily: [7, 12, 9, 14, 8, 10, 6],
    levels: [
      { name: 'Tai nạn', value: '5 ca' },
      { name: 'Gián đoạn chuyến', value: '21 ca' },
      { name: 'Lỗi định vị', value: '14 ca' },
      { name: 'Lỗi app', value: '9 ca' },
    ],
  }
}

/**
 * Lấy danh sách incident để staff xử lý.
 * Backend có endpoint /api/Staff/pending/incidents, nhưng đôi khi không ổn định/khác shape.
 * Vì vậy fallback sang /api/Incident/all và tự filter status='Pending'.
 */
export async function getPendingIncidentsForStaff() {
  const fallback = []

  try {
    // Lấy danh sách từ /api/Incident/all rồi filter status=Pending
    console.debug('[getPendingIncidentsForStaff] loading from /api/Incident/all')
    const rawAll = await request('/api/Incident/all')
    const all = rawAll?.items || rawAll?.data || (Array.isArray(rawAll) ? rawAll : [])
    if (!Array.isArray(all)) return fallback

    const pendingList = all.filter((x) => String(x?.status ?? x?.Status ?? '').toLowerCase() === 'pending')

    return pendingList.map((x) => ({
      incidentId: x?.incidentId ?? x?.id ?? x?.IncidentId,
      tripId: x?.tripId ?? x?.trip_id ?? x?.TripId,
      reportedByStudentId: x?.reportedByStudentId ?? x?.ReportedByStudentId,
      reportedByStudentName: x?.reportedByStudentName ?? x?.ReportedByStudentName,
      incidentType: x?.incidentType ?? x?.IncidentType ?? x?.type ?? x?.Type,
      description: x?.description ?? x?.Description,
      photoEvidenceUrl: x?.photoEvidenceUrl ?? x?.PhotoEvidenceUrl,
      videoEvidenceUrl: x?.videoEvidenceUrl ?? x?.VideoEvidenceUrl,
      status: x?.status ?? x?.Status,
      createdAt: x?.createdAt ?? x?.CreatedAt,
      resolvedAt: x?.resolvedAt ?? x?.ResolvedAt,
      resolvedBySystemUserId: x?.resolvedBySystemUserId ?? x?.ResolvedBySystemUserId,
      resolutionNote: x?.resolutionNote ?? x?.ResolutionNote,
    }))
  } catch (e) {
    console.error('[getPendingIncidentsForStaff] failed:', e)
    return fallback
  }
}

export async function resolveIncident(incidentId, { status = 'Resolved', resolutionNote = '' } = {}) {
  if (!incidentId) throw new Error('Missing incidentId')

  // Backend: PUT /api/Incident/{incidentId}/resolve
  return request(`/api/Incident/${incidentId}/resolve`, {
    method: 'PUT',
    body: JSON.stringify({
      // gửi cả 2 kiểu casing để tránh backend bind case-sensitive
      status,
      Status: status,

      resolutionNote: resolutionNote ?? '',
      ResolutionNote: resolutionNote ?? '',
    }),
  })
}

export async function getStaffCompensations() {
  if (!USE_MOCK) {
    const raw = await request('/api/Staff/compensations/pending')
    const list = raw?.items || raw?.data || (Array.isArray(raw) ? raw : [])

    return list.map((x, idx) => ({
      id: x?.id || x?.compensationId || `I-${760 + idx}`,
      type: x?.voucherType || x?.type || 'Voucher',
      value: `${Number(x?.discountValue || x?.value || 0).toLocaleString('vi-VN')}đ`,
      action: 'Duyệt · Từ chối',
    }))
  }

  await wait(220)
  return [
    { id: 'I-772', type: 'Voucher', value: '50.000đ', action: 'Duyệt · Từ chối' },
    { id: 'I-768', type: 'Hỗ trợ chi phí', value: '120.000đ', action: 'Duyệt · Từ chối' },
    { id: 'I-765', type: 'Voucher', value: '30.000đ', action: 'Duyệt · Từ chối' },
    { id: 'I-760', type: 'Hỗ trợ chi phí', value: '80.000đ', action: 'Duyệt · Từ chối' },
  ]
}

export async function decideStaffCompensation(compensationId, decision, reason = '') {
  if (!compensationId) throw new Error('Missing compensationId')
  if (!decision) throw new Error('Missing decision')

  // Swagger: PUT /api/Staff/compensations/{id}/decision
  // Request body schema only has: { decision, reason }, additionalProperties=false
  return request(`/api/Staff/compensations/${compensationId}/decision`, {
    method: 'PUT',
    body: JSON.stringify({
      decision,
      reason: reason ?? '',
    }),
  })
}

export async function getStaffViolations() {
  if (!USE_MOCK) {
    const raw = await request('/api/Staff/violations')
    const list = raw?.items || raw?.data?.items || raw?.data || (Array.isArray(raw) ? raw : [])
    return list.map((x, idx) => ({
      account: x?.account || x?.accountName || x?.driverName || x?.studentName || `Account #${idx + 1}`,
      type: x?.type || x?.violationType || x?.reason || 'Khác',
      count: String(x?.count ?? x?.times ?? 1),
      action: x?.action || x?.decision || 'Nhắc nhở',
    }))
  }
  await wait(220)
  return [
    { account: 'Driver #102', type: 'Hủy chuyến liên tục', count: '3', action: 'Cảnh cáo' },
    { account: 'Student #398', type: 'Spam khiếu nại', count: '2', action: 'Nhắc nhở' },
    { account: 'Driver #087', type: 'Gian lận định vị', count: '1', action: 'Khoá tạm' },
    { account: 'Driver #131', type: 'Tự ý thu thêm phí', count: '2', action: 'Khoá tạm' },
  ]
}

export async function getStaffSupport() {
  if (!USE_MOCK) {
    const raw = await request('/api/Staff/system-support/incidents?page=1&size=20')
    const list = raw?.items || raw?.data || (Array.isArray(raw) ? raw : [])

    return {
      incidents: list.slice(0, 3).map((x, idx) => ({
        name: x?.title || x?.name || `Sự cố hệ thống #${idx + 1}`,
        desc: x?.createdAt ? String(x.createdAt) : 'Mức độ chưa rõ',
        status: x?.status || 'Đang xử lý',
      })),
      channels: [
        { name: 'In-app chat', desc: 'Hoạt động', enabled: true },
        { name: 'Hotline', desc: 'Hoạt động', enabled: true },
        { name: 'Email support', desc: 'Bảo trì', enabled: false },
      ],
    }
  }

  await wait(220)
  return {
    incidents: [
      { name: 'API thanh toán chậm', desc: '09:35 - High', status: 'Đang xử lý' },
      { name: 'Lỗi gửi OTP', desc: '08:20 - Medium', status: 'Theo dõi' },
      { name: 'Không tải được bản đồ', desc: '07:50 - Low', status: 'Đã khắc phục' },
    ],
    channels: [
      { name: 'In-app chat', desc: 'Hoạt động', enabled: true },
      { name: 'Hotline', desc: 'Hoạt động', enabled: true },
      { name: 'Email support', desc: 'Bảo trì', enabled: false },
    ],
  }
}

export async function getStaffPendingWithdraws() {
  if (!USE_MOCK) {
    const raw = await request('/api/Staff/pending/withdraws')
    const list = raw?.items || raw?.data?.items || raw?.data || (Array.isArray(raw) ? raw : [])
    return list.map((x, idx) => ({
      id: x?.id || x?.withdrawId || x?.requestCode || `W-${9000 + idx}`,
      driver: x?.driver || x?.driverName || x?.fullName || `Driver #${idx + 1}`,
      amount: Number(x?.amount ?? x?.value ?? x?.money ?? 0),
      status: x?.status || x?.state || 'Chờ duyệt',
    }))
  }
  await wait(220)
  return [
    { id: 'W-9001', driver: 'Driver #102', amount: 2400000, status: 'Chờ duyệt' },
    { id: 'W-8998', driver: 'Driver #087', amount: 1150000, status: 'Chờ duyệt' },
    { id: 'W-8994', driver: 'Driver #131', amount: 3800000, status: 'Đã duyệt' },
  ]
}

export function resetMockData() {
  localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(DEFAULT_MOCK_USERS))
}
