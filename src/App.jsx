import React, { useState, useEffect, useCallback } from 'react'
import { supabase } from './supabaseClient'
import Header from './components/header'
import Sidebar from './components/Sidebar'
import LoginForm from './components/LoginForm'
import CompanyManagement from './components/CompanyManagement'
import PartManagement from './components/parts/PartManagement'
import EstimateForm from './components/EstimateForm'
import ServiceManagement from './components/ServiceManagement'
import UserManagement from './components/UserManagement'
import DeliveryHistory from './components/DeliveryHistory'
import EngineerCalendar from './components/EngineerCalendar'
import PurchaseRequest from './components/PurchaseRequest'
import MobileCompanyView from './components/mobile/MobileCompanyView'
import InventoryLedgerTab from './components/parts/InventoryLedgerTab'
import WorkOrderBoard from './components/WorkOrderBoard'
import TroubleShooting from './components/TroubleShooting'
import Workbook from './components/workbook'

const POLL_INTERVAL_MS = 5000

export default function App() {
  const [user, setUser] = useState(null)
  const [currentMenu, setCurrentMenu] = useState('calendar')
  const [partsList, setPartsList] = useState([])
  const [purchaseAlerts, setPurchaseAlerts] = useState([])
  const [unreadWorkOrderCount, setUnreadWorkOrderCount] = useState(0)
  const [initialWorkOrderId, setInitialWorkOrderId] = useState(null)

  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768)
  const [mobileSubView, setMobileSubView] = useState('calendar')
  const [initialCompanySearch, setInitialCompanySearch] = useState('')
  const [companies, setCompanies] = useState([])
  const [allHistories, setAllHistories] = useState([])

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth <= 768)
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  const fetchParts = useCallback(async () => {
    const { data } = await supabase.from('parts').select('*').order('created_at', { ascending: false })
    setPartsList(data || [])
  }, [])

  const fetchCompanies = useCallback(async () => {
    const { data } = await supabase.from('companies').select('*').order('created_at', { ascending: false })
    setCompanies(data || [])
  }, [])

  const fetchAllServiceHistories = useCallback(async () => {
    const { data } = await supabase.from('service_history').select('*').order('created_at', { ascending: false })
    setAllHistories(data || [])
  }, [])

  const fetchPurchaseAlerts = useCallback(async () => {
    try {
      const { data: reqData } = await supabase
        .from('purchase_requests')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(5)
      if (!reqData || reqData.length === 0) {
        setPurchaseAlerts([])
        return
      }
      const reqIds = reqData.map((r) => r.id)
      const { data: itemData } = await supabase
        .from('purchase_request_items')
        .select('*')
        .in('request_id', reqIds)
      const combined = reqData.map((req) => ({
        ...req,
        items: (itemData || []).filter((item) => item.request_id === req.id)
      }))
      setPurchaseAlerts(combined)
    } catch (err) {
      console.error('헤더 알림 조회 오류:', err)
    }
  }, [])

  const fetchUnreadWorkOrderCount = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('work_orders')
        .select('id, status')
        .eq('status', '미확인')

      if (error) {
        console.error('미확인 업무지시서 수 조회 오류:', error)
        return
      }
      setUnreadWorkOrderCount(Array.isArray(data) ? data.length : 0)
    } catch (err) {
      console.error('미확인 업무지시서 수 조회 예외:', err)
    }
  }, [])

  const checkUserSession = useCallback(async () => {
    const savedUser = localStorage.getItem('mace_desk_user')
    if (savedUser) {
      let parsedUser = JSON.parse(savedUser)
      if (parsedUser?.id || parsedUser?.username) {
        try {
          let query = supabase.from('profiles').select('*')
          if (parsedUser.id) query = query.eq('id', parsedUser.id)
          else query = query.eq('username', parsedUser.username)

          const { data: profileData } = await query.single()
          if (profileData) {
            parsedUser = { ...parsedUser, ...profileData }
            localStorage.setItem('mace_desk_user', JSON.stringify(parsedUser))
          }
        } catch (e) {
          console.error('프로필 보정 조회 실패:', e)
        }
      }
      setUser(parsedUser)
    }
  }, [])

  useEffect(() => {
    checkUserSession()
    fetchParts()
    fetchPurchaseAlerts()
    fetchUnreadWorkOrderCount()
    fetchCompanies()
    fetchAllServiceHistories()

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchUnreadWorkOrderCount()
        fetchPurchaseAlerts()
      }
    }, POLL_INTERVAL_MS)

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        fetchUnreadWorkOrderCount()
        fetchPurchaseAlerts()
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityOrFocus)
    window.addEventListener('focus', handleVisibilityOrFocus)

    return () => {
      window.clearInterval(intervalId)
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus)
      window.removeEventListener('focus', handleVisibilityOrFocus)
    }
  }, [
    checkUserSession,
    fetchParts,
    fetchPurchaseAlerts,
    fetchUnreadWorkOrderCount,
    fetchCompanies,
    fetchAllServiceHistories
  ])

  const handleLoginSuccess = async (loggedInUser) => {
    let finalUser = loggedInUser
    try {
      let query = supabase.from('profiles').select('*')
      if (loggedInUser.id) query = query.eq('id', loggedInUser.id)
      else if (loggedInUser.username) query = query.eq('username', loggedInUser.username)

      const { data: profileData } = await query.single()
      if (profileData) {
        finalUser = { ...loggedInUser, ...profileData }
      }
    } catch (e) {
      console.error('로그인 후 프로필 연동 실패:', e)
    }

    setUser(finalUser)
    localStorage.setItem('mace_desk_user', JSON.stringify(finalUser))
    fetchPurchaseAlerts()
    fetchUnreadWorkOrderCount()
  }

  const handleLogout = () => {
    localStorage.removeItem('mace_desk_user')
    setUser(null)
  }

  const handleNavigateWorkOrders = (order) => {
    setInitialWorkOrderId(order?.id || null)
    setCurrentMenu('work_orders')
    fetchUnreadWorkOrderCount()
  }

  if (!user) {
    return <LoginForm onLoginSuccess={handleLoginSuccess} />
  }

  const isAdmin = user.role === 'admin' || user.username === 'bae'
  const userRole = user.role || 'user'

  if (isMobile) {
    return (
      <div
        style={{
          maxWidth: '440px',
          width: '100%',
          margin: '0 auto',
          minHeight: '100vh',
          backgroundColor: '#F1F5F9',
          display: 'flex',
          flexDirection: 'column',
          boxSizing: 'border-box',
          overflowX: 'hidden'
        }}
      >
        <Header
          user={user}
          onLogout={handleLogout}
          purchaseAlerts={purchaseAlerts}
          unreadWorkOrderCount={unreadWorkOrderCount}
          onNavigatePurchase={() => setCurrentMenu('purchase_request')}
          onNavigateDeliveryHistory={() => setCurrentMenu('delivery_history')}
          onNavigateWorkOrders={handleNavigateWorkOrders}
          isMobileView={true}
        />

        <div
          style={{
            display: 'flex',
            backgroundColor: '#fff',
            borderBottom: '1px solid #E2E8F0',
            padding: '8px 12px',
            gap: '8px'
          }}
        >
          <button
            onClick={() => {
              setInitialCompanySearch('')
              setMobileSubView('calendar')
            }}
            style={{
              flex: 1,
              padding: '8px',
              borderRadius: '8px',
              border: 'none',
              backgroundColor: mobileSubView === 'calendar' ? '#2563EB' : '#F1F5F9',
              color: mobileSubView === 'calendar' ? '#fff' : '#475569',
              fontWeight: '700',
              fontSize: '13px',
              cursor: 'pointer'
            }}
          >
            📅 출장 캘린더
          </button>
          <button
            onClick={() => setMobileSubView('companies')}
            style={{
              flex: 1,
              padding: '8px',
              borderRadius: '8px',
              border: 'none',
              backgroundColor: mobileSubView === 'companies' ? '#2563EB' : '#F1F5F9',
              color: mobileSubView === 'companies' ? '#fff' : '#475569',
              fontWeight: '700',
              fontSize: '13px',
              cursor: 'pointer'
            }}
          >
            🏢 전체 업체 관리
          </button>
          <button
            onClick={() => setMobileSubView('troubleshooting')}
            style={{
              flex: 1,
              padding: '8px',
              borderRadius: '8px',
              border: 'none',
              backgroundColor: mobileSubView === 'troubleshooting' ? '#2563EB' : '#F1F5F9',
              color: mobileSubView === 'troubleshooting' ? '#fff' : '#475569',
              fontWeight: '700',
              fontSize: '13px',
              cursor: 'pointer'
            }}
          >
            🛠️ 매뉴얼
          </button>
        </div>

        <div style={{ flex: 1, padding: '12px', boxSizing: 'border-box' }}>
          {mobileSubView === 'calendar' ? (
            <EngineerCalendar
              user={user}
              isMobileView={true}
              companies={companies}
              onNavigateToCompany={(companyName) => {
                setInitialCompanySearch(companyName)
                setMobileSubView('companies')
              }}
            />
          ) : mobileSubView === 'troubleshooting' ? (
            <TroubleShooting user={user} isMobileView={true} />
          ) : (
            <MobileCompanyView
              user={user}
              companies={companies}
              allHistories={allHistories}
              partsList={partsList}
              initialSearchTerm={initialCompanySearch}
              onRefreshData={() => {
                fetchCompanies()
                fetchAllServiceHistories()
                fetchParts()
              }}
              onBackToCalendar={() => {
                setInitialCompanySearch('')
                setMobileSubView('calendar')
              }}
            />
          )}
        </div>
      </div>
    )
  }

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100vh',
        backgroundColor: '#F1F5F9',
        fontFamily: '-apple-system, sans-serif',
        overflow: 'hidden'
      }}
    >
      <Header
        user={user}
        onLogout={handleLogout}
        purchaseAlerts={purchaseAlerts}
        unreadWorkOrderCount={unreadWorkOrderCount}
        onNavigatePurchase={() => setCurrentMenu('purchase_request')}
        onNavigateDeliveryHistory={() => setCurrentMenu('delivery_history')}
        onNavigateWorkOrders={handleNavigateWorkOrders}
      />
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        <Sidebar
          currentMenu={currentMenu}
          setCurrentMenu={setCurrentMenu}
          isAdmin={isAdmin}
          userRole={userRole}
        />
        <main style={{ flex: 1, padding: '24px', overflowY: 'auto', boxSizing: 'border-box' }}>
          {currentMenu === 'calendar' && <EngineerCalendar user={user} isMobileView={false} />}
          {currentMenu === 'work_orders' && (
            <WorkOrderBoard
              user={user}
              isAdmin={isAdmin}
              initialSelectedOrderId={initialWorkOrderId}
              onClearInitialOrderId={() => setInitialWorkOrderId(null)}
              onWorkOrdersChanged={fetchUnreadWorkOrderCount}
            />
          )}
          {currentMenu === 'companies' && <CompanyManagement partsList={partsList} user={user} />}
          {currentMenu === 'parts' && <PartManagement user={user} />}
          {currentMenu === 'estimate' && <EstimateForm user={user} />}
          {currentMenu === 'service_management' && <ServiceManagement user={user} />}
          {currentMenu === 'troubleshooting' && <TroubleShooting user={user} isMobileView={false} />}
          {currentMenu === 'workbook' && <Workbook user={user} />}
          {currentMenu === 'delivery_history' && <DeliveryHistory partsList={partsList} user={user} />}
          {currentMenu === 'users' && isAdmin && <UserManagement />}
          {currentMenu === 'purchase_request' && (
            <PurchaseRequest
              user={user}
              isAdmin={isAdmin}
              onUpdateRequests={fetchPurchaseAlerts}
            />
          )}
          {currentMenu === 'stock_closing' && (isAdmin || userRole === 'manager') && (
            <InventoryLedgerTab partsList={partsList} refreshParts={fetchParts} />
          )}
        </main>
      </div>
    </div>
  )
}