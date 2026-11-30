import React, { useState, useEffect, useCallback } from 'react'
import { supabase } from '../supabaseClient' // Header.jsx 위치에 맞게 경로 확인

function parseEventDate(row, kind) {
  if (kind === 'PRINTER') {
    if (row.moved_at) return new Date(row.moved_at)
  } else {
    if (row.created_at) return new Date(row.created_at)
    if (row.date) {
      const parts = String(row.date).split('-').map(Number)
      if (parts.length === 3 && parts.every((n) => !Number.isNaN(n))) {
        return new Date(parts[0], parts[1] - 1, parts[2], 0, 0, 0)
      }
      return new Date(row.date)
    }
  }
  return null
}

function getNextDayMidnight(baseDate) {
  return new Date(
    baseDate.getFullYear(),
    baseDate.getMonth(),
    baseDate.getDate() + 1,
    0,
    0,
    0
  )
}

function formatMonthDayLabel(dateObj) {
  return `${dateObj.getMonth() + 1}월${dateObj.getDate()}일기준`
}

export default function Header({
  user,
  onLogout,
  purchaseAlerts = [],
  onNavigatePurchase,
  onNavigateDeliveryHistory,
  isMobileView = false,
}) {
  const displayName = user?.author || user?.full_name || user?.username || '사용자'
  const [deliveryAlert, setDeliveryAlert] = useState(null)

  const refreshDeliveryAlerts = useCallback(async () => {
    try {
      const now = new Date()
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0)
      const tomorrowStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0)

      const [{ data: partsRows, error: partsErr }, { data: printerRows, error: printerErr }] =
        await Promise.all([
          supabase.from('delivery_history').select('*'),
          supabase.from('printer_movements').select('*'),
        ])

      if (partsErr) throw partsErr
      if (printerErr) throw printerErr

      const validEvents = []

      for (const row of partsRows || []) {
        const dt = parseEventDate(row, 'PARTS')
        if (!dt || Number.isNaN(dt.getTime())) continue
        const expiresAt = getNextDayMidnight(dt)
        if (dt >= todayStart && dt < tomorrowStart && now < expiresAt) {
          validEvents.push({ time: dt.getTime(), expiresAt })
        }
      }

      for (const row of printerRows || []) {
        const dt = parseEventDate(row, 'PRINTER')
        if (!dt || Number.isNaN(dt.getTime())) continue
        const expiresAt = getNextDayMidnight(dt)
        if (dt >= todayStart && dt < tomorrowStart && now < expiresAt) {
          validEvents.push({ time: dt.getTime(), expiresAt })
        }
      }

      const count = validEvents.length
      if (count === 0) {
        setDeliveryAlert(null)
        return
      }

      const latestTime = Math.max(...validEvents.map((e) => e.time))
      const earliestExpiry = new Date(Math.min(...validEvents.map((e) => e.expiresAt.getTime())))

      setDeliveryAlert({
        count,
        dateLabel: formatMonthDayLabel(now),
        latestTime,
        expiresAt: earliestExpiry,
      })
    } catch (err) {
      console.error('입·출고 알림 집계 실패:', err)
    }
  }, [])

  useEffect(() => {
    refreshDeliveryAlerts()

    const channel = supabase
      .channel('header-delivery-history-alerts')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'delivery_history' },
        () => {
          refreshDeliveryAlerts()
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'printer_movements' },
        () => {
          refreshDeliveryAlerts()
        }
      )
      .subscribe()

    const expiryTimer = setInterval(() => {
      setDeliveryAlert((prev) => {
        if (!prev) return null
        if (new Date() >= prev.expiresAt) return null
        return prev
      })
    }, 60 * 1000)

    return () => {
      clearInterval(expiryTimer)
      supabase.removeChannel(channel)
    }
  }, [refreshDeliveryAlerts])

  const visibleAlerts = purchaseAlerts.filter((req) => {
    if (req.status === 'requested' || req.status === 'purchased') {
      return true
    }
    if (req.status === 'received' && req.received_at) {
      const receivedDate = new Date(req.received_at)
      const nextDayMidnight = new Date(
        receivedDate.getFullYear(),
        receivedDate.getMonth(),
        receivedDate.getDate() + 1,
        0,
        0,
        0
      )
      return new Date() < nextDayMidnight
    }
    return false
  })

  const latestAlert = visibleAlerts.length > 0 ? visibleAlerts[0] : null

  const deliveryMessage = deliveryAlert
    ? deliveryAlert.count === 1
      ? `1건의 입출고 기록이 있습니다. (${deliveryAlert.dateLabel})`
      : `총 ${deliveryAlert.count}건의 입출고 기록이 있습니다. (${deliveryAlert.dateLabel})`
    : null

  return (
    <header
      style={{
        width: '100%',
        height: isMobileView ? '46px' : '60px',
        backgroundColor: '#ffffff',
        borderBottom: '1px solid #e2e8f0',
        padding: isMobileView ? '0 12px' : '0 24px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        boxSizing: 'border-box',
        zIndex: 10,
      }}
    >
      {/* 좌측 영역: 로고 + 알림 배너 */}
      <div style={{ display: 'flex', alignItems: 'center', gap: isMobileView ? '10px' : '16px' }}>
        <div
          style={{
            fontSize: isMobileView ? '13px' : '18px',
            fontWeight: '800',
            color: '#0f172a',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
          }}
        >
          <span style={{ color: '#2563EB' }}>MACE</span> {isMobileView ? '대시보드' : 'DESK 대시보드'}
        </div>

        {/* 구매요청 알림 배너 */}
        {latestAlert && !isMobileView && (
          <div
            onClick={onNavigatePurchase}
            title="클릭하여 구매요청 페이지로 이동"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '5px 12px',
              borderRadius: '20px',
              cursor: 'pointer',
              fontSize: '12px',
              fontWeight: '600',
              backgroundColor:
                latestAlert.status === 'requested'
                  ? '#eff6ff'
                  : latestAlert.status === 'purchased'
                    ? '#fffbeb'
                    : '#f0fdf4',
              border:
                latestAlert.status === 'requested'
                  ? '1px solid #bfdbfe'
                  : latestAlert.status === 'purchased'
                    ? '1px solid #fde68a'
                    : '1px solid #bbf7d0',
              color:
                latestAlert.status === 'requested'
                  ? '#1d4ed8'
                  : latestAlert.status === 'purchased'
                    ? '#b45309'
                    : '#15803d',
              boxShadow: '0 1px 2px rgba(0,0,0,0.04)',
            }}
          >
            {latestAlert.status === 'requested' && (
              <>
                <span>🛒 신규 구매요청이 있습니다</span>
                <span
                  style={{
                    backgroundColor: '#ef4444',
                    color: '#ffffff',
                    fontSize: '9px',
                    fontWeight: '800',
                    padding: '2px 5px',
                    borderRadius: '8px',
                  }}
                >
                  NEW
                </span>
              </>
            )}
            {latestAlert.status === 'purchased' && latestAlert.items?.length > 0 && (
              <>
                <span>🚚</span>
                <span>
                  <strong>
                    {latestAlert.items[0].item_name} ({latestAlert.items[0].quantity}
                    {latestAlert.items[0].unit})
                  </strong>
                  {latestAlert.items.length > 1 ? ` 외 ${latestAlert.items.length - 1}건` : ''} 배송중!
                </span>
              </>
            )}
            {latestAlert.status === 'received' && latestAlert.items?.length > 0 && (
              <>
                <span>✅</span>
                <span>
                  <strong>
                    {latestAlert.items[0].item_name} ({latestAlert.items[0].quantity}
                    {latestAlert.items[0].unit})
                  </strong>{' '}
                  수령완료 ({latestAlert.recipient_name})
                </span>
              </>
            )}
          </div>
        )}

        {/* 입·출고 이력 하루 알림 배너 */}
        {deliveryAlert && !isMobileView && (
          <div
            onClick={onNavigateDeliveryHistory}
            title="클릭하여 입·출고 이력으로 이동"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '5px 12px',
              borderRadius: '20px',
              cursor: onNavigateDeliveryHistory ? 'pointer' : 'default',
              fontSize: '12px',
              fontWeight: '600',
              backgroundColor: '#f0f9ff',
              border: '1px solid #bae6fd',
              color: '#0369a1',
              boxShadow: '0 1px 2px rgba(0,0,0,0.04)',
            }}
          >
            <span>📦</span>
            <span>새로운 입출고 이력이 기록 되었습니다. {deliveryMessage}</span>
            <span
              style={{
                backgroundColor: '#0284c7',
                color: '#ffffff',
                fontSize: '10px',
                fontWeight: '800',
                padding: '2px 6px',
                borderRadius: '8px',
              }}
            >
              {deliveryAlert.count}건
            </span>
          </div>
        )}
      </div>

      {/* 우측 사용자 이름 및 로그아웃 */}
      <div style={{ display: 'flex', alignItems: 'center', gap: isMobileView ? '8px' : '16px' }}>
        <div style={{ fontSize: isMobileView ? '10px' : '13px', color: '#334155', fontWeight: '500' }}>
          👤 <strong style={{ fontSize: isMobileView ? '11px' : '13px' }}>{displayName}</strong>님
        </div>
        <button
          onClick={onLogout}
          style={{
            padding: isMobileView ? '4px 8px' : '6px 12px',
            background: '#f1f5f9',
            color: '#475569',
            border: '1px solid #cbd5e1',
            borderRadius: '6px',
            cursor: 'pointer',
            fontWeight: '600',
            fontSize: isMobileView ? '10px' : '12px',
          }}
        >
          로그아웃
        </button>
      </div>
    </header>
  )
}