import React, { useState, useEffect, useCallback } from 'react'
import { supabase } from '../supabaseClient'
import { Bell, PackageCheck, ClipboardList } from 'lucide-react'

const ACK_CONTROLLER_USER = '이현희'
const POLL_INTERVAL_MS = 5000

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

  useEffect(() => {
    if (typeof unreadWorkOrderCount === 'number') {
      setWorkOrderCount(unreadWorkOrderCount)
    }
  }, [unreadWorkOrderCount])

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
            .select('id, moved_at, movement_date')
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
            dateStr: row.movement_date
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
    refreshDeliveryAlert()
    refreshWorkOrderAlerts()
  }, [refreshDeliveryAlert, refreshWorkOrderAlerts])

  useEffect(() => {
    syncAllAlerts()

    const channel = supabase
      .channel('header-all-alerts-realtime')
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
  }, [syncAllAlerts, refreshDeliveryAlert, refreshWorkOrderAlerts])

  const handleDeliveryBannerClick = async () => {
    const currentName = (user?.full_name || user?.name || user?.username || '').trim()
    if (deliveryAlert && currentName === ACK_CONTROLLER_USER) {
      try {
        await supabase
          .from('delivery_alert_state')
          .upsert(
            {
              id: 1,
              acked_at: deliveryAlert.latestAt || new Date().toISOString(),
              acked_by: currentName,
              updated_at: new Date().toISOString()
            },
            { onConflict: 'id' }
          )
        setDeliveryAlert(null)
      } catch (err) {
        console.error('입출고 알림 확인 처리 실패:', err)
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

  const displayUserName = user?.full_name || user?.name || user?.author || user?.username || ''
  const hasPurchaseAlert = Array.isArray(purchaseAlerts) && purchaseAlerts.length > 0
  const hasDeliveryAlert = Boolean(deliveryAlert && deliveryAlert.count > 0)
  const hasWorkOrderAlert = workOrderCount > 0

  return (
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
            onClick={() => typeof onNavigatePurchase === 'function' && onNavigatePurchase()}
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
            <span>구매요청 {purchaseAlerts.length}건</span>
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

      {user && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0 }}>
          <span style={{ fontSize: '12px', fontWeight: '600', color: '#334155', whiteSpace: 'nowrap' }}>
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
        </div>
      )}
    </header>
  )
}