import { useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  getAdminAccounts,
  getAdminHotspots,
  getAdminNotifications,
  updateAdminNotificationsConfig,
  getAdminParticipation,
  createAdminVoucher,
  deleteAdminVoucher,
  getAdminSummary,
  getAdminTripQuality,
  getAdminVouchers,
  grantAdminVoucherToAll,
  grantAdminVoucherToStudent,
  setAdminVoucherActive,
  updateAdminVoucher,
  setAdminAccountActive,
  setAdminAccountRole,
  getStaffCompensations,
  getStaffComplaints,
  getStaffIncidents,
  decideStaffCompensation,
  updateStaffComplaintStatus,
  sendStaffComplaintResponse,
  getPendingIncidentsForStaff,
  resolveIncident,
  getStaffPendingDrivers,
  setStaffDriverApproval,
  getStaffPendingWithdraws,
  getStaffSupport,
  getStaffViolations,
  systemUserLogin,
  systemUserRegister,
} from './services/mockApi'
import './App.css'
import SalesDetailsChart from './components/SalesDetailsChart'
import SystemRevenueAreaChart from './components/SystemRevenueAreaChart'

const adminMenus = [
  { id: 'dashboard', label: 'Dashboard', path: '/dashboard' },
  { id: 'revenue', label: 'Doanh thu hệ thống', path: '/admin/revenue' },
  { id: 'trip-quality', label: 'Tỷ lệ hoàn thành / khiếu nại', path: '/admin/trip-quality' },
  { id: 'hotspots', label: 'Điểm nóng đặt xe', path: '/admin/hotspots' },
  { id: 'participation', label: 'Tỷ lệ người tham gia', path: '/admin/participation' },
  { id: 'accounts', label: 'Quản lý account', path: '/admin/accounts' },
  { id: 'voucher', label: 'Quản lý voucher', path: '/admin/voucher' },
  { id: 'notification', label: 'Cấu hình thông báo', path: '/admin/notification' },
]

const staffMenus = [
  { id: 'drivers', label: 'Kiểm duyệt Driver', path: '/staff/drivers' },
  { id: 'complaints', label: 'Xử lý khiếu nại', path: '/staff/complaints' },
  { id: 'incidents', label: 'Sự cố chuyến đi', path: '/staff/incidents' },
  { id: 'compensation', label: 'Quyết định bồi thường', path: '/staff/compensation' },
  { id: 'violations', label: 'Theo dõi vi phạm', path: '/staff/violations' },
  { id: 'support', label: 'Hỗ trợ sự cố hệ thống', path: '/staff/support' },
  { id: 'withdraw', label: 'Xử lý rút tiền ngoài hệ thống', path: '/staff/withdraw' },
]

function normalizeRole(input) {
  const raw = String(input || '').trim().toLowerCase()
  if (['admin', 'administrator', 'systemadmin', 'system_admin', '1', '0'].includes(raw)) return 'admin'
  if (['staff', 'employee', 'operator', '2'].includes(raw)) return 'staff'
  return ''
}

function resolveRoleFromAuthPayload(payload) {
  const candidates = [
    payload?.user?.systemRole,
    payload?.user?.role,
    payload?.user?.roleName,
    payload?.user?.roleCode,
    payload?.user?.systemRoleName,
    payload?.systemRole,
    payload?.role,
    payload?.roleName,
    payload?.data?.user?.systemRole,
    payload?.data?.user?.role,
    payload?.data?.systemRole,
    payload?.data?.role,
    payload?.data?.roleName,
  ]

  for (const c of candidates) {
    const parsed = normalizeRole(c)
    if (parsed) return parsed
  }

  const roleId = payload?.user?.roleId ?? payload?.roleId ?? payload?.data?.user?.roleId ?? payload?.data?.roleId
  if (String(roleId) === '0' || String(roleId) === '1') return 'admin'
  if (String(roleId) === '2') return 'staff'

  return ''
}

function resolveDisplayNameFromAuthPayload(payload) {
  const candidates = [
    payload?.user?.fullName,
    payload?.user?.fullname,
    payload?.user?.name,
    payload?.user?.displayName,
    payload?.user?.username,
    payload?.user?.userName,
    payload?.fullName,
    payload?.fullname,
    payload?.name,
    payload?.displayName,
    payload?.username,
    payload?.userName,
    payload?.data?.fullName,
    payload?.data?.fullname,
    payload?.data?.name,
    payload?.data?.displayName,
    payload?.data?.username,
    payload?.data?.userName,
    payload?.data?.user?.fullName,
    payload?.data?.user?.name,
    payload?.data?.user?.displayName,
    payload?.data?.user?.username,
    payload?.email,
    payload?.user?.email,
    payload?.data?.email,
    payload?.data?.user?.email,
  ]

  const picked = candidates.find((v) => String(v || '').trim())
  if (!picked) return ''

  const s = String(picked).trim()
  if (s.includes('@')) return s.split('@')[0]
  return s
}

function getInitialFromName(name) {
  const s = String(name || '').trim()
  if (!s) return 'U'
  return s[0].toUpperCase()
}

function getFriendlyAuthError(error) {
  const raw = String(error?.message || '').toLowerCase()

  if (raw.includes('app offline') || raw.includes('request failed: 503') || raw.includes('service unavailable')) {
    return 'Hệ thống đang tạm gián đoạn, vui lòng thử lại sau ít phút.'
  }

  if (
    raw.includes('không xác định được quyền') ||
    raw.includes('không được phép') ||
    raw.includes('not allowed') ||
    raw.includes('forbidden') ||
    raw.includes('unauthorized') ||
    raw.includes('request failed: 500') ||
    raw.includes('internal server error')
  ) {
    return 'Tài khoản không được phép đăng nhập hệ thống.'
  }

  if (raw.includes('sai email') || raw.includes('invalid') || raw.includes('request failed: 401')) {
    return 'Email hoặc mật khẩu không đúng.'
  }

  if (raw.includes('đăng ký') || raw.includes('register') || raw.includes('email đã tồn tại')) {
    return 'Tạo tài khoản thất bại. Vui lòng kiểm tra lại thông tin.'
  }

  return 'Đăng nhập thất bại. Vui lòng thử lại.'
}

function currentLangIsVi() {
  return localStorage.getItem('smc.ui.language') !== 'en'
}

function tx(vi, en) {
  return currentLangIsVi() ? vi : en
}

function getMenuLabel(id, fallback) {
  const labels = {
    dashboard: tx('Dashboard', 'Dashboard'),
    revenue: tx('Doanh thu hệ thống', 'System Revenue'),
    'trip-quality': tx('Tỷ lệ hoàn thành / khiếu nại', 'Completion / Complaint Rate'),
    hotspots: tx('Điểm nóng đặt xe', 'Booking Hotspots'),
    participation: tx('Tỷ lệ người tham gia', 'Participation Rate'),
    accounts: tx('Quản lý account', 'Account Management'),
    voucher: tx('Quản lý voucher', 'Voucher Management'),
    notification: tx('Cấu hình thông báo', 'Notification Config'),
    drivers: tx('Kiểm duyệt Driver', 'Driver Review'),
    complaints: tx('Xử lý khiếu nại', 'Complaints'),
    incidents: tx('Sự cố chuyến đi', 'Trip Incidents'),
    compensation: tx('Quyết định bồi thường', 'Compensation'),
    violations: tx('Theo dõi vi phạm', 'Violations'),
    support: tx('Hỗ trợ sự cố hệ thống', 'System Support'),
    withdraw: tx('Xử lý rút tiền ngoài hệ thống', 'Manual Withdraw'),
  }
  return labels[id] || fallback
}

function getMenuIconType(id) {
  const map = {
    dashboard: 'dashboard',
    revenue: 'revenue',
    'trip-quality': 'chart',
    hotspots: 'location',
    participation: 'users',
    accounts: 'users',
    voucher: 'ticket',
    notification: 'bell',
    drivers: 'users',
    complaints: 'warning',
    incidents: 'incident',
    compensation: 'coins',
    violations: 'warning',
    support: 'support',
    withdraw: 'wallet',
  }
  return map[id] || 'dot'
}

