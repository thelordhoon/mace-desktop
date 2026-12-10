import React, { useState, useEffect, useCallback } from 'react'
import { supabase } from '../supabaseClient'
import { Bell, PackageCheck, ClipboardList, Phone, Pencil, Plus, Trash2, X, Check } from 'lucide-react'

const ACK_CONTROLLER_USER = '이현희'
const POLL_INTERVAL_MS = 5000
const CONTACTS_TABLE = 'internal_contacts'

const EMPTY_DRAFT = {
  department: '',
  name: '',
  phone: '',
  ext: '',
  email: ''
}

export default function Header({
  user,
  onLogout,
  purchaseAlerts = [],
  unreadWorkOrderCount,
  onNavigatePurchase,
  onNavigateDeliveryHistory,
  onNavigateWorkOrders,
  isMobileView = false
}) {
  const [deliveryAlert, setDeliveryAlert] = useState(null)
  const [workOrderCount, setWorkOrderCount] = useState(
    typeof unreadWorkOrderCount === 'number' ? unreadWorkOrderCount : 0
  )
  const [unreceivedPurchaseCount, setUnreceivedPurchaseCount] = useState(null)

  const [isDirectoryOpen, setIsDirectoryOpen] = useState(false)
  const [contacts, setContacts] = useState([])
  const [contactsLoading, setContactsLoading] = useState(false)
  const [isSavingContact, setIsSavingContact] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [editingId, setEditingId] = useState(null)
  const [editDraft, setEditDraft] = useState(EMPTY_DRAFT)

  useEffect(() => {
    if (typeof unreadWorkOrderCount === 'number') {
      setWorkOrderCount(unreadWorkOrderCount)
    }
  }, [unreadWorkOrderCount])

  const fetchContacts = useCallback(async () => {
    setContactsLoading(true)
    try {
      const { data, error } = await supabase
        .from(CONTACTS_TABLE)
        .select('id, department, name, phone, ext, email, sort_order, created_at')
        .order('sort_order', { ascending: true })
        .order('id', { ascending: true })

      if (error) {
        console.error('사내 연락처 조회 실패:', error)
        return
      }

      setContacts(Array.isArray(data) ? data : [])
    } catch (err) {
      console.error('사내 연락처 조회 중 오류:', err)
    } finally {
      setContactsLoading(false)
    }
  }, [])

  useEffect(() => {
    if (isDirectoryOpen) {
      fetchContacts()
    }
  }, [isDirectoryOpen, fetchContacts])

  const refreshPurchaseAlerts = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('purchase_requests')
        .select('id, status')
        .neq('status', 'received')

      if (!error) {
        setUnreceivedPurchaseCount(Array.isArray(data) ? data.length : 0)
      } else {
        console.error('구매요청 알림 집계 실패:', error)
      }
    } catch (err) {
      console.error('구매요청 알림 집계 중 오류:', err)
    }
  }, [])

  const refreshWorkOrderAlerts = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('work_orders')
        .select('id, status')
        .eq('status', '미확인')

      if (!error) {
        setWorkOrderCount(Array.isArray(data) ? data.length : 0)
      }
    } catch (err) {
      console.error('업무지시서 알림 집계 실패:', err)
    }
  }, [])

  const refreshDeliveryAlert = useCallback(async () => {
    try {
      const { data: stateRow, error: stateError } = await supabase
        .from('delivery_alert_state')
        .select('acked_at')
        .eq('id', 1)
        .maybeSingle()

      if (stateError) {
        console.error('delivery_alert_state 조회 실패:', stateError)
      }

      const ackedAt = stateRow?.acked_at ? new Date(stateRow.acked_at) : null

      const [{ data: dhRows, error: dhError }, { data: pmRows, error: pmError }] =
        await Promise.all([
          supabase
            .from('delivery_history')
            .select('id, created_at, date')
            .order('created_at', { ascending: false })
            .limit(50),
          supabase
            .from('printer_movements')
            .select('id, moved_at')
            .order('moved_at', { ascending: false })
            .limit(50)
        ])

      if (dhError) {
        console.error('delivery_history 알림 조회 실패:', dhError)
      }
      if (pmError) {
        console.error('printer_movements 알림 조회 실패:', pmError)
      }

      const newItems = []
      for (const row of dhRows || []) {
        const t = row.created_at ? new Date(row.created_at) : null
        if (t && !Number.isNaN(t.getTime()) && (!ackedAt || t > ackedAt)) {
          newItems.push({
            source: 'dh',
            id: row.id,
            time: t,
            dateStr: row.date
          })
        }
      }
      for (const row of pmRows || []) {
        const t = row.moved_at ? new Date(row.moved_at) : null
        if (t && !Number.isNaN(t.getTime()) && (!ackedAt || t > ackedAt)) {
          newItems.push({
            source: 'pm',
            id: row.id,
            time: t,
            dateStr: null
          })
        }
      }

      if (newItems.length === 0) {
        setDeliveryAlert(null)
        return
      }

      newItems.sort((a, b) => b.time - a.time)
      const latest = newItems[0]
      let labelDate = ''
      if (latest.dateStr && /^\d{4}-\d{2}-\d{2}/.test(String(latest.dateStr))) {
        const [, m, d] = String(latest.dateStr).slice(0, 10).split('-')
        labelDate = `${Number(m)}월${Number(d)}일기준`
      } else {
        const kst = new Date(latest.time.getTime() + 9 * 3600 * 1000)
        labelDate = `${kst.getUTCMonth() + 1}월${kst.getUTCDate()}일기준`
      }

      setDeliveryAlert({
        count: newItems.length,
        labelDate,
        latestAt: latest.time.toISOString()
      })
    } catch (err) {
      console.error('입출고 알림 집계 실패:', err)
    }
  }, [])

  const syncAllAlerts = useCallback(() => {
    refreshPurchaseAlerts()
    refreshDeliveryAlert()
    refreshWorkOrderAlerts()
  }, [refreshPurchaseAlerts, refreshDeliveryAlert, refreshWorkOrderAlerts])

  useEffect(() => {
    syncAllAlerts()

    const channel = supabase
      .channel('header-all-alerts-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'purchase_requests' },
        refreshPurchaseAlerts
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'delivery_history' },
        refreshDeliveryAlert
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'printer_movements' },
        refreshDeliveryAlert
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'delivery_alert_state' },
        refreshDeliveryAlert
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'work_orders' },
        refreshWorkOrderAlerts
      )
      .subscribe()

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        syncAllAlerts()
      }
    }, POLL_INTERVAL_MS)

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        syncAllAlerts()
      }
    }

    const handleWindowFocus = () => {
      syncAllAlerts()
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    window.addEventListener('focus', handleWindowFocus)

    return () => {
      window.clearInterval(intervalId)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      window.removeEventListener('focus', handleWindowFocus)
      supabase.removeChannel(channel)
    }
  }, [syncAllAlerts, refreshPurchaseAlerts, refreshDeliveryAlert, refreshWorkOrderAlerts])

  const handleDeliveryBannerClick = async () => {
    const currentName = String(
      user?.full_name || user?.name || user?.author || user?.username || ''
    ).trim()
    const isAckController = currentName.includes(ACK_CONTROLLER_USER)

    if (deliveryAlert && isAckController) {
      const ackTimestamp = deliveryAlert.latestAt || new Date().toISOString()
      const nowTimestamp = new Date().toISOString()
      try {
        let { error } = await supabase
          .from('delivery_alert_state')
          .upsert(
            {
              id: 1,
              acked_at: ackTimestamp,
              updated_by: currentName || ACK_CONTROLLER_USER,
              updated_at: nowTimestamp
            },
            { onConflict: 'id' }
          )

        if (error && String(error.message || '').includes('updated_by')) {
          const fallback = await supabase
            .from('delivery_alert_state')
            .upsert(
              {
                id: 1,
                acked_at: ackTimestamp,
                acked_by: currentName || ACK_CONTROLLER_USER,
                updated_at: nowTimestamp
              },
              { onConflict: 'id' }
            )
          error = fallback.error
        }

        if (error) {
          console.error('입출고 알림 확인 처리 DB 반영 실패:', error)
          window.alert(`알림 해제 저장 실패: ${error.message}`)
          return
        }

        setDeliveryAlert(null)
      } catch (err) {
        console.error('입출고 알림 확인 처리 실패:', err)
        window.alert(`알림 해제 중 오류: ${err?.message || err}`)
        return
      }
    }
    if (typeof onNavigateDeliveryHistory === 'function') {
      onNavigateDeliveryHistory()
    }
  }
  
  const handleWorkOrderBannerClick = () => {
    refreshWorkOrderAlerts()
    if (typeof onNavigateWorkOrders === 'function') {
      onNavigateWorkOrders(null)
    } else {
      console.warn('[header.jsx] onNavigateWorkOrders prop이 전달되지 않았습니다.')
    }
  }

  const startEditContact = (item) => {
    setEditingId(item.id)
    setEditDraft({
      department: item.department || '',
      name: item.name || '',
      phone: item.phone || '',
      ext: item.ext || '',
      email: item.email || ''
    })
  }

  const cancelEditContact = () => {
    setContacts((prev) => prev.filter((row) => !(row.id === editingId && row._isNew)))
    setEditingId(null)
    setEditDraft(EMPTY_DRAFT)
  }

  const saveEditContact = async (item) => {
    const trimmedDept = editDraft.department.trim()
    const trimmedName = editDraft.name.trim()
    const trimmedPhone = editDraft.phone.trim()
    const trimmedExt = editDraft.ext.trim()
    const trimmedEmail = editDraft.email.trim()

    if (!trimmedDept && !trimmedName && !trimmedPhone && !trimmedExt && !trimmedEmail) {
      window.alert('입력된 내용이 없습니다.')
      return
    }

    setIsSavingContact(true)
    try {
      const payload = {
        department: trimmedDept,
        name: trimmedName,
        phone: trimmedPhone,
        ext: trimmedExt,
        email: trimmedEmail,
        updated_at: new Date().toISOString()
      }

      if (item._isNew) {
        const maxOrder = contacts.reduce(
          (max, row) => (typeof row.sort_order === 'number' && row.sort_order > max ? row.sort_order : max),
          0
        )
        const { data, error } = await supabase
          .from(CONTACTS_TABLE)
          .insert([{ ...payload, sort_order: maxOrder + 10 }])
          .select('id, department, name, phone, ext, email, sort_order, created_at')
          .single()

        if (error) {
          console.error('사내 연락처 추가 실패:', error)
          window.alert('연락처 추가에 실패했습니다.')
          return
        }

        setContacts((prev) => prev.map((row) => (row.id === item.id ? data : row)))
      } else {
        const { data, error } = await supabase
          .from(CONTACTS_TABLE)
          .update(payload)
          .eq('id', item.id)
          .select('id, department, name, phone, ext, email, sort_order, created_at')
          .single()

        if (error) {
          console.error('사내 연락처 수정 실패:', error)
          window.alert('연락처 수정에 실패했습니다.')
          return
        }

        setContacts((prev) => prev.map((row) => (row.id === item.id ? data : row)))
      }

      setEditingId(null)
      setEditDraft(EMPTY_DRAFT)
    } catch (err) {
      console.error('사내 연락처 저장 중 오류:', err)
      window.alert('연락처 저장 중 오류가 발생했습니다.')
    } finally {
      setIsSavingContact(false)
    }
  }

  const addNewContact = () => {
    if (isSavingContact) return
    const tempId = `temp-${Date.now()}`
    const newRow = {
      id: tempId,
      department: '',
      name: '',
      phone: '',
      ext: '',
      email: '',
      _isNew: true
    }
    setContacts((prev) => [newRow, ...prev])
    setEditingId(tempId)
    setEditDraft(EMPTY_DRAFT)
  }

  const deleteContact = async (item) => {
    if (isSavingContact) return
    if (item._isNew) {
      setContacts((prev) => prev.filter((row) => row.id !== item.id))
      if (editingId === item.id) {
        setEditingId(null)
        setEditDraft(EMPTY_DRAFT)
      }
      return
    }

    const label = item.name || item.department || '해당 항목'
    if (!window.confirm(`'${label}' 연락처를 삭제할까요?`)) return

    setIsSavingContact(true)
    try {
      const { error } = await supabase.from(CONTACTS_TABLE).delete().eq('id', item.id)
      if (error) {
        console.error('사내 연락처 삭제 실패:', error)
        window.alert('연락처 삭제에 실패했습니다.')
        return
      }
      if (editingId === item.id) {
        setEditingId(null)
        setEditDraft(EMPTY_DRAFT)
      }
      setContacts((prev) => prev.filter((row) => row.id !== item.id))
    } catch (err) {
      console.error('사내 연락처 삭제 중 오류:', err)
      window.alert('연락처 삭제 중 오류가 발생했습니다.')
    } finally {
      setIsSavingContact(false)
    }
  }

  const closeDirectoryModal = () => {
    if (editingId) {
      cancelEditContact()
    }
    setSearchQuery('')
    setIsDirectoryOpen(false)
  }

  const normalizedQuery = searchQuery.trim().toLowerCase()
  const filteredContacts = normalizedQuery
    ? contacts.filter((item) =>
        [item.department, item.name, item.phone, item.ext, item.email].some((val) =>
          String(val || '').toLowerCase().includes(normalizedQuery)
        )
      )
    : contacts

  const displayUserName = user?.full_name || user?.name || user?.author || user?.username || ''
  const propPurchaseCount = Array.isArray(purchaseAlerts)
    ? purchaseAlerts.filter((item) => item?.status !== 'received').length
    : 0
  const effectivePurchaseCount =
    typeof unreceivedPurchaseCount === 'number' ? unreceivedPurchaseCount : propPurchaseCount
  const hasPurchaseAlert = effectivePurchaseCount > 0
  const hasDeliveryAlert = Boolean(deliveryAlert && deliveryAlert.count > 0)
  const hasWorkOrderAlert = workOrderCount > 0

  return (
    <>
      <header
        style={{
          minHeight: isMobileView ? '52px' : '60px',
          backgroundColor: '#FFFFFF',
          borderBottom: '1px solid #E2E8F0',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: isMobileView ? '8px 12px' : '8px 24px',
          gap: '12px',
          flexWrap: 'wrap',
          position: 'relative',
          zIndex: 20,
          boxSizing: 'border-box'
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            flexWrap: 'wrap',
            flex: 1,
            minWidth: 0
          }}
        >
          {!isMobileView && (
            <span
              style={{
                fontSize: '15px',
                fontWeight: '700',
                color: '#0F172A',
                marginRight: '6px',
                whiteSpace: 'nowrap'
              }}
            >
              MACE DESK 대시보드
            </span>
          )}

          {/* 1. 구매요청 알림 */}
          {hasPurchaseAlert && (
            <button
              type="button"
              onClick={() => {
                refreshPurchaseAlerts()
                if (typeof onNavigatePurchase === 'function') onNavigatePurchase()
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '5px 11px',
                borderRadius: '999px',
                border: '1px solid #BFDBFE',
                backgroundColor: '#EFF6FF',
                color: '#1D4ED8',
                fontSize: '12px',
                fontWeight: '700',
                cursor: 'pointer',
                whiteSpace: 'nowrap'
              }}
            >
              <Bell size={13} />
              <span>구매요청 {effectivePurchaseCount}건</span>
            </button>
          )}

          {/* 2. 입·출고 이력 알림 */}
          {hasDeliveryAlert && (
            <button
              type="button"
              onClick={handleDeliveryBannerClick}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '5px 11px',
                borderRadius: '999px',
                border: '1px solid #BAE6FD',
                backgroundColor: '#F0F9FF',
                color: '#0369A1',
                fontSize: '12px',
                fontWeight: '700',
                cursor: 'pointer',
                whiteSpace: 'nowrap'
              }}
            >
              <PackageCheck size={13} />
              <span>
                입·출고 이력 {deliveryAlert.count}건
                {deliveryAlert.labelDate ? ` (${deliveryAlert.labelDate})` : ''}
              </span>
            </button>
          )}

          {/* 3. 미확인 업무지시서 알림 */}
          {hasWorkOrderAlert && (
            <button
              type="button"
              onClick={handleWorkOrderBannerClick}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '5px 11px',
                borderRadius: '999px',
                border: '1px solid #FDBA74',
                backgroundColor: '#FFF7ED',
                color: '#C2410C',
                fontSize: '12px',
                fontWeight: '700',
                cursor: 'pointer',
                whiteSpace: 'nowrap'
              }}
            >
              <ClipboardList size={13} />
              <span>업무지시서 미확인 {workOrderCount}건</span>
            </button>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0 }}>
          {/* 사내 연락처 버튼 (붉은색 계열 파스텔톤) */}
          <button
            type="button"
            onClick={() => setIsDirectoryOpen(true)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              padding: '5px 11px',
              borderRadius: '8px',
              border: '1px solid #FECDD3',
              backgroundColor: '#FFF1F2',
              color: '#BE123C',
              fontSize: '12px',
              fontWeight: '700',
              cursor: 'pointer',
              whiteSpace: 'nowrap'
            }}
          >
            <Phone size={13} />
            <span>사내 연락처</span>
          </button>

          {user && (
            <>
              <span
                style={{
                  fontSize: '12px',
                  fontWeight: '600',
                  color: '#334155',
                  whiteSpace: 'nowrap'
                }}
              >
                {displayUserName}
              </span>
              {typeof onLogout === 'function' && (
                <button
                  type="button"
                  onClick={onLogout}
                  style={{
                    padding: '5px 10px',
                    borderRadius: '7px',
                    border: '1px solid #CBD5E1',
                    backgroundColor: '#FFFFFF',
                    color: '#475569',
                    fontSize: '12px',
                    fontWeight: '600',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap'
                  }}
                >
                  로그아웃
                </button>
              )}
            </>
          )}
        </div>
      </header>

      {isDirectoryOpen && (
        <div
          onClick={closeDirectoryModal}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.35)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
            zIndex: 100
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '820px',
              maxHeight: '82vh',
              backgroundColor: '#FFFFFF',
              borderRadius: '14px',
              border: '1px solid #E2E8F0',
              boxShadow: '0 20px 40px rgba(15, 23, 42, 0.16)',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden'
            }}
          >
            {/* 팝업 헤더 */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '14px 20px',
                backgroundColor: '#FFF1F2',
                borderBottom: '1px solid #FECDD3'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Phone size={16} color="#BE123C" />
                <span style={{ fontSize: '15px', fontWeight: '700', color: '#881337' }}>
                  사내 연락처
                </span>
                <span
                  style={{
                    fontSize: '11px',
                    fontWeight: '600',
                    color: '#BE123C',
                    backgroundColor: '#FFE4E6',
                    padding: '2px 8px',
                    borderRadius: '999px'
                  }}
                >
                  {contacts.filter((c) => !c._isNew).length}명
                </span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button
                  type="button"
                  onClick={addNewContact}
                  disabled={isSavingContact}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    padding: '5px 10px',
                    borderRadius: '7px',
                    border: '1px solid #FDA4AF',
                    backgroundColor: '#FFFFFF',
                    color: '#BE123C',
                    fontSize: '12px',
                    fontWeight: '700',
                    cursor: isSavingContact ? 'not-allowed' : 'pointer'
                  }}
                >
                  <Plus size={13} />
                  <span>추가</span>
                </button>
                <button
                  type="button"
                  onClick={closeDirectoryModal}
                  aria-label="닫기"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: '28px',
                    height: '28px',
                    borderRadius: '7px',
                    border: '1px solid #FECDD3',
                    backgroundColor: '#FFFFFF',
                    color: '#475569',
                    cursor: 'pointer'
                  }}
                >
                  <X size={15} />
                </button>
              </div>
            </div>

            {/* 검색바 */}
            <div
              style={{
                padding: '12px 20px',
                borderBottom: '1px solid #F1F5F9',
                backgroundColor: '#FAFAFA'
              }}
            >
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="부서, 이름, 연락처, EXT, 이메일 검색"
                style={{
                  width: '100%',
                  padding: '8px 12px',
                  borderRadius: '8px',
                  border: '1px solid #CBD5E1',
                  backgroundColor: '#FFFFFF',
                  fontSize: '13px',
                  color: '#0F172A',
                  boxSizing: 'border-box',
                  outline: 'none'
                }}
              />
            </div>

            {/* 연락처 테이블 */}
            <div style={{ overflow: 'auto', padding: '12px 20px', flex: 1 }}>
              <table
                style={{
                  width: '100%',
                  borderCollapse: 'collapse',
                  fontSize: '13px',
                  textAlign: 'left'
                }}
              >
                <thead>
                  <tr
                    style={{
                      backgroundColor: '#FFF5F6',
                      color: '#881337',
                      borderBottom: '1px solid #FECDD3'
                    }}
                  >
                    <th style={{ padding: '9px 10px', fontWeight: '700', width: '14%' }}>부서</th>
                    <th style={{ padding: '9px 10px', fontWeight: '700', width: '14%' }}>이름</th>
                    <th style={{ padding: '9px 10px', fontWeight: '700', width: '21%' }}>연락처</th>
                    <th style={{ padding: '9px 10px', fontWeight: '700', width: '13%' }}>EXT</th>
                    <th style={{ padding: '9px 10px', fontWeight: '700', width: '26%' }}>이메일</th>
                    <th
                      style={{
                        padding: '9px 10px',
                        fontWeight: '700',
                        width: '12%',
                        textAlign: 'right'
                      }}
                    >
                      관리
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {contactsLoading ? (
                    <tr>
                      <td
                        colSpan={6}
                        style={{
                          padding: '28px 12px',
                          textAlign: 'center',
                          color: '#64748B',
                          fontSize: '13px'
                        }}
                      >
                        연락처를 불러오는 중...
                      </td>
                    </tr>
                  ) : filteredContacts.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        style={{
                          padding: '28px 12px',
                          textAlign: 'center',
                          color: '#64748B',
                          fontSize: '13px'
                        }}
                      >
                        등록된 사내 연락처가 없습니다.
                      </td>
                    </tr>
                  ) : (
                    filteredContacts.map((item) => {
                      const isEditing = editingId === item.id

                      return (
                        <tr
                          key={item.id}
                          style={{
                            borderBottom: '1px solid #F1F5F9',
                            backgroundColor: isEditing ? '#FFF9FA' : '#FFFFFF'
                          }}
                        >
                          <td style={{ padding: '8px 10px', color: '#334155' }}>
                            {isEditing ? (
                              <input
                                type="text"
                                value={editDraft.department}
                                onChange={(e) =>
                                  setEditDraft((prev) => ({ ...prev, department: e.target.value }))
                                }
                                placeholder="부서"
                                style={{
                                  width: '100%',
                                  padding: '5px 7px',
                                  borderRadius: '6px',
                                  border: '1px solid #FDA4AF',
                                  fontSize: '12px',
                                  boxSizing: 'border-box'
                                }}
                              />
                            ) : (
                              item.department || '-'
                            )}
                          </td>

                          <td style={{ padding: '8px 10px', fontWeight: '600', color: '#0F172A' }}>
                            {isEditing ? (
                              <input
                                type="text"
                                value={editDraft.name}
                                onChange={(e) =>
                                  setEditDraft((prev) => ({ ...prev, name: e.target.value }))
                                }
                                placeholder="이름"
                                style={{
                                  width: '100%',
                                  padding: '5px 7px',
                                  borderRadius: '6px',
                                  border: '1px solid #FDA4AF',
                                  fontSize: '12px',
                                  boxSizing: 'border-box'
                                }}
                              />
                            ) : (
                              item.name || '-'
                            )}
                          </td>

                          <td style={{ padding: '8px 10px', color: '#334155', whiteSpace: 'nowrap' }}>
                            {isEditing ? (
                              <input
                                type="text"
                                value={editDraft.phone}
                                onChange={(e) =>
                                  setEditDraft((prev) => ({ ...prev, phone: e.target.value }))
                                }
                                placeholder="010-0000-0000"
                                style={{
                                  width: '100%',
                                  padding: '5px 7px',
                                  borderRadius: '6px',
                                  border: '1px solid #FDA4AF',
                                  fontSize: '12px',
                                  boxSizing: 'border-box'
                                }}
                              />
                            ) : (
                              item.phone || '-'
                            )}
                          </td>

                          <td style={{ padding: '8px 10px', color: '#334155', whiteSpace: 'nowrap' }}>
                            {isEditing ? (
                              <input
                                type="text"
                                value={editDraft.ext}
                                onChange={(e) =>
                                  setEditDraft((prev) => ({ ...prev, ext: e.target.value }))
                                }
                                placeholder="내선번호"
                                style={{
                                  width: '100%',
                                  padding: '5px 7px',
                                  borderRadius: '6px',
                                  border: '1px solid #FDA4AF',
                                  fontSize: '12px',
                                  boxSizing: 'border-box'
                                }}
                              />
                            ) : (
                              item.ext || '-'
                            )}
                          </td>

                          <td style={{ padding: '8px 10px', color: '#334155' }}>
                            {isEditing ? (
                              <input
                                type="email"
                                value={editDraft.email}
                                onChange={(e) =>
                                  setEditDraft((prev) => ({ ...prev, email: e.target.value }))
                                }
                                placeholder="name@company.co.kr"
                                style={{
                                  width: '100%',
                                  padding: '5px 7px',
                                  borderRadius: '6px',
                                  border: '1px solid #FDA4AF',
                                  fontSize: '12px',
                                  boxSizing: 'border-box'
                                }}
                              />
                            ) : (
                              item.email || '-'
                            )}
                          </td>

                          <td style={{ padding: '8px 10px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                            {isEditing ? (
                              <div
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '4px'
                                }}
                              >
                                <button
                                  type="button"
                                  onClick={() => saveEditContact(item)}
                                  disabled={isSavingContact}
                                  title="저장"
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '2px',
                                    padding: '3px 7px',
                                    borderRadius: '5px',
                                    border: '1px solid #86EFAC',
                                    backgroundColor: '#F0FDF4',
                                    color: '#15803D',
                                    fontSize: '11px',
                                    fontWeight: '700',
                                    cursor: isSavingContact ? 'not-allowed' : 'pointer'
                                  }}
                                >
                                  <Check size={12} />
                                  <span>저장</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={cancelEditContact}
                                  disabled={isSavingContact}
                                  title="취소"
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    padding: '3px 6px',
                                    borderRadius: '5px',
                                    border: '1px solid #CBD5E1',
                                    backgroundColor: '#FFFFFF',
                                    color: '#64748B',
                                    fontSize: '11px',
                                    cursor: isSavingContact ? 'not-allowed' : 'pointer'
                                  }}
                                >
                                  <X size={12} />
                                </button>
                              </div>
                            ) : (
                              <div
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '4px'
                                }}
                              >
                                <button
                                  type="button"
                                  onClick={() => startEditContact(item)}
                                  disabled={isSavingContact}
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '3px',
                                    padding: '3px 7px',
                                    borderRadius: '5px',
                                    border: '1px solid #FECDD3',
                                    backgroundColor: '#FFF1F2',
                                    color: '#BE123C',
                                    fontSize: '11px',
                                    fontWeight: '600',
                                    cursor: isSavingContact ? 'not-allowed' : 'pointer'
                                  }}
                                >
                                  <Pencil size={11} />
                                  <span>수정</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => deleteContact(item)}
                                  disabled={isSavingContact}
                                  title="삭제"
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    padding: '3px 6px',
                                    borderRadius: '5px',
                                    border: '1px solid #E2E8F0',
                                    backgroundColor: '#FFFFFF',
                                    color: '#94A3B8',
                                    cursor: isSavingContact ? 'not-allowed' : 'pointer'
                                  }}
                                >
                                  <Trash2 size={11} />
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </>
  )
}