function App() {
  const location = useLocation()
  const navigate = useNavigate()
  const [role, setRole] = useState(() => {
    const saved = localStorage.getItem('smc.session.user')
    if (saved) {
      try {
        const u = JSON.parse(saved)
        return normalizeRole(u?.systemRole) || normalizeRole(u?.role) || ''
      } catch {
        return ''
      }
    }
    return normalizeRole(localStorage.getItem('role')) || ''
  })

  useEffect(() => {
    if (role) localStorage.setItem('role', role)
    else localStorage.removeItem('role')
  }, [role])

  const activeMenus = useMemo(() => {
    if (role === 'admin') return adminMenus
    if (role === 'staff') return staffMenus
    return []
  }, [role])

  const currentUserName = useMemo(() => {
    try {
      const raw = localStorage.getItem('smc.session.user')
      if (!raw) return 'User'
      const user = JSON.parse(raw)

      const picked =
        user?.displayName ||
        user?.fullName ||
        user?.fullname ||
        user?.name ||
        user?.userName ||
        user?.username ||
        user?.data?.displayName ||
        user?.data?.fullName ||
        user?.data?.fullname ||
        user?.data?.name ||
        user?.data?.userName ||
        user?.data?.username ||
        user?.data?.user?.displayName ||
        user?.data?.user?.fullName ||
        user?.data?.user?.name ||
        user?.data?.user?.userName ||
        user?.data?.user?.username ||
        user?.email ||
        user?.data?.email ||
        user?.data?.user?.email

      if (!picked) return 'User'
      const s = String(picked).trim()
      return s.includes('@') ? s.split('@')[0] : s
    } catch {
      return 'User'
    }
  }, [role])

  const currentUserInitial = useMemo(() => getInitialFromName(currentUserName), [currentUserName])
  const [searchKeyword, setSearchKeyword] = useState('')
  const [showNotificationPanel, setShowNotificationPanel] = useState(false)
  const [showLanguageMenu, setShowLanguageMenu] = useState(false)
  const [showProfileMenu, setShowProfileMenu] = useState(false)
  const [language, setLanguage] = useState(() => {
    const saved = localStorage.getItem('smc.ui.language')
    if (saved === 'vi') return { code: 'vi', label: 'Tiếng Việt', flag: '🇻🇳' }
    return { code: 'en', label: 'English', flag: '🇬🇧' }
  })
  const [readNotificationIds, setReadNotificationIds] = useState([])
  const [showProfileCard, setShowProfileCard] = useState(false)
  const topbarRightRef = useRef(null)

  const notifications = [
    { id: 1, title: '6 yêu cầu mới cần duyệt', time: 'Vừa xong' },
    { id: 2, title: 'Báo cáo doanh thu tháng đã sẵn sàng', time: '5 phút trước' },
    { id: 3, title: 'Có 2 ticket cần xử lý gấp', time: '12 phút trước' },
  ]

  const languages = [
    { code: 'vi', label: 'Tiếng Việt', flag: '🇻🇳' },
    { code: 'en', label: 'English', flag: '🇬🇧' },
  ]
  const unreadCount = notifications.filter((item) => !readNotificationIds.includes(item.id)).length
  const t = useMemo(() => {
    if (language.code === 'vi') {
      return {
        search: 'Tìm kiếm',
        notifications: 'Thông báo',
        profile: 'Hồ sơ của tôi',
        notificationSettings: 'Cài đặt thông báo',
        logout: 'Đăng xuất',
        admin: 'Quản trị viên',
        staff: 'Nhân viên',
      }
    }
    return {
      search: 'Search',
      notifications: 'Notifications',
      profile: 'My profile',
      notificationSettings: 'Notification settings',
      logout: 'Logout',
      admin: 'Admin',
      staff: 'Staff',
    }
  }, [language.code])

  useEffect(() => {
    localStorage.setItem('smc.ui.language', language.code)
    document.documentElement.lang = language.code
  }, [language])

  useEffect(() => {
    const onPointerDown = (event) => {
      if (!topbarRightRef.current?.contains(event.target)) {
        setShowNotificationPanel(false)
        setShowLanguageMenu(false)
        setShowProfileMenu(false)
        setShowProfileCard(false)
      }
    }

    const onKeyDown = (event) => {
      if (event.key !== 'Escape') return
      setShowNotificationPanel(false)
      setShowLanguageMenu(false)
      setShowProfileMenu(false)
      setShowProfileCard(false)
    }

    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [])

  const isLoginPage = location.pathname === '/login'

  if (isLoginPage) {
    return (
      <Routes>
        <Route path="/login" element={<LoginPage onSelectRole={setRole} />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    )
  }

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="logo">
          <span className="logo-blue">Dash</span>
          <span>Stack</span>
        </div>

        <p className="section-label">{role === 'admin' ? tx('QUẢN TRỊ', 'ADMIN') : tx('NHÂN VIÊN', 'STAFF')}</p>
        <nav className="nav-block">
          {activeMenus.map((item) => (
            <NavLink key={item.id} to={item.path} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
              <TopbarIcon type={getMenuIconType(item.id)} />
              <span>{getMenuLabel(item.id, item.label)}</span>
            </NavLink>
          ))}
        </nav>
      </aside>

      <section className="content">
        <header className="topbar">
          <div className="top-left">
            <button
              type="button"
              className="hamburger-btn"
              aria-label="Open navigation"
              onClick={() => window.alert('Sidebar đang mở sẵn ở bên trái.')}
            >
              <span className="hamburger">☰</span>
            </button>
            <label className="search search-rich" aria-label="Search dashboard">
              <TopbarIcon type="search" />
              <input
                type="text"
                placeholder={t.search}
                value={searchKeyword}
                onChange={(e) => setSearchKeyword(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter') return
                  const keyword = String(searchKeyword || '').trim().toLowerCase()
                  if (!keyword) return
                  const match = activeMenus.find((item) => item.label.toLowerCase().includes(keyword))
                  if (match?.path) navigate(match.path)
                  else window.alert(`Không tìm thấy mục phù hợp với: ${searchKeyword}`)
                }}
              />
            </label>
          </div>
          <div className="top-right" ref={topbarRightRef}>
            <button
              type="button"
              className="icon-btn clean"
              aria-label="Notifications"
              onClick={() => {
                setShowNotificationPanel((s) => !s)
                setShowLanguageMenu(false)
                setShowProfileMenu(false)
              }}
            >
              <TopbarIcon type="bell" />
              {unreadCount > 0 ? <i className="icon-badge">{unreadCount}</i> : null}
            </button>
            {showNotificationPanel ? (
              <div className="topbar-popover notify-popover">
                <h4>Thông báo</h4>
                {notifications.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="notify-item"
                    onClick={() => {
                      setReadNotificationIds((prev) => (prev.includes(item.id) ? prev : [...prev, item.id]))
                      setShowNotificationPanel(false)
                      navigate('/admin/notification')
                    }}
                  >
                    <strong>{item.title}</strong>
                    <small>{item.time}</small>
                  </button>
                ))}
              </div>
            ) : null}

            <button
              type="button"
              className="lang-pill"
              aria-label="Change language"
              onClick={() => {
                setShowLanguageMenu((s) => !s)
                setShowNotificationPanel(false)
                setShowProfileMenu(false)
                setShowProfileCard(false)
              }}
            >
              <span className="lang-flag" aria-hidden="true">{language.flag}</span>
              <span>{language.label}</span>
              <TopbarIcon type="chevron" />
            </button>
            {showLanguageMenu ? (
              <div className="topbar-popover lang-popover">
                {languages.map((item) => (
                  <button
                    key={item.code}
                    type="button"
                    className={`lang-option ${language.code === item.code ? 'active' : ''}`}
                    onClick={() => {
                      setLanguage(item)
                      setShowLanguageMenu(false)
                    }}
                  >
                    <span>{item.flag}</span>
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>
            ) : null}

            <div className="user-pill user-pill-rich">
              <div className="user-avatar">{currentUserInitial}</div>
              <div>
                <strong>{currentUserName}</strong>
                <small>{role === 'admin' ? t.admin : t.staff}</small>
              </div>
              <button
                type="button"
                className="icon-btn tiny"
                aria-label="Open profile menu"
                onClick={() => {
                  setShowProfileMenu((s) => !s)
                  setShowNotificationPanel(false)
                  setShowLanguageMenu(false)
                  setShowProfileCard(false)
                }}
              >
                <TopbarIcon type="chevron" />
              </button>
            </div>
            {showProfileMenu ? (
              <div className="topbar-popover profile-popover">
                <button
                  type="button"
                  onClick={() => {
                    setShowProfileCard(true)
                    setShowProfileMenu(false)
                  }}
                >
                  {t.profile}
                </button>
                  <button type="button" onClick={() => navigate('/admin/notification')}>{t.notificationSettings}</button>
                <button
                  type="button"
                  onClick={() => {
                    localStorage.removeItem('smc.session.token')
                    localStorage.removeItem('smc.session.user')
                    setRole('')
                  }}
                >
                  {t.logout}
                </button>
              </div>
            ) : null}
            {showProfileCard ? (
              <div className="topbar-popover profile-card-popover">
                <h4>{t.profile}</h4>
                <p><strong>Name:</strong> {currentUserName}</p>
                <p><strong>Role:</strong> {role === 'admin' ? t.admin : t.staff}</p>
                <p><strong>Language:</strong> {language.label}</p>
                <div className="profile-card-actions">
                  <button type="button" onClick={() => setShowProfileCard(false)}>{tx('Đóng', 'Close')}</button>
                  <button type="button" onClick={() => navigate(role === 'admin' ? '/dashboard' : '/staff/drivers')}>Go Dashboard</button>
                </div>
              </div>
            ) : null}
            <button
              type="button"
              className="icon-btn clean danger"
              aria-label="Logout"
              onClick={() => {
                localStorage.removeItem('smc.session.token')
                localStorage.removeItem('smc.session.user')
                setRole('')
              }}
            >
              <TopbarIcon type="logout" />
            </button>
          </div>
        </header>

        <main className={`main ${role === 'staff' ? 'staff-theme' : 'admin-theme'}`}>
          <Routes>
            <Route path="/" element={<Navigate to={role === 'admin' ? '/dashboard' : '/staff/drivers'} replace />} />
            <Route
              path="/dashboard"
              element={
                <Protected role={role} allow="admin">
                  <Dashboard />
                </Protected>
              }
            />

            <Route
              path="/admin/revenue"
              element={
                <Protected role={role} allow="admin">
                  <AdminRevenuePage />
                </Protected>
              }
            />
            <Route
              path="/admin/trip-quality"
              element={
                <Protected role={role} allow="admin">
                  <AdminTripQualityPage />
                </Protected>
              }
            />
            <Route
              path="/admin/hotspots"
              element={
                <Protected role={role} allow="admin">
                  <AdminHotspotsPage />
                </Protected>
              }
            />
            <Route
              path="/admin/participation"
              element={
                <Protected role={role} allow="admin">
                  <AdminParticipationPage />
                </Protected>
              }
            />
            <Route
              path="/admin/accounts"
              element={
                <Protected role={role} allow="admin">
                  <AdminAccountsPage />
                </Protected>
              }
            />
            <Route
              path="/admin/voucher"
              element={
                <Protected role={role} allow="admin">
                  <AdminVoucherPage />
                </Protected>
              }
            />
            <Route
              path="/admin/notification"
              element={
                <Protected role={role} allow="admin">
                  <AdminNotificationPage />
                </Protected>
              }
            />

            <Route
              path="/staff/drivers"
              element={
                <Protected role={role} allow="staff">
                  <StaffDriversPage />
                </Protected>
              }
            />
            <Route
              path="/staff/complaints"
              element={
                <Protected role={role} allow="staff">
                  <StaffComplaintsPage />
                </Protected>
              }
            />
            <Route
              path="/staff/incidents"
              element={
                <Protected role={role} allow="staff">
                  <StaffIncidentsPage />
                </Protected>
              }
            />
            <Route
              path="/staff/compensation"
              element={
                <Protected role={role} allow="staff">
                  <StaffCompensationPage />
                </Protected>
              }
            />
            <Route
              path="/staff/violations"
              element={
                <Protected role={role} allow="staff">
                  <StaffViolationsPage />
                </Protected>
              }
            />
            <Route
              path="/staff/support"
              element={
                <Protected role={role} allow="staff">
                  <StaffSupportPage />
                </Protected>
              }
            />
            <Route
              path="/staff/withdraw"
              element={
                <Protected role={role} allow="staff">
                  <StaffWithdrawPage />
                </Protected>
              }
            />

            <Route path="*" element={<Navigate to={role ? (role === 'admin' ? '/dashboard' : '/staff/drivers') : '/login'} replace />} />
          </Routes>
        </main>
      </section>
    </div>
  )
}

function Protected({ role, allow, children }) {
  if (!role) return <Navigate to="/login" replace />
  if (role !== allow) return <Navigate to={role === 'admin' ? '/dashboard' : '/staff/drivers'} replace />
  return children
}

function LoginPage({ onSelectRole }) {
  const navigate = useNavigate()
  const [mode, setMode] = useState('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [username, setUsername] = useState('')
  const [systemRole, setSystemRole] = useState('staff')
  const [acceptTerms, setAcceptTerms] = useState(false)
  const [rememberPassword, setRememberPassword] = useState(true)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const submit = async () => {
    try {
      setError('')
      setLoading(true)

      if (mode === 'login') {
        const data = await systemUserLogin({ email, password })
        const resolvedRole = resolveRoleFromAuthPayload(data)

        if (!resolvedRole) {
          throw new Error('Tài khoản không được phép đăng nhập hệ thống.')
        }

        const token = data?.token || data?.accessToken || data?.data?.token || data?.data?.accessToken || ''
        const userPayload = data?.user || data?.data || data?.data?.user || data || {}
        const resolvedName = resolveDisplayNameFromAuthPayload(data)

        localStorage.setItem('smc.session.token', token)
        localStorage.setItem(
          'smc.session.user',
          JSON.stringify({
            ...userPayload,
            displayName: resolvedName,
            userName:
              userPayload?.userName ||
              userPayload?.username ||
              data?.userName ||
              data?.username ||
              data?.data?.userName ||
              data?.data?.username ||
              data?.data?.user?.userName ||
              data?.data?.user?.username ||
              '',
          }),
        )
        onSelectRole(resolvedRole)
        navigate(resolvedRole === 'admin' ? '/dashboard' : '/staff/drivers', { replace: true })
        return
      }

      if (!acceptTerms) throw new Error('Bạn cần đồng ý điều khoản để tạo tài khoản')
      await systemUserRegister({ fullName: username, email, password, systemRole })
      setMode('login')
    } catch (e) {
      setError(getFriendlyAuthError(e))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="login-page">
      <div className="login-card panel">
        <div className="login-head">
          <h1>{mode === 'login' ? 'Login to Account' : 'Create Account'}</h1>
          <p>{mode === 'login' ? 'Please enter your email and password to continue' : 'Create account to continue'}</p>
        </div>

        <div className="login-form clean">
          <label>
            Email address:
            <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" placeholder="Enter your email" />
          </label>

          {mode === 'create' && (
            <>
              <label>
                Username
                <input value={username} onChange={(e) => setUsername(e.target.value)} type="text" placeholder="Username" />
              </label>
              <label>
                Role
                <select value={systemRole} onChange={(e) => setSystemRole(e.target.value)}>
                  <option value="staff">Staff</option>
                  <option value="admin">Admin</option>
                </select>
              </label>
            </>
          )}

          <label>
            Password
            <div className="password-row">
              <input value={password} onChange={(e) => setPassword(e.target.value)} type="password" placeholder="••••••" />
              <button type="button" className="link-btn in-row">Forgot Password?</button>
            </div>
          </label>

          {mode === 'login' ? (
            <label className="checkbox">
              <input type="checkbox" checked={rememberPassword} onChange={(e) => setRememberPassword(e.target.checked)} />
              <span>Remember Password</span>
            </label>
          ) : (
            <label className="checkbox">
              <input type="checkbox" checked={acceptTerms} onChange={(e) => setAcceptTerms(e.target.checked)} />
              <span>I accept terms and conditions</span>
            </label>
          )}

          {error && <p className="error-text">{error}</p>}

          <button type="button" className="primary-btn full" onClick={submit} disabled={loading}>
            {loading ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Sign Up'}
          </button>

          <p className="switch-text small">
            {mode === 'login' ? "Don't have an account?" : 'Already have an account?'}
            <button type="button" className="link-btn" onClick={() => setMode(mode === 'login' ? 'create' : 'login')}>
              {mode === 'login' ? 'Create Account' : 'Login'}
            </button>
          </p>
        </div>
      </div>
    </div>
  )
}

function Dashboard() {
  const now = new Date()
  const currentMonth = String(now.getMonth() + 1).padStart(2, '0')
  const currentYear = now.getFullYear()
  const yearOptions = [currentYear - 1, currentYear, currentYear + 1]
  const monthOptions = [
    { id: '01', label: 'January' },
    { id: '02', label: 'February' },
    { id: '03', label: 'March' },
    { id: '04', label: 'April' },
    { id: '05', label: 'May' },
    { id: '06', label: 'June' },
    { id: '07', label: 'July' },
    { id: '08', label: 'August' },
    { id: '09', label: 'September' },
    { id: '10', label: 'October' },
    { id: '11', label: 'November' },
    { id: '12', label: 'December' },
  ]

  const [selectedMonth, setSelectedMonth] = useState(currentMonth)
  const [selectedYear, setSelectedYear] = useState(String(currentYear))
  const [summary, setSummary] = useState(null)
  const [prevSummary, setPrevSummary] = useState(null)
  const [weeklyCompletion, setWeeklyCompletion] = useState([])
  const [dailySeries, setDailySeries] = useState([])
  const [loadingDashboard, setLoadingDashboard] = useState(true)
  const [hasDashboardData, setHasDashboardData] = useState(false)

  const buildRange = (year, month) => {
    const from = `${year}-${month}-01`
    const end = new Date(Number(year), Number(month), 0)
    const to = `${year}-${month}-${String(end.getDate()).padStart(2, '0')}`
    return { from, to }
  }

  useEffect(() => {
    let active = true
    setLoadingDashboard(true)

    const current = buildRange(selectedYear, selectedMonth)
    const prevDate = new Date(Number(selectedYear), Number(selectedMonth) - 2, 1)
    const prevMonth = String(prevDate.getMonth() + 1).padStart(2, '0')
    const prevYear = String(prevDate.getFullYear())
    const previous = buildRange(prevYear, prevMonth)
    const monthEnd = new Date(Number(selectedYear), Number(selectedMonth), 0).getDate()

    const weeklyRanges = []
    for (let startDay = 1; startDay <= monthEnd; startDay += 7) {
      const endDay = Math.min(startDay + 6, monthEnd)
      weeklyRanges.push({
        from: `${selectedYear}-${selectedMonth}-${String(startDay).padStart(2, '0')}`,
        to: `${selectedYear}-${selectedMonth}-${String(endDay).padStart(2, '0')}`,
      })
    }

    const weeklyRequests = weeklyRanges.map((range) => getAdminSummary(range))

    const dailyRequests = []
    for (let day = 1; day <= monthEnd; day += 1) {
      const date = `${selectedYear}-${selectedMonth}-${String(day).padStart(2, '0')}`
      // API swagger khai báo query là date-time => truyền full ISO để backend aggregate đúng theo ngày
      const fromDateTime = `${date}T00:00:00.000Z`
      const toDateTime = `${date}T23:59:59.999Z`
      dailyRequests.push(getAdminSummary({ from: fromDateTime, to: toDateTime }))
    }

    Promise.all([getAdminSummary(current), getAdminSummary(previous), Promise.all(weeklyRequests), Promise.all(dailyRequests)])
      .then(([currentData, previousData, weeklyData, dailyData]) => {
        if (!active) return
        setSummary(currentData)
        setPrevSummary(previousData)
        setWeeklyCompletion(weeklyData)
        setDailySeries(Array.isArray(dailyData) ? dailyData : [])
        setHasDashboardData(true)
      })
      .catch(() => {
        if (!active) return
        setSummary(null)
        setPrevSummary(null)
        setWeeklyCompletion([])
        setDailySeries([])
        setHasDashboardData(false)
      })
      .finally(() => {
        if (!active) return
        setLoadingDashboard(false)
      })

    return () => {
      active = false
    }
  }, [selectedMonth, selectedYear])

  const getDiffPercent = (curr, prev) => {
    if (curr == null || prev == null) return null
    const c = Number(curr)
    const p = Number(prev)
    if (!Number.isFinite(c) || !Number.isFinite(p) || p === 0) return null
    return ((c - p) / p) * 100
  }

  const handleMonthChange = (month) => {
    setSelectedMonth(month)
  }

  const handleYearChange = (year) => {
    setSelectedYear(year)
  }

  const stats = [
    {
      title: 'Total User',
      value: summary?.totalUsers != null ? Number(summary.totalUsers).toLocaleString('vi-VN') : '40,689',
      trend: '8.5% Up from yesterday',
      up: true,
      tone: 'violet',
      icon: 'users',
    },
    {
      title: 'Total Trip',
      value: summary?.totalTrips != null ? Number(summary.totalTrips).toLocaleString('vi-VN') : '10293',
      trend: '1.3% Up from past week',
      up: true,
      tone: 'amber',
      icon: 'trip',
    },
    {
      title: 'Total Sales',
      value: summary?.revenue != null ? Number(summary.revenue).toLocaleString('vi-VN') : '36,630,000',
      trend: '4.3% Down from yesterday',
      up: false,
      tone: 'green',
      icon: 'sales',
    },
    {
      title: 'Complete Rate',
      value: summary?.completionRate != null ? `${Number(summary.completionRate)}%` : '90%',
      trend: '1.8% Up from yesterday',
      up: true,
      tone: 'orange',
      icon: 'rate',
    },
  ]

  const dailyChartData = useMemo(() => {
    const fromDailyApi = dailySeries
      .map((item, idx) => {
        const day = idx + 1
        const revenue = Number(item?.revenue ?? 0)
        return {
          day,
          label: `${String(day).padStart(2, '0')}/${selectedMonth}/${selectedYear}`,
          revenue,
        }
      })
      .filter((x) => Number.isFinite(x.revenue))

    const hasVariance = fromDailyApi.some((item, _, arr) => Math.abs(item.revenue - (arr[0]?.revenue ?? 0)) > 0.0001)
    if (fromDailyApi.length > 0 && hasVariance) return fromDailyApi

    // Fallback: chỉ dùng weekly khi daily chưa đủ dữ liệu dao động từ API
    const monthEnd = new Date(Number(selectedYear), Number(selectedMonth), 0).getDate()
    if (!Array.isArray(weeklyCompletion) || weeklyCompletion.length === 0) return fromDailyApi

    const perDay = []
    for (let day = 1; day <= monthEnd; day += 1) {
      const weekIndex = Math.min(Math.floor((day - 1) / 7), weeklyCompletion.length - 1)
      const w = weeklyCompletion[weekIndex] || {}
      const weeklyRevenue = Number(w?.revenue ?? 0)
      const estimated = weeklyRevenue / 7
      perDay.push({
        day,
        label: `${String(day).padStart(2, '0')}/${selectedMonth}/${selectedYear}`,
        revenue: Number.isFinite(estimated) ? estimated : 0,
      })
    }

    return perDay
  }, [dailySeries, weeklyCompletion, selectedMonth, selectedYear])

  const weeklyBars = (weeklyCompletion.length ? weeklyCompletion : [{ totalTrips: summary?.totalTrips ?? 423 }]).map((item, index) => {
    const trips = Number(item?.totalTrips ?? 0)
    return { label: `Tháng ${index + 1}`, trips }
  })
  const maxTrips = Math.max(...weeklyBars.map((x) => x.trips), 1)
  const peakWeekIndex = weeklyBars.reduce((bestIdx, item, idx, arr) => (item.trips > arr[bestIdx].trips ? idx : bestIdx), 0)

  const bestDay = useMemo(() => {
    if (!dailyChartData.length) return null
    return dailyChartData.reduce((best, curr) => (curr.revenue > best.revenue ? curr : best), dailyChartData[0])
  }, [dailyChartData])

  const worstDay = useMemo(() => {
    if (!dailyChartData.length) return null
    return dailyChartData.reduce((worst, curr) => (curr.revenue < worst.revenue ? curr : worst), dailyChartData[0])
  }, [dailyChartData])

  return (
    <>
      <h1 className="title">Dashboard</h1>

      <section className="stats-grid dashboard-stats-grid">
        {stats.map((item) => (
          <article key={item.title} className="stat-card panel dashboard-stat-card">
            <div className="dashboard-stat-top">
              <div>
                <p>{item.title}</p>
                <strong>{item.value}</strong>
              </div>
              <span className={`dashboard-stat-icon ${item.tone}`}><StatIcon type={item.icon} /></span>
            </div>
            <span className={item.up ? 'up' : 'down'}>{item.trend}</span>
          </article>
        ))}
      </section>

      {!hasDashboardData && loadingDashboard ? (
        <section className="panel dashboard-sales-panel" style={{ minHeight: 360, display: 'grid', placeItems: 'center', color: '#94a3b8' }}>
          Loading dashboard data...
        </section>
      ) : (
        <SalesDetailsChart
          data={dailyChartData}
          selectedMonth={selectedMonth}
          selectedYear={selectedYear}
          onMonthChange={handleMonthChange}
          disableFallback
        />
      )}

      <section className="dashboard-lower-grid" style={{ marginTop: 14 }} >
        <article className="panel dashboard-table-card">
          <h3>Doanh thu ngày cao nhất</h3>
          <SimpleTable
            row={{
              month: bestDay?.label || `01/${selectedMonth}/${selectedYear}`,
              trip: bestDay?.revenue != null ? Number(bestDay.revenue).toLocaleString('vi-VN') : 0,
              amount: bestDay?.revenue != null ? Number(bestDay.revenue).toLocaleString('vi-VN') : '0',
              status: 'Rất Tốt',
            }}
          />
        </article>

        <article className="panel dashboard-table-card">
          <h3>Doanh thu ngày thấp nhất</h3>
          <SimpleTable
            row={{
              month: worstDay?.label || `01/${selectedMonth}/${selectedYear}`,
              trip: worstDay?.revenue != null ? Number(worstDay.revenue).toLocaleString('vi-VN') : 0,
              amount: worstDay?.revenue != null ? Number(worstDay.revenue).toLocaleString('vi-VN') : '0',
              status: 'Kém',
            }}
            low
          />
        </article>
      </section>
    </>
  )
}

function SimpleTable({ row, low = false }) {
  return (
    <div className="simple-table">
      <div className="simple-head">
        <span>Tháng</span>
        <span>Chuyến</span>
        <span>Amount</span>
        <span>Status</span>
      </div>
      <div className="simple-row">
        <span className="month-cell"><i className="month-dot" />{row.month}</span>
        <span>{row.trip}</span>
        <span>{row.amount}</span>
        <span className={`status ${low ? 'low' : 'good'}`}>{row.status}</span>
      </div>
    </div>
  )
}

function StatIcon({ type }) {
  if (type === 'users') {
    return (
      <svg viewBox="0 0 24 24" className="svg-icon" aria-hidden="true">
        <circle cx="9" cy="8" r="3" fill="currentColor" />
        <path d="M3 18c0-2.8 2.7-4.5 6-4.5s6 1.7 6 4.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="17" cy="9" r="2" fill="currentColor" opacity="0.6" />
      </svg>
    )
  }

  if (type === 'trips') {
    return (
      <svg viewBox="0 0 24 24" className="svg-icon" aria-hidden="true">
        <rect x="4" y="7" width="16" height="9" rx="2" fill="none" stroke="currentColor" strokeWidth="1.8" />
        <circle cx="8" cy="17" r="1.6" fill="currentColor" />
        <circle cx="16" cy="17" r="1.6" fill="currentColor" />
      </svg>
    )
  }

  if (type === 'revenue') {
    return (
      <svg viewBox="0 0 24 24" className="svg-icon" aria-hidden="true">
        <path d="M12 3v18M16 7.5c0-1.8-1.8-3-4-3s-4 1.2-4 3 1.8 3 4 3 4 1.2 4 3-1.8 3-4 3-4-1.2-4-3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    )
  }

  return (
    <svg viewBox="0 0 24 24" className="svg-icon" aria-hidden="true">
      <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="M12 8v4l3 2" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}

function TopbarIcon({ type }) {
  if (type === 'search') {
    return (
      <svg viewBox="0 0 24 24" className="topbar-svg-icon" aria-hidden="true">
        <circle cx="11" cy="11" r="6.4" fill="none" stroke="currentColor" strokeWidth="1.8" />
        <path d="M16.2 16.2L20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    )
  }

  if (type === 'bell') {
    return (
      <svg viewBox="0 0 24 24" className="topbar-svg-icon" aria-hidden="true">
        <path d="M12 4a4 4 0 0 0-4 4v2.5c0 1.3-.4 2.5-1.3 3.4L5.4 15h13.2l-1.3-1.1a4.8 4.8 0 0 1-1.3-3.4V8a4 4 0 0 0-4-4Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M10 18a2 2 0 0 0 4 0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    )
  }

  if (type === 'chevron') {
    return (
      <svg viewBox="0 0 24 24" className="topbar-svg-icon" aria-hidden="true">
        <path d="M8 10l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    )
  }

  if (type === 'logout') {
    return (
      <svg viewBox="0 0 24 24" className="topbar-svg-icon" aria-hidden="true">
        <path d="M10 5H7a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M14 8l4 4-4 4M9 12h9" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    )
  }

  if (type === 'dashboard') {
    return <svg viewBox="0 0 24 24" className="menu-svg-icon" aria-hidden="true"><path d="M4 12h6V4H4zM14 4h6v6h-6zM14 14h6v6h-6zM4 16h6v4H4z" fill="currentColor" /></svg>
  }
  if (type === 'revenue') {
    return <svg viewBox="0 0 24 24" className="menu-svg-icon" aria-hidden="true"><path d="M12 3v18M16 7.5c0-1.8-1.8-3-4-3s-4 1.2-4 3 1.8 3 4 3 4 1.2 4 3-1.8 3-4 3-4-1.2-4-3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
  }
  if (type === 'chart') {
    return <svg viewBox="0 0 24 24" className="menu-svg-icon" aria-hidden="true"><path d="M4 18h16M6 14l3-3 3 2 5-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
  }
  if (type === 'location') {
    return <svg viewBox="0 0 24 24" className="menu-svg-icon" aria-hidden="true"><path d="M12 21s6-5.3 6-10a6 6 0 1 0-12 0c0 4.7 6 10 6 10Z" fill="none" stroke="currentColor" strokeWidth="1.8" /><circle cx="12" cy="11" r="2" fill="currentColor" /></svg>
  }
  if (type === 'users') {
    return <svg viewBox="0 0 24 24" className="menu-svg-icon" aria-hidden="true"><path d="M16 19c0-2.2-1.8-4-4-4s-4 1.8-4 4M12 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7 7c0-1.7-1.1-3.1-2.6-3.7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
  }
  if (type === 'ticket') {
    return <svg viewBox="0 0 24 24" className="menu-svg-icon" aria-hidden="true"><path d="M5 6h14v4a2 2 0 0 0 0 4v4H5v-4a2 2 0 0 0 0-4z" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="M9 9h6M9 15h6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
  }
  if (type === 'warning') {
    return <svg viewBox="0 0 24 24" className="menu-svg-icon" aria-hidden="true"><path d="M12 4 3 20h18L12 4Z" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="M12 9v4M12 17h.01" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
  }
  if (type === 'incident') {
    return <svg viewBox="0 0 24 24" className="menu-svg-icon" aria-hidden="true"><path d="M12 3 4 7v6c0 5 3.5 8.8 8 10 4.5-1.2 8-5 8-10V7l-8-4Z" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>
  }
  if (type === 'coins') {
    return <svg viewBox="0 0 24 24" className="menu-svg-icon" aria-hidden="true"><ellipse cx="12" cy="7" rx="7" ry="3" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="M5 7v7c0 1.7 3.1 3 7 3s7-1.3 7-3V7" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>
  }
  if (type === 'support') {
    return <svg viewBox="0 0 24 24" className="menu-svg-icon" aria-hidden="true"><path d="M4 12a8 8 0 0 1 16 0v4h-2a2 2 0 0 1-2 2h-1" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /><path d="M6 13h2v5H6a2 2 0 0 1-2-2v-1a2 2 0 0 1 2-2Zm12 0h2a2 2 0 0 1 2 2v1a2 2 0 0 1-2 2h-2v-5Z" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>
  }
  if (type === 'wallet') {
    return <svg viewBox="0 0 24 24" className="menu-svg-icon" aria-hidden="true"><path d="M4 8h16v8H4z" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="M16 12h4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
  }

  return (
    <svg viewBox="0 0 24 24" className="menu-svg-icon" aria-hidden="true">
      <circle cx="12" cy="12" r="3" fill="currentColor" />
    </svg>
  )
}

function AdminRevenuePage() {
  const now = new Date()
  const currentMonth = String(now.getMonth() + 1).padStart(2, '0')
  const currentYear = now.getFullYear()
  const yearOptions = [currentYear - 1, currentYear, currentYear + 1]
  const monthOptions = [
    { id: '01', label: 'January' },
    { id: '02', label: 'February' },
    { id: '03', label: 'March' },
    { id: '04', label: 'April' },
    { id: '05', label: 'May' },
    { id: '06', label: 'June' },
    { id: '07', label: 'July' },
    { id: '08', label: 'August' },
    { id: '09', label: 'September' },
    { id: '10', label: 'October' },
    { id: '11', label: 'November' },
    { id: '12', label: 'December' },
  ]

  const [selectedMonth, setSelectedMonth] = useState(currentMonth)
  const [selectedYear, setSelectedYear] = useState(String(currentYear))
  const [summary, setSummary] = useState(null)

  const buildRange = (year, month) => {
    const from = `${year}-${month}-01`
    const end = new Date(Number(year), Number(month), 0)
    const to = `${year}-${month}-${String(end.getDate()).padStart(2, '0')}`
    return { from, to }
  }

  useEffect(() => {
    const range = buildRange(selectedYear, selectedMonth)
    getAdminSummary(range).then(setSummary).catch(() => setSummary(null))
  }, [selectedMonth, selectedYear])

  const gross = Number(summary?.revenue ?? 0)
  const bookings = Number(summary?.totalTrips ?? 0)
  const completed = Number(summary?.raw?.trips?.completed ?? 0)
  const fee = Number(summary?.raw?.revenue?.platformFeePoint ?? 0)
  const completionRate = Number(summary?.completionRate ?? 0)

  const revenueChartData = useMemo(() => {
    const safeGross = gross > 0 ? gross : 36000000
    const safeBookings = bookings > 0 ? bookings : 10000

    return Array.from({ length: 19 }, (_, i) => {
      const x = 5000 + i * ((60000 - 5000) / 18)
      const waveA = Math.sin((i / 18) * Math.PI * 3.2)
      const waveB = Math.cos((i / 18) * Math.PI * 4.1)

      const sales = Math.max(10, 24 + i * 3 + waveA * 6 + (safeGross / 10000000) * 0.6)
      const profit = Math.max(8, 15 + i * 2.1 + waveB * 4 + (safeBookings / 10000) * 0.8)

      return {
        x: Math.round(x),
        sales: Number(sales.toFixed(2)),
        profit: Number(profit.toFixed(2)),
      }
    })
  }, [gross, bookings])

  return (
    <>
      <h1 className="title">{tx('Doanh thu hệ thống', 'System Revenue')}</h1>

      <section className="stats-grid">
        <article className="stat-card panel"><p>Tổng booking</p><strong>{bookings.toLocaleString('vi-VN')}</strong><span className="up">Theo dữ liệu booking</span></article>
        <article className="stat-card panel"><p>Booking hoàn thành</p><strong>{completed.toLocaleString('vi-VN')}</strong><span className="up">Tỷ lệ {completionRate.toFixed(2)}%</span></article>
        <article className="stat-card panel"><p>Doanh thu gộp</p><strong>{gross.toLocaleString('vi-VN')}</strong><span className="up">Theo API summary</span></article>
        <article className="stat-card panel"><p>Phí nền tảng</p><strong>{fee.toLocaleString('vi-VN')}</strong><span className="down">Platform fee</span></article>
      </section>

      <section className="revenue-panel" style={{ padding: 0, border: 'none', boxShadow: 'none', background: 'transparent' }}>
        <SystemRevenueAreaChart
          data={revenueChartData}
          monthLabel={monthOptions.find((m) => m.id === selectedMonth)?.label || 'October'}
          monthOptions={monthOptions}
          selectedMonth={selectedMonth}
          onMonthChange={setSelectedMonth}
        />

        <div className="dashboard-filters" style={{ marginTop: 10 }}>
          <select value={selectedYear} onChange={(e) => handleYearChange(e.target.value)} className="year-select">
            {yearOptions.map((y) => (
              <option key={y} value={String(y)}>{y}</option>
            ))}
          </select>
        </div>
      </section>
    </>
  )
}

function AdminTripQualityPage() {
  const [data, setData] = useState({ stats: [], weeklyCompletion: [], complaintReasons: [] })
  const [monthlySummary, setMonthlySummary] = useState([])
  const [driversData, setDriversData] = useState([])
  const [hotspotsData, setHotspotsData] = useState({ high: [], low: [] })

  useEffect(() => {
    getAdminTripQuality().then(setData)
  }, [])

  useEffect(() => {
    let mounted = true
    const now = new Date()
    const year = now.getFullYear()

    const monthlyRequests = Array.from({ length: 12 }, (_, idx) => {
      const month = String(idx + 1).padStart(2, '0')
      const from = `${year}-${month}-01T00:00:00.000Z`
      const end = new Date(year, idx + 1, 0)
      const to = `${year}-${month}-${String(end.getDate()).padStart(2, '0')}T23:59:59.999Z`
      return getAdminSummary({ from, to })
    })

    Promise.all(monthlyRequests)
      .then((monthRows) => {
        if (!mounted) return
        setMonthlySummary(Array.isArray(monthRows) ? monthRows : [])
      })
      .catch(() => {
        if (!mounted) return
        setMonthlySummary([])
      })

    return () => {
      mounted = false
    }
  }, [])

  useEffect(() => {
    let mounted = true

    Promise.all([getStaffPendingDrivers(), getAdminHotspots()])
      .then(([driversRows, hotspotsRows]) => {
        if (!mounted) return
        setDriversData(Array.isArray(driversRows) ? driversRows : [])
        setHotspotsData(hotspotsRows && typeof hotspotsRows === 'object' ? hotspotsRows : { high: [], low: [] })
      })
      .catch(() => {
        if (!mounted) return
        setDriversData([])
        setHotspotsData({ high: [], low: [] })
      })

    return () => {
      mounted = false
    }
  }, [])

  const parseMetricNumber = (rawValue, fallback = 0) => {
    const cleaned = String(rawValue ?? '').replace(/[^\d.]/g, '')
    const parsed = Number(cleaned)
    return Number.isFinite(parsed) && cleaned ? parsed : fallback
  }

  const completeTripsValue = Math.round(parseMetricNumber(
    data.stats.find((x) => String(x.title).toLowerCase().includes('hoàn thành'))?.value,
    Number(data.weeklyCompletion?.reduce((sum, item) => sum + Number(item || 0), 0) || 420),
  ))
  const failTripsValue = Math.round(parseMetricNumber(
    data.stats.find((x) => String(x.title).toLowerCase().includes('khiếu nại'))?.value,
    Number(data.complaintReasons?.reduce((sum, item) => sum + Number(item?.value || 0), 0) || 12),
  ))
  const completeRateValue = parseMetricNumber(
    data.stats.find((x) => String(x.title).toLowerCase().includes('tỷ lệ'))?.value,
    Number(monthlySummary[new Date().getMonth()]?.completionRate ?? 84),
  )

  const growthData = useMemo(() => {
    const year = new Date().getFullYear()
    const rows = monthlySummary.map((row, idx) => ({
      year: `${year}-${String(idx + 1).padStart(2, '0')}`,
      value: Number(row?.completionRate ?? 0),
    }))
    return rows.length ? rows : [
      { year: '2016', value: 18 },
      { year: '2017', value: 24 },
      { year: '2018', value: 21 },
      { year: '2019', value: 36 },
      { year: '2020', value: 33 },
      { year: '2021', value: 45 },
      { year: '2022', value: 41 },
      { year: '2023', value: 56 },
    ]
  }, [monthlySummary])


  const drivers = useMemo(
    () =>
      (driversData.length ? driversData : [])
        .slice(0, 5)
        .map((d, idx) => ({
          name: d?.fullName || `Driver #${idx + 1}`,
          company: d?.status || 'Pending profile',
        })),
    [driversData],
  )

  const tripsToday = useMemo(() => drivers.map((d) => d.name).slice(0, 5), [drivers])

  const topMonths = useMemo(() => {
    const colors = ['#22c55e', '#a855f7', '#f59e0b', '#38bdf8', '#f97316']
    const rows = monthlySummary
      .map((row, idx) => ({
        name: new Date(2000, idx, 1).toLocaleString('en-US', { month: 'long' }),
        value: Number(row?.completionRate ?? 0),
      }))
      .filter((x) => Number.isFinite(x.value))
      .sort((a, b) => b.value - a.value)
      .slice(0, 4)
      .map((x, idx) => ({ ...x, color: colors[idx % colors.length] }))

    if (rows.length) return rows
    return [
      { name: 'January', value: 78, color: '#22c55e' },
      { name: 'March', value: 63, color: '#a855f7' },
      { name: 'July', value: 52, color: '#f59e0b' },
      { name: 'October', value: 90, color: '#38bdf8' },
    ]
  }, [monthlySummary])

  const popularRoutes = useMemo(() => {
    const high = Array.isArray(hotspotsData?.high) ? hotspotsData.high : []
    const low = Array.isArray(hotspotsData?.low) ? hotspotsData.low : []
    const merged = [...high, ...low]
      .map((x) => x?.name || x?.area || x?.title || x?.hotspot || '')
      .filter(Boolean)
      .slice(0, 6)

    return merged.length ? merged : ['KTX A → Library', 'Gate 3 → Dorm B', 'Faculty C → Parking', 'Hall 1 → Cafeteria']
  }, [hotspotsData])

  const donutData = [
    { name: 'complete', value: completeRateValue, color: '#22c55e' },
    { name: 'rest', value: Math.max(0, 100 - completeRateValue), color: '#e5e7eb' },
  ]

  return (
    <>
      <h1 className="title">Dashboard</h1>

      <section className="stats-grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
        <article className="stat-card panel">
          <p>Complete trips</p>
          <strong>{completeTripsValue}</strong>
          <span className="up">+8.5% Up from yesterday</span>
        </article>

        <article className="stat-card panel">
          <p>Fail trips</p>
          <strong>{failTripsValue}</strong>
          <span style={{ color: '#9ca3af' }}>Stable from yesterday</span>
        </article>

        <article className="stat-card panel" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <p>Complete rate</p>
            <strong>{completeRateValue}%</strong>
            <span className="up">Performance overview</span>
          </div>
          <div style={{ width: 92, height: 56 }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={donutData}
                  cx="50%"
                  cy="100%"
                  startAngle={180}
                  endAngle={0}
                  innerRadius={26}
                  outerRadius={42}
                  dataKey="value"
                  stroke="none"
                >
                  {donutData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
          </div>
        </article>
      </section>

      <section className="page-grid" style={{ gridTemplateColumns: '1fr', alignItems: 'stretch' }}>
        <article className="panel" style={{ padding: 16 }}>
          <div className="panel-head" style={{ marginBottom: 8 }}>
            <h2 style={{ fontSize: 22, margin: 0 }}>Growth</h2>
          </div>
          <div style={{ width: '100%', height: 250 }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={growthData} margin={{ top: 10, right: 8, left: -10, bottom: 0 }}>
                <defs>
                  <linearGradient id="growthFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#22c55e" stopOpacity={0.36} />
                    <stop offset="100%" stopColor="#22c55e" stopOpacity={0.04} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#eef2f7" vertical={false} />
                <XAxis dataKey="year" axisLine={false} tickLine={false} tick={{ fill: '#a3acbf', fontSize: 11 }} />
                <YAxis hide />
                <Tooltip />
                <Area type="monotone" dataKey="value" stroke="#22c55e" strokeWidth={2} fill="url(#growthFill)" dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </article>
      </section>

      <section className="page-grid tq-grid">
        <article className="panel table-panel tq-drivers-panel">
          <h3 className="tq-heading">Drivers list</h3>
          <div className="list-grid tq-list-grid">
            {drivers.map((d) => (
              <div key={d.name} className="list-row tq-driver-row">
                <div className="tq-driver-left">
                  <div className="tq-driver-avatar" />
                  <div>
                    <strong>{d.name}</strong>
                    <span>{d.company}</span>
                  </div>
                </div>
                <div className="tq-row-actions">
                  <button type="button" className="action-btn tq-icon-btn">⋮</button>
                  <button type="button" className="action-btn tq-icon-btn">↗</button>
                </div>
              </div>
            ))}
          </div>
        </article>

        <div className="tq-side-stack">
          <article className="panel table-panel tq-mini-panel">
            <h3 className="tq-subheading">Trips today</h3>
            <div className="tq-avatar-group">
              {tripsToday.map((name, idx) => (
                <div key={name} title={name} className="tq-trip-avatar" style={{ marginLeft: idx === 0 ? 0 : -10 }}>
                  {name[0]}
                </div>
              ))}
            </div>
          </article>

          <article className="panel table-panel tq-mini-panel">
            <h3 className="tq-subheading">Top months</h3>
            <div className="tq-month-list">
              {topMonths.map((m) => (
                <div key={m.name} className="tq-month-item">
                  <div className="tq-month-top">
                    <span>{m.name}</span>
                    <span>{m.value}%</span>
                  </div>
                  <div className="tq-progress-track">
                    <div className="tq-progress-fill" style={{ width: `${m.value}%`, background: m.color }} />
                  </div>
                </div>
              ))}
            </div>
          </article>

          <article className="panel table-panel tq-mini-panel">
            <h3 className="tq-subheading">Popular routes</h3>
            <div className="tq-route-wrap">
              {popularRoutes.map((r) => (
                <button key={r} type="button" className="action-btn tq-route-chip">
                  {r}
                </button>
              ))}
            </div>
          </article>
        </div>
      </section>
    </>
  )
}

function AdminHotspotsPage() {
  const [data, setData] = useState({ high: [], low: [] })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    getAdminHotspots()
      .then(setData)
      .catch(() => setError('Không tải được dữ liệu điểm nóng'))
      .finally(() => setLoading(false))
  }, [])

  const normalizeCount = (value) => {
    const raw = String(value || '').replace(/[^\d]/g, '')
    const parsed = Number(raw)
    return Number.isFinite(parsed) ? parsed : 0
  }

  const chartRows = useMemo(() => {
    const rows = [...(data.high || []), ...(data.low || [])]
      .map((x, idx) => {
        const base = Math.max(1, normalizeCount(x?.value))
        return {
          id: `${x?.name || 'loc'}-${idx}`,
          label: String(x?.name || `Location ${idx + 1}`).toUpperCase(),
          first: Math.round(base * 0.68),
          second: Math.round(base * 0.42),
          base,
        }
      })
      .slice(0, 8)

    if (rows.length) return rows

    return [
      { id: '1', label: 'LANG DAI HOC', first: 78, second: 46, base: 90 },
      { id: '2', label: 'KHA VAN CAN', first: 62, second: 34, base: 76 },
      { id: '3', label: 'THANH XUAN', first: 70, second: 41, base: 82 },
      { id: '4', label: 'DINH BO LINH', first: 55, second: 30, base: 68 },
    ]
  }, [data])

  const maxBase = Math.max(...chartRows.map((r) => r.base), 1)

  const topLocation = useMemo(() => {
    const src = [...(data.high || []), ...(data.low || [])]
    if (!src.length) return { name: 'LANG DAI HOC', value: 423 }
    return src.reduce((best, cur) => (normalizeCount(cur.value) > normalizeCount(best.value) ? cur : best), src[0])
  }, [data])

  const lowLocation = useMemo(() => {
    const src = [...(data.high || []), ...(data.low || [])]
    if (!src.length) return { name: 'KHA VAN CAN', value: 50 }
    return src.reduce((best, cur) => (normalizeCount(cur.value) < normalizeCount(best.value) ? cur : best), src[0])
  }, [data])

  const topTrips = normalizeCount(topLocation?.value)
  const lowTrips = normalizeCount(lowLocation?.value)

  return (
    <>
      <section className="panel hp-card" style={{ marginTop: 0 }}>
        <div className="hp-head-row">
          <h2>First Chart</h2>
          <div className="hp-legend">
            <span><i className="dot hp-first" /> First</span>
            <span><i className="dot hp-second" /> Second</span>
          </div>
        </div>

        <div className="hp-bars">
          {chartRows.map((row) => (
            <div key={row.id} className="hp-row">
              <span className="hp-label">{row.label}</span>
              <div className="hp-track">
                <div className="hp-bg" style={{ width: `${(row.base / maxBase) * 100}%` }} />
                {row.first >= row.second ? (
                  <>
                    <div className="hp-blue" style={{ width: `${(row.first / maxBase) * 100}%` }} />
                    <div className="hp-yellow" style={{ width: `${(row.second / maxBase) * 100}%` }} />
                  </>
                ) : (
                  <>
                    <div className="hp-yellow" style={{ width: `${(row.second / maxBase) * 100}%` }} />
                    <div className="hp-blue" style={{ width: `${(row.first / maxBase) * 100}%` }} />
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>


      <section className="dashboard-lower-grid">
        <article className="panel dashboard-table-card hp-table">
          <h3>Top Locations</h3>
          <SimpleTable
            row={{
              month: topLocation?.name || 'LANG DAI HOC',
              trip: topTrips.toLocaleString('vi-VN') || '423',
              amount: `$${(topTrips * 81 || 34295).toLocaleString('en-US')}`,
              status: 'Good',
            }}
          />
        </article>

        <article className="panel dashboard-table-card hp-table">
          <h3>Low Locations</h3>
          <SimpleTable
            row={{
              month: lowLocation?.name || 'KHA VAN CAN',
              trip: lowTrips.toLocaleString('vi-VN') || '50',
              amount: `$${(lowTrips * 32 || 1636).toLocaleString('en-US')}`,
              status: 'Low',
            }}
            low
          />
        </article>
      </section>

      {loading ? <p style={{ color: '#94a3b8', marginTop: 8 }}>Loading hotspot data...</p> : null}
      {error ? <p className="error-text">{error}</p> : null}
    </>
  )
}

function AdminParticipationPage() {
  return <ParticipationDashboardPage />
}

function ParticipationDashboardPage() {
  const [data, setData] = useState({ growth: [], split: { student: 0, driver: 0, system: 0 }, raw: null })
  const [participants, setParticipants] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showAllParticipants, setShowAllParticipants] = useState(false)
  const [selectedYear, setSelectedYear] = useState('latest')
  const [selectedMonth, setSelectedMonth] = useState('latest')

  useEffect(() => {
    let active = true
    setLoading(true)
    Promise.all([getAdminParticipation({ period: 'month', periods: 12 }), getAdminSummary(), getAdminAccounts()])
      .then(([participation, summary, accounts]) => {
        if (!active) return
        setData({
          growth: participation?.growth || [],
          split: participation?.split || { student: 0, driver: 0, system: 0 },
          raw: {
            ...(summary?.raw || {}),
            ...(participation?.raw || {}),
            summary: summary?.raw || summary || null,
          },
        })

        const apiParticipants = Array.isArray(participation?.raw?.participants) ? participation.raw.participants : []
        const summaryParticipants = Array.isArray(summary?.raw?.participants) ? summary.raw.participants : []
        const sourceParticipants = apiParticipants.length ? apiParticipants : summaryParticipants.length ? summaryParticipants : (accounts || [])

        setParticipants(
          sourceParticipants.slice(0, 10).map((item, index) => ({
            name: item?.name || item?.fullName || item?.displayName || item?.email || `User ${index + 1}`,
            date: item?.date || item?.createdAt || item?.createdDate || item?.joinedAt || '-',
          })),
        )
      })
      .catch(() => {
        if (!active) return
        setError('Không tải được dữ liệu thật từ API')
      })
      .finally(() => {
        if (!active) return
        setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  const participation = data.raw || {}
  const growth = Array.isArray(participation.growthByPeriod) ? participation.growthByPeriod : data.growth || []
  const yearOptions = [...new Set(growth.map((row) => String(row.label || '').slice(0, 4)).filter(Boolean))]
  const monthOptions = growth
    .filter((row) => selectedYear === 'latest' || String(row.label || '').startsWith(`${selectedYear}-`))
    .map((row) => String(row.label || '').slice(5, 7))

  const selectedRow =
    selectedYear === 'latest'
      ? growth[growth.length - 1] || {}
      : growth.find((row) => String(row.label || '').startsWith(`${selectedYear}-${selectedMonth}`)) || growth.find((row) => String(row.label || '').startsWith(`${selectedYear}-`)) || growth[growth.length - 1] || {}
  const counts = selectedRow || participation.counts || {}
  const participationTotal = Number(counts.total ?? 0)

  const stats = [
    { label: 'Student', value: counts.student ?? '-', color: 'blue' },
    { label: 'Driver', value: counts.driver ?? '-', color: 'yellow' },
    { label: 'Staff', value: counts.staff ?? '-', color: 'green' },
    { label: 'Admin', value: counts.admin ?? '-', color: 'red' },
  ]

  const metrics = [
    ['Student %', selectedRow.studentPercent ?? participation.studentPercent],
    ['Driver %', selectedRow.driverPercent ?? participation.driverPercent],
    ['Staff %', selectedRow.staffPercent ?? participation.staffPercent],
    ['Admin %', selectedRow.adminPercent ?? participation.adminPercent],
    ['Total', participationTotal],
    ['Period', selectedRow.label ?? 'latest'],
  ]

  const bars = [
    ['Students', Number(counts.student ?? 0), 'yellow'],
    ['Drivers', Number(counts.driver ?? 0), 'blue'],
    ['Staff', Number(counts.staff ?? 0), 'green'],
    ['Admin', Number(counts.admin ?? 0), 'red'],
  ].map(([label, value, tone]) => {
    const percent = participationTotal > 0 ? Math.round((Number(value) / participationTotal) * 100) : 0
    return [label, value, percent, tone]
  })

  return (
    <>
      <div className="page-header participation-header">
        <div>
          <h1>Participant rate</h1>
        </div>
        <div className="period-filters">
          <select className="period-select header-period-select" value={selectedYear} onChange={(e) => {
            setSelectedYear(e.target.value)
            setSelectedMonth('01')
          }}>
            <option value="latest">Latest</option>
            {yearOptions.map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </select>
          <select className="period-select header-period-select" value={selectedMonth} onChange={(e) => setSelectedMonth(e.target.value)} disabled={selectedYear === 'latest'}>
            <option value="latest">Month</option>
            {Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0')).map((month) => (
              <option key={month} value={month}>
                {month}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading ? <div className="loading-text">Đang tải dữ liệu thật từ API...</div> : null}
      {error ? <div className="error-text">{error}</div> : null}

      <section className="participation-grid">
        <div className="left-stack">
          <div className="stats-grid-clean">
            {stats.map((stat) => (
              <DashboardCard key={stat.label} className="stat-card">
                <div className="card-top">
                  <div>
                    <div className="card-label">{stat.label}</div>
                    <div className="card-number">{stat.value ?? '-'}</div>
                  </div>
                  <Sparkline color={stat.color} />
                </div>
              </DashboardCard>
            ))}
          </div>

          <div className="main-grid-bottom">
            <DashboardCard className="metrics-card">
              <div className="section-heading">Social metrics</div>
              <div className="metrics-grid">
                {metrics.map(([label, value]) => (
                  <div key={label} className="metric-cell">
                    <div className="card-label">{label}</div>
                    <div className="metric-number">{value ?? '-'}</div>
                  </div>
                ))}
              </div>
            </DashboardCard>

            <DashboardCard className="progress-card">
              <div className="section-heading">Participation breakdown</div>
              <div className="progress-list">
                {bars.map(([label, value, percent, tone]) => (
                  <div key={label} className="progress-item">
                    <div className="progress-row">
                      <span>{label}</span>
                      <span>{value} ({percent}%)</span>
                    </div>
                    <div className="progress-track">
                      <div className={`progress-fill ${tone}`} style={{ width: `${percent}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </DashboardCard>
          </div>
        </div>

        <DashboardCard className="participants-card">
          <div className="section-heading">Participants</div>
          <div className="participants-list">
            {(showAllParticipants ? participants : participants.slice(0, 5)).map(({ name, date }) => {
              const initial = String(name || 'U').trim()[0] || 'U'
              return (
                <div key={`${name}-${date}`} className="participant-row">
                  <div className="participant-left">
                    <div className="participant-avatar">{initial}</div>
                    <div className="participant-name">{name}</div>
                  </div>
                  <div className="participant-date">{date || '-'}</div>
                </div>
              )
            })}
          </div>
          <button type="button" className="view-more-link" onClick={() => setShowAllParticipants((s) => !s)}>
            {showAllParticipants ? 'Show Less' : 'View More'}
          </button>
        </DashboardCard>
      </section>
    </>
  )
}

function DashboardCard({ className = '', children }) {
  return <div className={`dashboard-card ${className}`.trim()}>{children}</div>
}

function Sparkline({ color }) {
  return (
    <svg viewBox="0 0 96 32" className={`sparkline ${color}`} aria-hidden="true">
      <path d="M2 22C10 20 16 11 24 13s12 9 20 7 12-13 20-11 12 10 18 6 8-5 12-5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  )
}

function AdminAccountsPage() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [rowActionLoading, setRowActionLoading] = useState({})

  const loadAccounts = () => {
    setLoading(true)
    setError('')
    getAdminAccounts()
      .then(setRows)
      .catch(() => setError('Không tải được danh sách tài khoản'))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    loadAccounts()
  }, [])

  const onToggleActive = async (row) => {
    const nextIsActive = row.status !== 'Đang hoạt động'
    const confirmText = nextIsActive ? 'Mở khoá tài khoản này?' : 'Khoá tài khoản này?'
    if (!window.confirm(confirmText)) return

    try {
      setRowActionLoading((s) => ({ ...s, [row.id]: true }))
      await setAdminAccountActive(row.id, nextIsActive)
      await loadAccounts()
    } catch {
      setError('Cập nhật trạng thái tài khoản thất bại')
    } finally {
      setRowActionLoading((s) => ({ ...s, [row.id]: false }))
    }
  }

  const onToggleRole = async (row) => {
    const nextRole = String(row.role).toLowerCase().includes('admin') ? 'staff' : 'admin'
    if (!window.confirm(`Đổi quyền tài khoản này sang ${nextRole.toUpperCase()}?`)) return

    try {
      setRowActionLoading((s) => ({ ...s, [row.id]: true }))
      await setAdminAccountRole(row.id, nextRole)
      await loadAccounts()
    } catch {
      setError('Cập nhật quyền tài khoản thất bại')
    } finally {
      setRowActionLoading((s) => ({ ...s, [row.id]: false }))
    }
  }

  const activeCount = rows.filter((r) => r.status === 'Đang hoạt động').length
  const lockedCount = rows.filter((r) => r.status !== 'Đang hoạt động').length
  const adminCount = rows.filter((r) => String(r.role).toLowerCase().includes('admin')).length

  return (
    <>
      <h1 className="title">{tx('Quản lý account', 'Account Management')}</h1>
      <section className="stats-grid">
        <article className="stat-card panel"><p>Tổng tài khoản hệ thống</p><strong>{rows.length}</strong><span className="up">Dữ liệu từ API</span></article>
        <article className="stat-card panel"><p>Đang hoạt động</p><strong>{activeCount}</strong><span className="up">Khả dụng đăng nhập</span></article>
        <article className="stat-card panel"><p>Đã khoá</p><strong>{lockedCount}</strong><span className="down">Cần kiểm tra thêm</span></article>
        <article className="stat-card panel"><p>Admin</p><strong>{adminCount}</strong><span className="low">Quyền quản trị</span></article>
      </section>

      <section className="panel table-panel accounts-panel">
        <div className="panel-head">
          <h3>{tx('Danh sách tài khoản', 'Account List')}</h3>
          <button type="button" onClick={loadAccounts}>Làm mới</button>
        </div>

        {loading ? <p>{tx('Đang tải danh sách tài khoản...', 'Loading account list...')}</p> : null}
        {error ? <p className="error-text">{error}</p> : null}

        <div className="simple-table">
          <div className="simple-head"><span>Tên</span><span>Vai trò</span><span>Trạng thái</span><span>Hành động</span></div>
          {rows.map((r) => (
            <div className="simple-row" key={r.id || r.name}>
              <span className="account-name-cell">
                <i className="account-dot" />
                {r.name}
              </span>
              <span className="account-role">{r.role}</span>
              <span className={`status ${r.status === 'Đang hoạt động' ? 'good' : 'low'}`}>{r.status}</span>
              <span className="account-actions">
                <button type="button" className="action-btn" onClick={() => onToggleActive(r)} disabled={!!rowActionLoading[r.id]}>
                  {rowActionLoading[r.id] ? 'Đang xử lý...' : r.status === 'Đang hoạt động' ? 'Khoá' : 'Mở khoá'}
                </button>
                <button type="button" className="action-btn ghost" onClick={() => onToggleRole(r)} disabled={!!rowActionLoading[r.id]}>
                  Đổi quyền
                </button>
              </span>
            </div>
          ))}
        </div>
      </section>
    </>
  )
}

function AdminVoucherPage() {
  const [vouchers, setVouchers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [editingVoucherId, setEditingVoucherId] = useState(null)
  const [grantStudentId, setGrantStudentId] = useState('')
  const [grantReason, setGrantReason] = useState('')
  const [creating, setCreating] = useState(false)
  const [savingVoucher, setSavingVoucher] = useState(false)
  const [actionError, setActionError] = useState('')
  const [actionSuccess, setActionSuccess] = useState('')
  const [enableDialog, setEnableDialog] = useState({ open: false, voucher: null, expiredAt: '' })
  const [grantDialog, setGrantDialog] = useState({ open: false, voucherId: null, studentId: '', reason: '' })
  const [voucherDraft, setVoucherDraft] = useState({
    code: '',
    voucherType: 'Percent',
    discountValue: '',
    maxDiscountPoint: '',
    minTripPricePoint: '',
    expiredAt: '',
    usageLimit: '',
  })
  const voucherStateCacheKey = 'smc.voucher.state.cache'
  const pageSize = 9
  const [filters, setFilters] = useState({
    dateOrder: 'desc',
    type: 'all',
    status: 'all',
  })

  const parseDate = (input) => {
    const d = new Date(input)
    if (Number.isNaN(d.getTime())) return null
    return d
  }

  const formatDate = (input) => {
    const d = parseDate(input)
    if (!d) return '-'
    return d.toLocaleDateString('vi-VN')
  }

  const normalizeVoucherActive = (voucher) => {
    const direct = voucher?.isActive ?? voucher?.available ?? voucher?.active ?? voucher?.enabled
    if (typeof direct === 'boolean') return direct

    const rawStatus = String(voucher?.status ?? voucher?.state ?? voucher?.voucherStatus ?? '').toLowerCase().trim()
    if (rawStatus) {
      if (['active', 'available', 'enabled', 'on', 'true', '1'].includes(rawStatus)) return true
      if (['inactive', 'unavailable', 'disabled', 'off', 'false', '0'].includes(rawStatus)) return false
    }

    const directText = String(direct ?? '').toLowerCase().trim()
    if (directText) {
      if (['true', '1', 'active', 'available', 'enabled', 'on'].includes(directText)) return true
      if (['false', '0', 'inactive', 'unavailable', 'disabled', 'off'].includes(directText)) return false
    }

    return true
  }

  const loadVouchers = () => {
    setLoading(true)
    setError('')
    const cached = (() => {
      try {
        return JSON.parse(localStorage.getItem(voucherStateCacheKey) || '{}')
      } catch {
        return {}
      }
    })()
    getAdminVouchers()
      .then((rows) => {
        const mapped = rows.map((v, idx) => {
          const rawId = v.voucherId || idx + 1
          const cachedActive = cached?.[String(rawId)]
          return {
            id: String(rawId).padStart(5, '0'),
            rawId,
            name: v.name || v.code || `Voucher ${idx + 1}`,
            code: v.code || '-',
            dateRaw: v.createdAt || v.startAt || '',
            date: formatDate(v.createdAt || v.startAt),
            type: String(v.voucherType || 'UNKNOWN').toUpperCase(),
            available: typeof cachedActive === 'boolean' ? cachedActive : normalizeVoucherActive(v),
            raw: v,
          }
        })
        setVouchers(mapped)
      })
      .catch(() => setError('Không tải được danh sách voucher'))
      .finally(() => setLoading(false))
  }

  const handleCreateVoucher = (e) => {
    e.preventDefault()
    setActionError('')
    setActionSuccess('')
    setCreating(true)
    createAdminVoucher({
      code: voucherDraft.code?.trim(),
      voucherType: voucherDraft.voucherType,
      discountValue: Number(voucherDraft.discountValue || 0),
      maxDiscountPoint: voucherDraft.maxDiscountPoint ? Number(voucherDraft.maxDiscountPoint) : null,
      minTripPricePoint: voucherDraft.minTripPricePoint ? Number(voucherDraft.minTripPricePoint) : null,
      expiredAt: voucherDraft.expiredAt || null,
      usageLimit: voucherDraft.usageLimit ? Number(voucherDraft.usageLimit) : null,
    })
      .then(() => {
        setActionSuccess('Đã tạo voucher mới')
        setShowCreateForm(false)
        setVoucherDraft({ code: '', voucherType: 'Percent', discountValue: '', maxDiscountPoint: '', minTripPricePoint: '', expiredAt: '', usageLimit: '' })
        loadVouchers()
      })
      .catch((err) => setActionError(err?.message || 'Không tạo được voucher'))
      .finally(() => setCreating(false))
  }

  const handleEditVoucher = (voucher) => {
    setEditingVoucherId(voucher.rawId)
    setActionError('')
    setActionSuccess('')
    setVoucherDraft({
      code: voucher.raw?.code || voucher.code || '',
      voucherType: String(voucher.raw?.voucherType || voucher.type || 'Percent'),
      discountValue: String(voucher.raw?.discountValue ?? ''),
      maxDiscountPoint: String(voucher.raw?.maxDiscountPoint ?? ''),
      minTripPricePoint: String(voucher.raw?.minTripPricePoint ?? ''),
      expiredAt: String(voucher.raw?.expiredAt || '').slice(0, 10),
      usageLimit: String(voucher.raw?.usageLimit ?? ''),
    })
    setShowCreateForm(true)
  }

  const handleSaveVoucher = (e) => {
    e.preventDefault()
    if (!editingVoucherId) return
    setSavingVoucher(true)
    setActionError('')
    setActionSuccess('')
    updateAdminVoucher(editingVoucherId, {
      code: voucherDraft.code?.trim(),
      voucherType: voucherDraft.voucherType,
      discountValue: Number(voucherDraft.discountValue || 0),
      maxDiscountPoint: voucherDraft.maxDiscountPoint ? Number(voucherDraft.maxDiscountPoint) : null,
      minTripPricePoint: voucherDraft.minTripPricePoint ? Number(voucherDraft.minTripPricePoint) : null,
      expiredAt: voucherDraft.expiredAt || null,
      usageLimit: voucherDraft.usageLimit ? Number(voucherDraft.usageLimit) : null,
    })
      .then(() => {
        setActionSuccess('Đã cập nhật voucher')
        setEditingVoucherId(null)
        setShowCreateForm(false)
        loadVouchers()
      })
      .catch((err) => setActionError(err?.message || 'Không cập nhật được voucher'))
      .finally(() => setSavingVoucher(false))
  }

  const handleDeleteVoucher = (voucherId) => {
    if (!window.confirm('Xoá voucher này?')) return
    setActionError('')
    setActionSuccess('')
    deleteAdminVoucher(voucherId)
      .then(() => {
        setActionSuccess('Đã xoá voucher')
        loadVouchers()
      })
      .catch((err) => setActionError(err?.message || 'Không xoá được voucher'))
  }

  const handleToggleVoucher = (voucher) => {
    if (!voucher.available) {
      const today = new Date()
      const defaultExpiry = new Date(today)
      defaultExpiry.setDate(today.getDate() + 7)
      setEnableDialog({
        open: true,
        voucher,
        expiredAt: defaultExpiry.toISOString().slice(0, 10),
      })
      return
    }

    setActionError('')
    setActionSuccess('')
    setSavingVoucher(true)
    const previousVoucher = voucher
    const nextActive = false

    setVouchers((prev) =>
      prev.map((item) =>
        item.rawId === voucher.rawId
          ? { ...item, available: nextActive, raw: { ...item.raw, isActive: nextActive, available: nextActive, active: nextActive, enabled: nextActive, status: nextActive ? 'Active' : 'Inactive' } }
          : item,
      ),
    )

    try {
      const cache = JSON.parse(localStorage.getItem(voucherStateCacheKey) || '{}')
      cache[String(voucher.rawId)] = nextActive
      localStorage.setItem(voucherStateCacheKey, JSON.stringify(cache))
    } catch {}

    setAdminVoucherActive(voucher.rawId, nextActive, voucher.raw?.expiredAt || null)
      .then(() => {
        setActionSuccess('Đã tắt voucher')
      })
      .catch((err) => {
        setVouchers((prev) => prev.map((item) => (item.rawId === previousVoucher.rawId ? previousVoucher : item)))
        setActionError(err?.message || 'Không đổi được trạng thái voucher')
      })
      .finally(() => setSavingVoucher(false))
  }

  const confirmEnableVoucher = () => {
    const voucher = enableDialog.voucher
    if (!voucher) return
    setActionError('')
    setActionSuccess('')
    setSavingVoucher(true)
    const nextActive = true
    const previousVoucher = voucher

    setEnableDialog((s) => ({ ...s, open: false }))
    setVouchers((prev) =>
      prev.map((item) =>
        item.rawId === voucher.rawId
          ? { ...item, available: nextActive, raw: { ...item.raw, isActive: nextActive, available: nextActive, active: nextActive, enabled: nextActive, expiredAt: enableDialog.expiredAt, status: 'Active' } }
          : item,
      ),
    )

    try {
      const cache = JSON.parse(localStorage.getItem(voucherStateCacheKey) || '{}')
      cache[String(voucher.rawId)] = nextActive
      localStorage.setItem(voucherStateCacheKey, JSON.stringify(cache))
    } catch {}

    setAdminVoucherActive(voucher.rawId, nextActive, enableDialog.expiredAt)
      .then(() => {
        setActionSuccess('Đã bật voucher')
      })
      .catch((err) => {
        setVouchers((prev) => prev.map((item) => (item.rawId === previousVoucher.rawId ? previousVoucher : item)))
        setActionError(err?.message || 'Không bật được voucher')
      })
      .finally(() => setSavingVoucher(false))
  }

  const handleGrantVoucher = (voucherId) => {
    setActionError('')
    setActionSuccess('')
    setGrantDialog({ open: true, voucherId, studentId: '', reason: '' })
  }

  const submitGrantVoucher = () => {
    if (!grantDialog.studentId) {
      setActionError('Nhập studentId để grant voucher')
      return
    }
    setActionError('')
    setActionSuccess('')
    grantAdminVoucherToStudent(grantDialog.voucherId, grantDialog.studentId)
      .then(() => {
        setActionSuccess('Đã grant voucher cho student')
        setGrantDialog({ open: false, voucherId: null, studentId: '', reason: '' })
      })
      .catch((err) => setActionError(err?.message || 'Không grant được voucher'))
  }

  const handleGrantAllVoucher = (voucherId) => {
    setActionError('')
    setActionSuccess('')
    grantAdminVoucherToAll(voucherId)
      .then(() => setActionSuccess('Đã grant voucher cho tất cả student'))
      .catch((err) => setActionError(err?.message || 'Không grant-all được voucher'))
  }

  useEffect(() => {
    loadVouchers()
  }, [])

  const filteredVouchers = useMemo(() => {
    let result = [...vouchers]
    if (filters.type !== 'all') result = result.filter((v) => v.type === filters.type)
    if (filters.status !== 'all') {
      const available = filters.status === 'available'
      result = result.filter((v) => v.available === available)
    }
    result.sort((a, b) => {
      const da = parseDate(a.dateRaw)?.getTime() || 0
      const db = parseDate(b.dateRaw)?.getTime() || 0
      return filters.dateOrder === 'asc' ? da - db : db - da
    })
    return result
  }, [vouchers, filters])

  const totalPages = Math.max(1, Math.ceil(filteredVouchers.length / pageSize))
  const startIdx = (currentPage - 1) * pageSize
  const pageRows = filteredVouchers.slice(startIdx, startIdx + pageSize)

  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages)
  }, [currentPage, totalPages])

  return (
    <section className="voucher-page">
      <div className="voucher-head">
        <div>
          <h1 className="title">{tx('Danh sách voucher', 'Voucher Lists')}</h1>
          <p className="voucher-subtitle">Quản lý, lọc và tạo voucher mới</p>
        </div>
        <button
          type="button"
          className="voucher-add-btn"
          onClick={() => { setShowCreateForm((s) => !s); setEditingVoucherId(null); setGrantStudentId(''); setGrantReason('') }}
        >
          {showCreateForm ? 'Close' : 'Add Voucher'}
        </button>
      </div>

      {enableDialog.open ? (
        <div className="voucher-modal-backdrop">
          <div className="voucher-modal">
            <div className="voucher-modal-head">
              <div>
                <h3>Enable voucher</h3>
              </div>
              <button type="button" className="voucher-icon-btn" onClick={() => setEnableDialog({ open: false, voucher: null, expiredAt: '' })}>×</button>
            </div>
            <div className="voucher-form-grid single">
              <label className="voucher-field">
                <span>Expired at</span>
                <input type="date" value={enableDialog.expiredAt} onChange={(e) => setEnableDialog((s) => ({ ...s, expiredAt: e.target.value }))} />
              </label>
            </div>
            {actionError ? <p className="error-text">{actionError}</p> : null}
            <div className="voucher-form-actions">
              <button type="button" className="voucher-secondary-btn" onClick={() => setEnableDialog({ open: false, voucher: null, expiredAt: '' })}>Cancel</button>
              <button type="button" className="voucher-primary-btn" onClick={confirmEnableVoucher} disabled={savingVoucher}>{savingVoucher ? 'Enabling...' : 'Enable'}</button>
            </div>
          </div>
        </div>
      ) : null}

      {grantDialog.open ? (
        <div className="voucher-modal-backdrop">
          <div className="voucher-modal">
            <div className="voucher-modal-head">
              <div>
                <h3>Grant voucher</h3>
              </div>
              <button type="button" className="voucher-icon-btn" onClick={() => setGrantDialog({ open: false, voucherId: null, studentId: '', reason: '' })}>×</button>
            </div>
            <div className="voucher-form-grid single">
              <label className="voucher-field">
                <span>Student ID</span>
                <input type="number" placeholder="Enter student ID" value={grantDialog.studentId} onChange={(e) => setGrantDialog((s) => ({ ...s, studentId: e.target.value }))} />
              </label>
            </div>
            {actionError ? <p className="error-text">{actionError}</p> : null}
            <div className="voucher-form-actions">
              <button type="button" className="voucher-secondary-btn" onClick={() => setGrantDialog({ open: false, voucherId: null, studentId: '', reason: '' })}>Cancel</button>
              <button type="button" className="voucher-primary-btn" onClick={submitGrantVoucher} disabled={savingVoucher}>{savingVoucher ? 'Granting...' : 'Grant'}</button>
            </div>
          </div>
        </div>
      ) : null}

      {showCreateForm ? (
        <form className="voucher-card-form" onSubmit={editingVoucherId ? handleSaveVoucher : handleCreateVoucher}>
          <div className="voucher-card-head">
            <div>
              <h3>{editingVoucherId ? 'Edit Voucher' : 'Add Voucher'}</h3>
              <p>{editingVoucherId ? 'Update voucher details and save changes' : 'Create a new voucher with the required configuration'}</p>
            </div>
            <button type="button" className="voucher-icon-btn" onClick={() => { setShowCreateForm(false); setEditingVoucherId(null) }}>×</button>
          </div>
          <div className="voucher-form-grid">
            <label className="voucher-field"><span>Voucher code</span><input placeholder="Voucher code" value={voucherDraft.code} onChange={(e) => setVoucherDraft((d) => ({ ...d, code: e.target.value }))} /></label>
            <label className="voucher-field"><span>Type</span><select value={voucherDraft.voucherType} onChange={(e) => setVoucherDraft((d) => ({ ...d, voucherType: e.target.value }))}><option value="Percent">Percent</option><option value="Fixed">Fixed</option></select></label>
            <label className="voucher-field"><span>Discount value</span><input type="number" placeholder="Discount value" value={voucherDraft.discountValue} onChange={(e) => setVoucherDraft((d) => ({ ...d, discountValue: e.target.value }))} /></label>
            <label className="voucher-field"><span>Max discount point</span><input type="number" placeholder="Max discount point" value={voucherDraft.maxDiscountPoint} onChange={(e) => setVoucherDraft((d) => ({ ...d, maxDiscountPoint: e.target.value }))} /></label>
            <label className="voucher-field"><span>Min trip price point</span><input type="number" placeholder="Min trip price point" value={voucherDraft.minTripPricePoint} onChange={(e) => setVoucherDraft((d) => ({ ...d, minTripPricePoint: e.target.value }))} /></label>
            <label className="voucher-field"><span>Expired at</span><input type="date" placeholder="Expired at" value={voucherDraft.expiredAt} onChange={(e) => setVoucherDraft((d) => ({ ...d, expiredAt: e.target.value }))} /></label>
            <label className="voucher-field"><span>Usage limit</span><input type="number" placeholder="Usage limit" value={voucherDraft.usageLimit} onChange={(e) => setVoucherDraft((d) => ({ ...d, usageLimit: e.target.value }))} /></label>
          </div>
          {actionError ? <p className="error-text">{actionError}</p> : null}
          {actionSuccess ? <p className="success-text">{actionSuccess}</p> : null}
          <div className="voucher-form-actions">
            <button type="button" className="voucher-secondary-btn" onClick={() => { setShowCreateForm(false); setEditingVoucherId(null) }}>Cancel</button>
            <button type="submit" className="voucher-primary-btn" disabled={creating || savingVoucher}>{creating || savingVoucher ? 'Saving...' : editingVoucherId ? 'Save Voucher' : 'Create Voucher'}</button>
          </div>
        </form>
      ) : null}

      <div className="voucher-toolbar panel">
        <div className="voucher-toolbar-left">
          <div>
            <div className="voucher-toolbar-title">Voucher actions</div>
            <div className="voucher-toolbar-subtitle">Create, edit, activate and grant vouchers</div>
          </div>
        </div>

        <div className="voucher-toolbar-right">
          <select
            className="voucher-select"
            value={filters.dateOrder}
            onChange={(e) => {
              setCurrentPage(1)
              setFilters((f) => ({ ...f, dateOrder: e.target.value }))
            }}
          >
            <option value="desc">Newest</option>
            <option value="asc">Oldest</option>
          </select>
          <select
            className="voucher-select"
            value={filters.type}
            onChange={(e) => {
              setCurrentPage(1)
              setFilters((f) => ({ ...f, type: e.target.value }))
            }}
          >
            <option value="all">All Types</option>
            {[...new Set(vouchers.map((v) => v.type))].map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
          <select
            className="voucher-select"
            value={filters.status}
            onChange={(e) => {
              setCurrentPage(1)
              setFilters((f) => ({ ...f, status: e.target.value }))
            }}
          >
            <option value="all">All Status</option>
            <option value="available">Available</option>
            <option value="unavailable">Unavailable</option>
          </select>
          <button
            type="button"
            className="voucher-secondary-btn"
            onClick={() => {
              setFilters({ dateOrder: 'desc', type: 'all', status: 'all' })
              setCurrentPage(1)
            }}
          >
            Reset
          </button>
        </div>
      </div>

      {loading ? <p>{tx('Đang tải danh sách voucher...', 'Loading voucher list...')}</p> : null}
      {error ? <p className="error-text">{error}</p> : null}

      <div className="panel voucher-table-wrap">
        <div className="voucher-table-head">
          <span>ID</span>
          <span>NAME</span>
          <span>CODE</span>
          <span>DATE</span>
          <span>TYPE</span>
          <span>STATUS</span>
          <span>ACTIONS</span>
        </div>

        {pageRows.map((voucher) => (
          <div className="voucher-table-row" key={voucher.id}>
            <span>{voucher.id}</span>
            <span>{voucher.name}</span>
            <span>{voucher.code}</span>
            <span>{voucher.date}</span>
            <span>{voucher.type}</span>
            <span>
              <i className={`voucher-status ${voucher.available ? 'available' : 'unavailable'}`}>
                {voucher.available ? 'Available' : 'Unavailable'}
              </i>
            </span>
            <span className="voucher-actions-cell">
              <button type="button" className="mini-action-btn" onClick={() => handleEditVoucher(voucher)}>Edit</button>
              <button type="button" className="mini-action-btn" onClick={() => handleToggleVoucher(voucher)}>{voucher.available ? 'Disable' : 'Enable'}</button>
              <button type="button" className="mini-action-btn" onClick={() => handleGrantVoucher(voucher.rawId)}>Grant</button>
              <button type="button" className="mini-action-btn" onClick={() => handleGrantAllVoucher(voucher.rawId)}>Grant All</button>
              <button type="button" className="mini-action-btn danger" onClick={() => handleDeleteVoucher(voucher.rawId)}>Delete</button>
            </span>
          </div>
        ))}
      </div>

      <div className="voucher-foot">
        <small>
          Showing {filteredVouchers.length === 0 ? 0 : startIdx + 1}-{Math.min(startIdx + pageSize, filteredVouchers.length)} of {filteredVouchers.length}
        </small>
        <div className="pager">
          <button type="button" disabled={currentPage === 1} onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}>
            ‹
          </button>
          <button type="button" disabled>
            {currentPage}/{totalPages}
          </button>
          <button type="button" disabled={currentPage === totalPages} onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}>
            ›
          </button>
        </div>
      </div>
    </section>
  )
}

function AdminNotificationPage() {
  const [data, setData] = useState({ channels: [], schedules: [] })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [saveMessage, setSaveMessage] = useState('')
  const [draftChannels, setDraftChannels] = useState([])
  const [draftSchedules, setDraftSchedules] = useState([])
  const [rawConfig, setRawConfig] = useState({})

  useEffect(() => {
    let mounted = true

    getAdminNotifications()
      .then((res) => {
        if (!mounted) return
        const channels = Array.isArray(res?.channels) ? res.channels : []
        const schedules = Array.isArray(res?.schedules) ? res.schedules : []
        setData({ channels, schedules })
        setDraftChannels(channels)
        setDraftSchedules(schedules)
        setRawConfig(res?.raw && typeof res.raw === 'object' ? res.raw : {})
      })
      .catch(() => {
        if (!mounted) return
        setError('Không tải được cấu hình thông báo')
        setData({ channels: [], schedules: [] })
      })
      .finally(() => {
        if (!mounted) return
        setLoading(false)
      })

    return () => {
      mounted = false
    }
  }, [])

  const toggleChannel = (key) => {
    setDraftChannels((prev) => prev.map((item) => (item.key === key ? { ...item, enabled: !item.enabled } : item)))
  }

  const toggleSchedule = (key) => {
    setDraftSchedules((prev) =>
      prev.map((item) => {
        if (item.key !== key) return item
        if (item.enabled == null) return item
        return { ...item, enabled: !item.enabled }
      }),
    )
  }

  const saveConfig = async () => {
    try {
      setSaving(true)
      setSaveMessage('')

      const channelsPayload = { ...(rawConfig?.channels || {}) }
      draftChannels.forEach((item) => {
        if (item?.key) channelsPayload[item.key] = !!item.enabled
      })

      const schedulePayload = { ...(rawConfig?.schedule || {}) }
      draftSchedules.forEach((item) => {
        if (!item?.key) return
        if (item.group === 'schedule') {
          if (item.enabled == null) return
          schedulePayload[item.key] = !!item.enabled
        }
      })

      const quietHoursPayload = { ...(rawConfig?.quietHours || {}) }
      const quietHoursToggle = draftSchedules.find((item) => item.group === 'quietHours' && item.key === 'quietHours.enabled')
      if (quietHoursToggle) quietHoursPayload.enabled = !!quietHoursToggle.enabled

      await updateAdminNotificationsConfig({
        ...rawConfig,
        channels: channelsPayload,
        schedule: schedulePayload,
        quietHours: quietHoursPayload,
      })

      setData({ channels: draftChannels, schedules: draftSchedules })
      setSaveMessage('Đã lưu cấu hình thành công.')
    } catch {
      setSaveMessage('Lưu cấu hình thất bại, vui lòng thử lại.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="panel notification-panel">
      <h2>{tx('Quản lý & cấu hình thông báo hệ thống', 'System Notification Configuration')}</h2>
      {loading ? <p>{tx('Đang tải cấu hình thông báo...', 'Loading notification config...')}</p> : null}
      {error ? <p className="error-text">{error}</p> : null}
      {saveMessage ? <p className={saveMessage.includes('thành công') ? 'success-text' : 'error-text'}>{saveMessage}</p> : null}
      {!loading && !error && data.channels.length === 0 && data.schedules.length === 0 ? (
        <p>Chưa có dữ liệu cấu hình thông báo từ API.</p>
      ) : null}

      {draftChannels.map((c) => (
        <div className="notify-row" key={c.key || c.name}>
          <div><strong>{c.name}</strong><span>{c.desc}</span></div>
          <button type="button" className={`toggle ${c.enabled ? 'on' : ''}`} onClick={() => toggleChannel(c.key)} aria-label={`Bật tắt ${c.name}`} />
        </div>
      ))}

      <div className="notify-list">
        {draftSchedules.map((s) => (
          <div className="notify-item" key={s.key || s.name}>
            <div><strong>{s.name}</strong><span>{s.desc}</span></div>
            {s.enabled == null ? (
              <span className="status low">Giá trị cấu hình</span>
            ) : (
              <button
                type="button"
                className={`status status-btn ${s.enabled ? 'good' : 'low'}`}
                onClick={() => toggleSchedule(s.key)}
              >
                {s.enabled ? 'Đang bật' : 'Đang tắt'}
              </button>
            )}
          </div>
        ))}
      </div>

      <button type="button" className="primary-btn" onClick={saveConfig} disabled={saving}>
        {saving ? tx('Đang lưu...', 'Saving...') : tx('Lưu cấu hình', 'Save Configuration')}
      </button>
    </section>
  )
}

function StaffDriversPage() {
  const [drivers, setDrivers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [rowActionLoading, setRowActionLoading] = useState({})

  const loadDrivers = async () => {
    setLoading(true)
    setError('')
    try {
      const rows = await getStaffPendingDrivers()
      setDrivers(rows)
    } catch {
      setError('Không tải được danh sách chờ duyệt driver')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadDrivers()
  }, [])

  const onApproveDriver = async (row, isApproved) => {
    const actionText = isApproved ? 'duyệt' : 'từ chối'
    if (!window.confirm(`Bạn có chắc muốn ${actionText} tài khoản ${row.fullName}?`)) return
    setError('')
    setSuccess('')
    let rejectionReason = ''
    if (!isApproved) {
      const input = window.prompt('Nhập lý do từ chối hồ sơ (bắt buộc):', 'Thiếu hồ sơ hợp lệ')
      if (input == null) return
      rejectionReason = String(input).trim()
      if (!rejectionReason) {
        setError('Vui lòng nhập lý do từ chối')
        return
      }
    }

    try {
      setRowActionLoading((s) => ({ ...s, [row.id]: true }))
      await setStaffDriverApproval(row.id, isApproved, rejectionReason, row.systemUserId)
      // Cập nhật tức thì để user thấy thay đổi ngay.
      setDrivers((prev) => prev.filter((d) => String(d.id) !== String(row.id)))
      setSuccess(isApproved ? 'Đã duyệt hồ sơ thành công.' : 'Đã từ chối hồ sơ thành công.')
      // Đồng bộ lại từ server trong nền.
      loadDrivers()
    } catch (e) {
      setError(e?.message || `Không thể ${actionText} tài khoản này`)
    } finally {
      setRowActionLoading((s) => ({ ...s, [row.id]: false }))
    }
  }

  const pendingCount = drivers.filter((d) => String(d.status || '').toLowerCase().includes('thiếu') || String(d.status || '').toLowerCase().includes('chờ')).length || drivers.length
  const approvedCount = drivers.filter((d) => String(d.status || '').toLowerCase().includes('đầy đủ')).length
  const rejectedCount = drivers.filter((d) => String(d.status || '').toLowerCase().includes('thiếu') || String(d.status || '').toLowerCase().includes('từ chối')).length
  const reviewingCount = Math.max(0, drivers.length - approvedCount - rejectedCount)

  return (
    <>
      <div className="page-header page-header-staff">
        <div>
          <h1 className="title">{tx('Kiểm duyệt tài khoản Driver', 'Driver Account Review')}</h1>
          <p className="page-subtitle">{tx('Theo dõi hồ sơ driver đang chờ xác minh và xử lý nhanh từng yêu cầu.', 'Review pending driver profiles and process requests quickly.')}</p>
        </div>
      </div>

      <section className="stats-grid review-stats-grid">
        <article className="stat-card panel review-stat-card pending-card">
          <p>Chờ duyệt</p>
          <strong>{pendingCount}</strong>
          <span className="down">Từ API pending/drivers</span>
        </article>
        <article className="stat-card panel review-stat-card approved-card">
          <p>Đã duyệt</p>
          <strong>{approvedCount}</strong>
          <span className="up">Theo trạng thái hồ sơ</span>
        </article>
        <article className="stat-card panel review-stat-card rejected-card">
          <p>Từ chối</p>
          <strong>{rejectedCount}</strong>
          <span className="down">Theo trạng thái hồ sơ</span>
        </article>
        <article className="stat-card panel review-stat-card reviewing-card">
          <p>Đang rà soát</p>
          <strong>{reviewingCount}</strong>
          <span className="low">Cần xác minh thêm</span>
        </article>
      </section>

      <section className="panel table-panel review-table-panel review-compact">
        <div className="panel-head review-panel-head">
          <div>
            <h3>{tx('Danh sách xét duyệt', 'Review Queue')}</h3>
            <p className="review-chart-subtitle">{tx('Bảng xử lý hồ sơ driver chờ duyệt với hành động nhanh.', 'Driver review queue with quick actions.')}</p>
          </div>
        </div>
        {loading ? <p>{tx('Đang tải dữ liệu...', 'Loading data...')}</p> : null}
        {error ? <p className="error-text">{error}</p> : null}
        {success ? <p className="success-text">{success}</p> : null}
        {!loading && !error && drivers.length === 0 ? <p className="empty-text">{tx('Chưa có dữ liệu từ API.', 'No data from API yet.')}</p> : null}
        <div className="simple-table review-table">
          <div className="simple-head review-head"><span>Driver</span><span>Giấy tờ</span><span>Ngày gửi</span><span>Hành động</span></div>
          {drivers.map((d) => {
            const isApproved = String(d.status || '').toLowerCase().includes('đầy đủ')
            return (
              <div className="simple-row review-row" key={d.id}>
                <span className="review-driver-cell">
                  <span className="review-avatar">{String(d.fullName || 'D')[0]}</span>
                  <span>{d.fullName}</span>
                </span>
                <span>
                  <i className={`review-badge ${isApproved ? 'ok' : 'wait'}`}>
                    {isApproved ? 'Đầy đủ' : d.status}
                  </i>
                </span>
                <span className="review-date-cell">{d.submittedAt}</span>
                <span className="account-actions review-actions">
                  <button
                    type="button"
                    className="action-btn review-approve-btn"
                    onClick={() => onApproveDriver(d, true)}
                    disabled={!!rowActionLoading[d.id]}
                  >
                    {rowActionLoading[d.id] ? 'Đang xử lý...' : 'Duyệt'}
                  </button>
                  <button
                    type="button"
                    className="action-btn ghost review-reject-btn"
                    onClick={() => onApproveDriver(d, false)}
                    disabled={!!rowActionLoading[d.id]}
                  >
                    Từ chối
                  </button>
                </span>
              </div>
            )
          })}
        </div>
      </section>
    </>
  )
}

function StaffComplaintsPage() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [selectedComplaintId, setSelectedComplaintId] = useState('')
  const [statusInput, setStatusInput] = useState('')
  const [responseInput, setResponseInput] = useState('')
  const [actionLoading, setActionLoading] = useState(false)
  const [actionError, setActionError] = useState('')

  const loadComplaints = async () => {
    setLoading(true)
    setError('')
    try {
      const data = await getStaffComplaints()
      setRows(Array.isArray(data) ? data : [])
    } catch {
      setError('Không tải được danh sách khiếu nại')
      setRows([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadComplaints()
  }, [])

  const selectRow = (r) => {
    setSelectedComplaintId(String(r?.id ?? ''))
    setStatusInput(String(r?.status ?? ''))
    setResponseInput('')
    setActionError('')
  }

  const onUpdateStatus = async () => {
    if (!selectedComplaintId) return
    if (!statusInput) return
    setActionLoading(true)
    setActionError('')
    try {
      await updateStaffComplaintStatus(selectedComplaintId, statusInput)
      await loadComplaints()
      setSelectedComplaintId('')
      setStatusInput('')
      setResponseInput('')
    } catch (e) {
      setActionError(String(e?.message || 'Không thể cập nhật trạng thái'))
    } finally {
      setActionLoading(false)
    }
  }

  const onSendResponse = async () => {
    if (!selectedComplaintId) return
    if (!responseInput) return
    setActionLoading(true)
    setActionError('')
    try {
      await sendStaffComplaintResponse(selectedComplaintId, responseInput)
      await loadComplaints()
      setSelectedComplaintId('')
      setStatusInput('')
      setResponseInput('')
    } catch (e) {
      setActionError(String(e?.message || 'Không thể gửi phản hồi'))
    } finally {
      setActionLoading(false)
    }
  }

  return (
    <>
      <h1 className="title">{tx('Xử lý khiếu nại', 'Complaint Handling')}</h1>
      <section className="stats-grid">
        <article className="stat-card panel"><p>Tổng ticket mở</p><strong>{rows.length}</strong><span className="down">Theo API complaints</span></article>
        <article className="stat-card panel"><p>Ưu tiên cao</p><strong>{rows.filter((r) => r.status === 'Đang xử lý').length}</strong><span className="down">Cần xử lý ngay</span></article>
        <article className="stat-card panel"><p>Đã đóng</p><strong>214</strong><span className="up">+ 22 tuần này</span></article>
        <article className="stat-card panel"><p>Quá hạn SLA</p><strong>5</strong><span className="low">Giảm 2 ticket</span></article>
      </section>
      <section className="panel table-panel">
        <h3>Hàng chờ khiếu nại</h3>
        {loading ? <p>{tx('Đang tải dữ liệu...', 'Loading data...')}</p> : null}
        {error ? <p className="error-text">{error}</p> : null}
        {!loading && !error && rows.length === 0 ? <p className="empty-text">{tx('Chưa có dữ liệu từ API.', 'No data from API yet.')}</p> : null}
        <div className="simple-table">
          <div className="simple-head"><span>Mã ticket</span><span>Người gửi</span><span>Loại</span><span>Trạng thái</span></div>
          {rows.map((r) => (
            <div
              className="simple-row"
              key={r.id}
              role="button"
              tabIndex={0}
              onClick={() => selectRow(r)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') selectRow(r)
              }}
              style={{
                cursor: 'pointer',
                background: selectedComplaintId && String(selectedComplaintId) === String(r?.id) ? '#f0f6ff' : undefined,
              }}
            >
              <span>{r.id}</span>
              <span>{r.sender}</span>
              <span>{r.type}</span>
              <span className="status low">{r.status}</span>
            </div>
          ))}
        </div>

        <div style={{ marginTop: 14 }}>
          <h3 style={{ margin: '0 0 10px', fontSize: 18 }}>{tx('Xử lý ticket', 'Handle ticket')}</h3>
          <div className="login-form clean" style={{ marginTop: 6 }}>
            <label>
              {tx('Complaint ID', 'Complaint ID')}
              <input type="text" value={selectedComplaintId} disabled />
            </label>
            <label>
              {tx('Trạng thái', 'Status')}
              <input type="text" value={statusInput} onChange={(e) => setStatusInput(e.target.value)} placeholder={tx('Ví dụ: Resolved', 'Example: Resolved')} />
            </label>
            <label>
              {tx('Phản hồi', 'Response')}
              <input
                type="text"
                value={responseInput}
                onChange={(e) => setResponseInput(e.target.value)}
                placeholder={tx('Nhập nội dung phản hồi...', 'Enter response...')}
              />
            </label>

            {actionError ? <p className="error-text">{actionError}</p> : null}

            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 6 }}>
              <button
                type="button"
                className="primary-btn"
                onClick={onUpdateStatus}
                disabled={actionLoading || !selectedComplaintId || !statusInput}
              >
                {actionLoading ? tx('Đang xử lý...', 'Processing...') : tx('Update status', 'Update status')}
              </button>
              <button
                type="button"
                className="primary-btn"
                onClick={onSendResponse}
                disabled={actionLoading || !selectedComplaintId || !responseInput}
                style={{ background: '#12b886' }}
              >
                {actionLoading ? tx('Đang xử lý...', 'Processing...') : tx('Send response', 'Send response')}
              </button>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}

function StaffIncidentsPage() {
  const [data, setData] = useState({ daily: [], levels: [] })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [pendingIncidents, setPendingIncidents] = useState([])
  const [pendingLoading, setPendingLoading] = useState(true)
  const [pendingError, setPendingError] = useState('')

  const [selectedIncidentId, setSelectedIncidentId] = useState('')
  const [resolutionNote, setResolutionNote] = useState('')
  const [resolveLoading, setResolveLoading] = useState(false)
  const [resolveError, setResolveError] = useState('')

  useEffect(() => {
    let mounted = true
    getStaffIncidents()
      .then((res) => {
        if (!mounted) return
        setData({
          daily: Array.isArray(res?.daily) ? res.daily : [],
          levels: Array.isArray(res?.levels) ? res.levels : [],
        })
      })
      .catch(() => {
        if (!mounted) return
        setError('Không tải được dữ liệu sự cố')
      })
      .finally(() => {
        if (!mounted) return
        setLoading(false)
      })
    return () => {
      mounted = false
    }
  }, [])

  useEffect(() => {
    let mounted = true
    setPendingLoading(true)
    setPendingError('')

    getPendingIncidentsForStaff()
      .then((res) => {
        if (!mounted) return
        const list = Array.isArray(res) ? res : []
        setPendingIncidents(list)
      })
      .catch(() => {
        if (!mounted) return
        setPendingError('Không tải được danh sách incident')
      })
      .finally(() => {
        if (!mounted) return
        setPendingLoading(false)
      })

    return () => {
      mounted = false
    }
  }, [])

  const onResolveSelectedIncident = async () => {
    if (!selectedIncidentId) return
    setResolveLoading(true)
    setResolveError('')

    try {
      await resolveIncident(selectedIncidentId, { status: 'Resolved', resolutionNote: String(resolutionNote || '') })

      // Reload dữ liệu để đảm bảo không còn hiện ở danh sách pending
      const [statsRes, listRes] = await Promise.allSettled([getStaffIncidents(), getPendingIncidentsForStaff()])

      if (statsRes.status === 'fulfilled') {
        const res = statsRes.value
        setData({
          daily: Array.isArray(res?.daily) ? res.daily : [],
          levels: Array.isArray(res?.levels) ? res.levels : [],
        })
      }

      if (listRes.status === 'fulfilled') {
        const list = listRes.value
        setPendingIncidents(Array.isArray(list) ? list : [])
      }

      setSelectedIncidentId('')
      setResolutionNote('')
    } catch (e) {
      setResolveError(String(e?.message || 'Không thể xử lý incident'))
    } finally {
      setResolveLoading(false)
    }
  }

  return (
    <>
      <h1 className="title">{tx('Sự cố chuyến đi', 'Trip Incidents')}</h1>
      <section className="page-grid">
        <article className="panel chart-panel">
          <div className="panel-head"><h2>{tx('Sự cố theo ngày', 'Incidents by Day')}</h2><button type="button">{tx('7 ngày', '7 days')} ▾</button></div>
          {loading ? <p>{tx('Đang tải dữ liệu...', 'Loading data...')}</p> : null}
          {error ? <p className="error-text">{error}</p> : null}
          {!loading && !error && data.daily.length === 0 ? <p className="empty-text">{tx('Chưa có dữ liệu từ API.', 'No data from API yet.')}</p> : null}
          <div className="bar-grid">{data.daily.map((v, i) => <div key={i} className="bar-item"><span style={{ height: `${v * 10}px` }} /><small>Day {i + 1}</small></div>)}</div>
        </article>
        <article className="panel table-panel">
          <h3>Mức độ</h3>
          {!loading && !error && data.levels.length === 0 ? <p className="empty-text">{tx('Chưa có dữ liệu từ API.', 'No data from API yet.')}</p> : null}
          <div className="list-grid">
            {data.levels.map((r) => <div key={r.name} className="list-row"><strong>{r.name}</strong><span>{r.value}</span></div>)}
          </div>

          <div style={{ marginTop: 16 }}>
            <h3 style={{ margin: '0 0 10px', fontSize: 18 }}>{tx('Xử lý incident', 'Incident handling')}</h3>

            {pendingLoading ? <p>{tx('Đang tải dữ liệu...', 'Loading data...')}</p> : null}
            {pendingError ? <p className="error-text">{pendingError}</p> : null}
            {!pendingLoading && !pendingError && pendingIncidents.length === 0 ? <p className="empty-text">{tx('Chưa có dữ liệu từ API.', 'No data from API yet.')}</p> : null}

            {!pendingLoading && !pendingError && pendingIncidents.length > 0 ? (
              <>
                <div className="simple-table">
                  <div className="simple-head"><span>Mã</span><span>Trip</span><span>Loại</span><span>Trạng thái</span></div>
                  {pendingIncidents.map((r) => (
                    <div
                      key={r.incidentId}
                      className="simple-row"
                      role="button"
                      tabIndex={0}
                      style={{
                        cursor: 'pointer',
                        background: selectedIncidentId && String(selectedIncidentId) === String(r.incidentId) ? '#f0f6ff' : undefined,
                      }}
                      onClick={() => {
                        setSelectedIncidentId(String(r.incidentId || ''))
                        setResolutionNote(String(r.resolutionNote || ''))
                        setResolveError('')
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          setSelectedIncidentId(String(r.incidentId || ''))
                          setResolutionNote(String(r.resolutionNote || ''))
                          setResolveError('')
                        }
                      }}
                    >
                      <span>{r.incidentId}</span>
                      <span>{r.tripId}</span>
                      <span>{r.incidentType}</span>
                      <span>{r.status}</span>
                    </div>
                  ))}
                </div>

                <div className="login-form clean" style={{ marginTop: 14 }}>
                  <label>
                    {tx('Incident ID', 'Incident ID')}
                    <input type="text" value={selectedIncidentId} disabled />
                  </label>
                  <label>
                    {tx('Ghi chú xử lý', 'Resolution note')}
                    <input
                      type="text"
                      value={resolutionNote}
                      onChange={(e) => setResolutionNote(e.target.value)}
                      placeholder={tx('Nhập ghi chú...', 'Enter note...')}
                    />
                  </label>
                  {resolveError ? <p className="error-text">{resolveError}</p> : null}
                  <button
                    type="button"
                    className="primary-btn"
                    onClick={onResolveSelectedIncident}
                    disabled={resolveLoading || !selectedIncidentId}
                  >
                    {resolveLoading ? tx('Đang xử lý...', 'Processing...') : tx('Resolve', 'Resolve')}
                  </button>
                </div>
              </>
            ) : null}
          </div>
        </article>
      </section>
    </>
  )
}

function StaffCompensationPage() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')
  const [reason, setReason] = useState('')
  const [rowActionLoading, setRowActionLoading] = useState({})

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const res = await getStaffCompensations()
      setRows(Array.isArray(res) ? res : [])
    } catch {
      setError('Không tải được đề xuất bồi thường')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const onDecide = async (row, decision) => {
    if (!row?.id) return
    if (decision === 'Rejected' && !String(reason || '').trim()) {
      const ok = window.confirm('Bạn đang từ chối, nhưng chưa có lý do. Vẫn tiếp tục?')
      if (!ok) return
    }

    if (!window.confirm(`Bạn có chắc muốn ${decision === 'Approved' ? 'duyệt' : 'từ chối'} vụ việc ${row.id}?`)) return

    setActionError('')
    setRowActionLoading((s) => ({ ...s, [row.id]: true }))

    try {
      const pickedReason = decision === 'Rejected' ? String(reason || '') : ''
      await decideStaffCompensation(row.id, decision, pickedReason)
      setReason('')
      await load()
    } catch (e) {
      setActionError(String(e?.message || 'Không thể xử lý bồi thường'))
    } finally {
      setRowActionLoading((s) => ({ ...s, [row.id]: false }))
    }
  }

  return (
    <>
      <h1 className="title">{tx('Quyết định bồi thường', 'Compensation Decisions')}</h1>
      <section className="panel table-panel">
        <h3>Đề xuất bồi thường</h3>
        {loading ? <p>{tx('Đang tải dữ liệu...', 'Loading data...')}</p> : null}
        {error ? <p className="error-text">{error}</p> : null}
        {!loading && !error && rows.length === 0 ? <p className="empty-text">{tx('Chưa có dữ liệu từ API.', 'No data from API yet.')}</p> : null}
        <div className="simple-table">
          <div className="simple-head"><span>Mã vụ việc</span><span>Hình thức</span><span>Giá trị</span><span>Phê duyệt</span></div>
          {rows.map((r) => (
            <div className="simple-row" key={r.id}>
              <span>{r.id}</span>
              <span>{r.type}</span>
              <span>{r.value}</span>
              <span className="account-actions">
                <button
                  type="button"
                  className="action-btn"
                  onClick={() => onDecide(r, 'Approved')}
                  disabled={!!rowActionLoading[r.id]}
                >
                  {rowActionLoading[r.id] ? tx('Đang...', 'Processing...') : tx('Duyệt', 'Approve')}
                </button>
                <button
                  type="button"
                  className="action-btn ghost"
                  onClick={() => onDecide(r, 'Rejected')}
                  disabled={!!rowActionLoading[r.id]}
                >
                  {rowActionLoading[r.id] ? tx('Đang...', 'Processing...') : tx('Từ chối', 'Reject')}
                </button>
              </span>
            </div>
          ))}
        </div>

        <div className="login-form clean" style={{ marginTop: 14 }}>
          <label>
            {tx('Lý do từ chối (tuỳ chọn)', 'Rejection reason (optional)')}
            <input type="text" value={reason} onChange={(e) => setReason(e.target.value)} placeholder={tx('Nhập lý do...', 'Enter reason...')} />
          </label>
          {actionError ? <p className="error-text">{actionError}</p> : null}
        </div>
      </section>
    </>
  )
}

function StaffViolationsPage() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let mounted = true
    getStaffViolations()
      .then((res) => {
        if (!mounted) return
        setRows(res)
      })
      .catch(() => {
        if (!mounted) return
        setError('Không tải được danh sách vi phạm')
      })
      .finally(() => {
        if (!mounted) return
        setLoading(false)
      })
    return () => {
      mounted = false
    }
  }, [])

  return (
    <>
      <h1 className="title">{tx('Theo dõi vi phạm quy định', 'Violation Monitoring')}</h1>
      <section className="panel table-panel">
        <h3>{tx('Danh sách vi phạm', 'Violation List')}</h3>
        {loading ? <p>{tx('Đang tải dữ liệu...', 'Loading data...')}</p> : null}
        {error ? <p className="error-text">{error}</p> : null}
        {!loading && !error && rows.length === 0 ? <p className="empty-text">{tx('Chưa có dữ liệu từ API.', 'No data from API yet.')}</p> : null}
        <div className="simple-table">
          <div className="simple-head"><span>Tài khoản</span><span>Loại vi phạm</span><span>Số lần</span><span>Xử lý</span></div>
          {rows.map((r) => (
            <div className="simple-row" key={r.account}><span>{r.account}</span><span>{r.type}</span><span>{r.count}</span><span className="status low">{r.action}</span></div>
          ))}
        </div>
      </section>
    </>
  )
}

function StaffSupportPage() {
  const [data, setData] = useState({ incidents: [], channels: [] })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let mounted = true
    getStaffSupport()
      .then((res) => {
        if (!mounted) return
        setData(res)
      })
      .catch(() => {
        if (!mounted) return
        setError('Không tải được dữ liệu hỗ trợ hệ thống')
      })
      .finally(() => {
        if (!mounted) return
        setLoading(false)
      })
    return () => {
      mounted = false
    }
  }, [])

  return (
    <>
      <h1 className="title">{tx('Hỗ trợ khi sự cố hệ thống', 'System Incident Support')}</h1>
      <section className="page-grid">
        <article className="panel notification-panel">
          <h2>{tx('Sự cố đang mở', 'Open Incidents')}</h2>
          {loading ? <p>{tx('Đang tải dữ liệu...', 'Loading data...')}</p> : null}
          {error ? <p className="error-text">{error}</p> : null}
          {!loading && !error && data.incidents.length === 0 ? <p className="empty-text">{tx('Chưa có dữ liệu từ API.', 'No data from API yet.')}</p> : null}
          <div className="notify-list">
            {data.incidents.map((r) => (
              <div className="notify-item" key={r.name}><div><strong>{r.name}</strong><span>{r.desc}</span></div><span className={`status ${r.status === 'Đã khắc phục' ? 'good' : 'low'}`}>{r.status}</span></div>
            ))}
          </div>
        </article>
        <article className="panel notification-panel">
          <h2>{tx('Kênh phản hồi', 'Support Channels')}</h2>
          {!loading && !error && data.channels.length === 0 ? <p className="empty-text">{tx('Chưa có dữ liệu từ API.', 'No data from API yet.')}</p> : null}
          {data.channels.map((c) => (
            <div className="notify-row" key={c.name}><div><strong>{c.name}</strong><span>{c.desc}</span></div><div className={`toggle ${c.enabled ? 'on' : ''}`} /></div>
          ))}
        </article>
      </section>
    </>
  )
}

function StaffWithdrawPage() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let mounted = true
    getStaffPendingWithdraws()
      .then((res) => {
        if (!mounted) return
        setRows(res)
      })
      .catch(() => {
        if (!mounted) return
        setError('Không tải được danh sách rút tiền')
      })
      .finally(() => {
        if (!mounted) return
        setLoading(false)
      })
    return () => {
      mounted = false
    }
  }, [])

  return (
    <>
      <h1 className="title">{tx('Xử lí rút tiền ngoài hệ thống', 'Manual Withdraw Processing')}</h1>
      <section className="stats-grid">
        <article className="stat-card panel"><p>Yêu cầu chờ duyệt</p><strong>{rows.filter((r) => r.status === 'Chờ duyệt').length}</strong><span className="down">Từ API pending/withdraws</span></article>
        <article className="stat-card panel"><p>Đã duyệt</p><strong>{rows.filter((r) => r.status === 'Đã duyệt').length}</strong><span className="up">Theo dữ liệu hiện có</span></article>
        <article className="stat-card panel"><p>Từ chối</p><strong>{rows.filter((r) => r.status === 'Từ chối').length}</strong><span className="down">Theo dữ liệu hiện có</span></article>
        <article className="stat-card panel"><p>Tổng tiền chờ xử lý</p><strong>{(rows.filter((r) => r.status === 'Chờ duyệt').reduce((acc, cur) => acc + cur.amount, 0) / 1000000).toFixed(1)}M</strong><span className="low">VNĐ</span></article>
      </section>
      <section className="panel table-panel">
        <h3>{tx('Danh sách yêu cầu rút tiền', 'Withdraw Request List')}</h3>
        {loading ? <p>{tx('Đang tải dữ liệu...', 'Loading data...')}</p> : null}
        {error ? <p className="error-text">{error}</p> : null}
        {!loading && !error && rows.length === 0 ? <p className="empty-text">{tx('Chưa có dữ liệu từ API.', 'No data from API yet.')}</p> : null}
        <div className="simple-table">
          <div className="simple-head"><span>Mã lệnh</span><span>Driver</span><span>Số tiền</span><span>Trạng thái</span></div>
          {rows.map((r) => (
            <div className="simple-row" key={r.id}><span>{r.id}</span><span>{r.driver}</span><span>{r.amount.toLocaleString('vi-VN')}đ</span><span className={`status ${r.status === 'Đã duyệt' ? 'good' : 'low'}`}>{r.status}</span></div>
          ))}
        </div>
      </section>
    </>
  )
}

export default App
