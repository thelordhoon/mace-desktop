import React, { useState, useEffect, useRef } from 'react'
import { supabase } from '../../supabaseClient'
import SignatureCanvas from 'react-signature-canvas'
import html2canvas from 'html2canvas'

export default function MobileCompanyView({
  user,
  companies,
  allHistories,
  partsList,
  initialSearchTerm = '',
  onRefreshData,
  onBackToCalendar,
}) {
  const [viewMode, setViewMode] = useState('list') // 'list' | 'detail' | 'report'
  const [selectedCompany, setSelectedCompany] = useState(null)

  // 검색 및 정렬 상태
  const [companySearchTerm, setCompanySearchTerm] = useState(initialSearchTerm)
  const [companySortType, setCompanySortType] = useState('recent_history')
  const [detailSnSearchTerm, setDetailSnSearchTerm] = useState('')

  // 업체 수정 모드 상태
  const [isEditing, setIsEditing] = useState(false)
  const [editData, setEditData] = useState({
    name: '',
    managers: [],
    address: '',
    note: '',
    ink: '',
    solvent: '',
  })

  // 신규 업체 등록 상태
  const [showAddForm, setShowAddForm] = useState(false)
  const [name, setName] = useState('')
  const [managers, setManagers] = useState([{ name: '', phone: '', role: '', email: '' }])
  const [address, setAddress] = useState('')
  const [note, setNote] = useState('')
  const [ink, setInk] = useState('')
  const [solvent, setSolvent] = useState('')

  // 서비스 리포트 작성 상태
  const [workDate, setWorkDate] = useState(() => new Date().toISOString().split('T')[0])
  const [startHour, setStartHour] = useState('09')
  const [startMin, setStartMin] = useState('00')
  const [endHour, setEndHour] = useState('18')
  const [endMin, setEndMin] = useState('00')
  const [sn, setSn] = useState('')
  const [modelName, setModelName] = useState('JET2Neo')
  const [workContent, setWorkContent] = useState('')
  const [selectedManager, setSelectedManager] = useState('')
  const [signatureDataUrl, setSignatureDataUrl] = useState('')

  // 교체 부품 상태
  const [usedParts, setUsedParts] = useState([
    { partId: '', name: '', quantity: 1, selectedSn: '', isCustomSn: false },
  ])

  // 부품 검색 드롭다운 관리 상태
  const [activePartIndex, setActivePartIndex] = useState(null)
  const [partSearchQuery, setPartSearchQuery] = useState('')

  // 💡 헤더와 100% 동일한 방식으로 현재 로그인한 사용자 이름 추출
  const getLoggedInUserName = () => {
    if (user?.full_name) return user.full_name
    if (user?.name) return user.name
    try {
      const saved = JSON.parse(localStorage.getItem('mace_desk_user') || 'null')
      if (saved?.full_name) return saved.full_name
      if (saved?.name) return saved.name
      if (saved?.username) return saved.username
    } catch (e) {}
    return user?.username || user?.email?.split('@')[0] || '배진철'
  }

  const currentLoggedInName = getLoggedInUserName()

  const [historyList, setHistoryList] = useState([])
  const [uploading, setUploading] = useState(false)
  const [selectedReportImage, setSelectedReportImage] = useState(null)

  const sigCanvas = useRef({})
  const reportFormRef = useRef(null)
  const reportPrintCardRef = useRef(null)

  useEffect(() => {
    if (initialSearchTerm) {
      setCompanySearchTerm(initialSearchTerm)
      const matched = (companies || []).find(
        (c) => c.name && c.name.toLowerCase() === initialSearchTerm.toLowerCase()
      )
      if (matched) {
        handleSelectCompany(matched)
      }
    }
  }, [initialSearchTerm, companies])

  const parseManagers = (managerData, phoneData, defaultEmail) => {
    if (!managerData) return [{ name: '', phone: '', role: '', email: defaultEmail || '' }]
    try {
      const parsed = typeof managerData === 'string' ? JSON.parse(managerData) : managerData
      if (Array.isArray(parsed) && parsed.length > 0) return parsed
    } catch (e) {}
    return [
      {
        name: managerData || '',
        phone: phoneData || '',
        role: '',
        email: defaultEmail || '',
      },
    ]
  }

  const parseSerialsSafe = (rawSerials) => {
    if (!rawSerials) return []
    try {
      const parsed = typeof rawSerials === 'string' ? JSON.parse(rawSerials) : rawSerials
      return Array.isArray(parsed) ? parsed : []
    } catch (e) {
      return []
    }
  }

  const findMatchedPart = (p) => {
    if (p?.partId) {
      const byId = (partsList || []).find((item) => String(item.id) === String(p.partId))
      if (byId) return byId
    }
    const query = (p?.name || '').trim().toLowerCase()
    if (!query) return null
    return (
      (partsList || []).find(
        (item) =>
          (item.name && item.name.trim().toLowerCase() === query) ||
          (item.code && item.code.trim().toLowerCase() === query)
      ) || null
    )
  }

  const markSerialLotShipped = async (partId, cleanSn) => {
    const shippedAt = new Date().toISOString()
    const payloadWithMeta = {
      current_qty: 0,
      is_shipped: true,
      status: '출고됨',
      shipped_at: shippedAt,
    }

    const { error } = await supabase
      .from('part_stock_lots')
      .update(payloadWithMeta)
      .eq('part_id', partId)
      .like('po_number', `SN-${cleanSn}%`)

    if (error) {
      await supabase
        .from('part_stock_lots')
        .update({ current_qty: 0 })
        .eq('part_id', partId)
        .like('po_number', `SN-${cleanSn}%`)
    }
  }

  const deductLotsFifo = async (partId, amountToDeduct) => {
    let remaining = Math.max(0, Number(amountToDeduct) || 0)
    if (remaining <= 0) return

    const { data: lots, error } = await supabase
      .from('part_stock_lots')
      .select('id, current_qty, import_date, created_at')
      .eq('part_id', partId)
      .order('import_date', { ascending: true })
      .order('created_at', { ascending: true })

    if (error) throw error

    for (const lot of lots || []) {
      if (remaining <= 0) break
      const lotCurrent = Math.max(0, Number(lot.current_qty || 0))
      if (lotCurrent <= 0) continue

      const deduct = Math.min(lotCurrent, remaining)
      const nextQty = lotCurrent - deduct
      remaining -= deduct

      const { error: updErr } = await supabase
        .from('part_stock_lots')
        .update({ current_qty: nextQty })
        .eq('id', lot.id)

      if (updErr) throw updErr
    }
  }

  const syncStockFromLots = async (partId) => {
    const { data: lots, error } = await supabase
      .from('part_stock_lots')
      .select('current_qty')
      .eq('part_id', partId)

    if (error) throw error

    const totalQty = (lots || []).reduce(
      (sum, row) => sum + Math.max(0, Number(row.current_qty || 0)),
      0
    )

    const { error: partErr } = await supabase
      .from('parts')
      .update({ stock: totalQty })
      .eq('id', partId)

    if (partErr) throw partErr
    return totalQty
  }

  const fetchServiceHistory = async (companyId) => {
    const { data } = await supabase
      .from('service_history')
      .select('*')
      .eq('company_id', companyId)
      .order('created_at', { ascending: false })
    setHistoryList(data || [])
  }

  const handleSelectCompany = (company) => {
    const parsedManagers = parseManagers(company.manager, company.phone, company.email)
    setSelectedCompany({ ...company, managersList: parsedManagers })
    setSelectedManager(parsedManagers[0]?.name || '')
    setIsEditing(false)
    setDetailSnSearchTerm('')
    setEditData({
      name: company.name || '',
      managers: parsedManagers,
      address: company.address || '',
      note: company.card_url || '',
      ink: company.ink || '',
      solvent: company.solvent || '',
    })
    setViewMode('detail')
    fetchServiceHistory(company.id)
  }

  const handleAddCompany = async (e) => {
    e.preventDefault()
    if (!name) return alert('업체명을 입력해주세요!')
    setUploading(true)

    const primaryPhone = managers[0]?.phone || ''
    const primaryEmail = managers[0]?.email || ''

    const { error } = await supabase.from('companies').insert([
      {
        name,
        manager: JSON.stringify(managers),
        phone: primaryPhone,
        email: primaryEmail,
        address,
        card_url: note,
        ink,
        solvent,
      },
    ])

    setUploading(false)
    if (error) {
      alert('저장 실패: ' + error.message)
    } else {
      alert('업체가 등록되었습니다.')
      setName('')
      setAddress('')
      setNote('')
      setInk('')
      setSolvent('')
      setManagers([{ name: '', phone: '', role: '', email: '' }])
      setShowAddForm(false)
      onRefreshData()
    }
  }

  const handleSaveCompanyEdit = async () => {
    if (!editData.name.trim()) return alert('업체명을 입력해주세요.')
    setUploading(true)

    const primaryPhone = editData.managers[0]?.phone || ''
    const primaryEmail = editData.managers[0]?.email || ''

    const { data, error } = await supabase
      .from('companies')
      .update({
        name: editData.name,
        manager: JSON.stringify(editData.managers),
        phone: primaryPhone,
        email: primaryEmail,
        address: editData.address,
        card_url: editData.note,
        ink: editData.ink,
        solvent: editData.solvent,
      })
      .eq('id', selectedCompany.id)
      .select()

    setUploading(false)
    if (error) {
      alert('수정 실패: ' + error.message)
    } else {
      alert('업체 정보가 수정되었습니다.')
      const updated =
        data && data[0] ? data[0] : { ...selectedCompany, ...editData, card_url: editData.note }
      const updatedManagers = parseManagers(updated.manager, updated.phone, updated.email)
      setSelectedCompany({ ...updated, managersList: updatedManagers })
      setIsEditing(false)
      onRefreshData()
    }
  }

  const handleFillCurrentTime = () => {
    const now = new Date()
    const hh = String(now.getHours()).padStart(2, '0')
    const mm = String(Math.floor(now.getMinutes() / 10) * 10).padStart(2, '0')
    setEndHour(hh)
    setEndMin(mm)
  }

  const syncSignaturePreview = () => {
    try {
      if (sigCanvas.current && typeof sigCanvas.current.isEmpty === 'function') {
        if (sigCanvas.current.isEmpty()) {
          setSignatureDataUrl('')
        } else {
          setSignatureDataUrl(sigCanvas.current.toDataURL('image/png'))
        }
      }
    } catch (e) {
      setSignatureDataUrl('')
    }
  }

  const handleSaveReport = async (e) => {
    e.preventDefault()
    if (!selectedCompany) return
    if (!selectedManager) return alert('담당자를 선택해주세요.')

    const activeParts = usedParts.filter((p) => p.name && p.name.trim())

    for (let i = 0; i < activeParts.length; i++) {
      const p = activeParts[i]
      const matchedPart = findMatchedPart(p)
      if (matchedPart) {
        const currentSerials = parseSerialsSafe(matchedPart.serials)
        const isSerialItem = matchedPart.is_serial_managed || currentSerials.length > 0
        if (isSerialItem && !(p.selectedSn || '').trim()) {
          return alert(`[${matchedPart.name}] 부품의 S/N를 선택하거나 직접 입력해주세요.`)
        }
        if (!isSerialItem) {
          const qty = Math.max(1, Number(p.quantity) || 1)
          const currentStock = Number(matchedPart.stock) || 0
          if (currentStock < qty) {
            return alert(`[${matchedPart.name}] 부품의 재고가 부족합니다! (현재고: ${currentStock}개)`)
          }
        }
      }
    }

    setUploading(true)
    try {
      try {
        if (sigCanvas.current && typeof sigCanvas.current.isEmpty === 'function') {
          const nextSigUrl = sigCanvas.current.isEmpty()
            ? ''
            : sigCanvas.current.toDataURL('image/png')
          setSignatureDataUrl(nextSigUrl)
        }
      } catch (sigErr) {}

      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))

      let reportImageUrl = ''
      const targetCaptureEl = reportPrintCardRef.current
      if (targetCaptureEl) {
        const captureWidth = targetCaptureEl.scrollWidth || targetCaptureEl.offsetWidth || 700
        const captureHeight = targetCaptureEl.scrollHeight || targetCaptureEl.offsetHeight
        const canvas = await html2canvas(targetCaptureEl, {
          scale: 2,
          useCORS: true,
          backgroundColor: '#ffffff',
          width: captureWidth,
          height: captureHeight,
          windowWidth: Math.max(captureWidth + 80, 900),
          scrollX: 0,
          scrollY: 0,
        })
        const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
        if (blob) {
          const fileName = `report_${selectedCompany.id}_${Date.now()}.png`
          const { error: uploadError } = await supabase.storage
            .from('reports')
            .upload(fileName, blob, { contentType: 'image/png' })
          if (!uploadError) {
            const { data: publicUrlData } = supabase.storage
              .from('reports')
              .getPublicUrl(fileName)
            reportImageUrl = publicUrlData.publicUrl
          }
        }
      }

      const summaryParts = []
      const deliveryDetailItems = []
      const stockDeductionPlans = []

      activeParts.forEach((p) => {
        const matchedPart = findMatchedPart(p)
        const partName = matchedPart?.name || p.name.trim()
        const partCode = matchedPart?.code || ''
        const partId = matchedPart?.id || p.partId || null
        const cleanSn = (p.selectedSn || '').trim().replace(/^SN-/i, '')

        if (matchedPart) {
          const currentSerials = parseSerialsSafe(matchedPart.serials)
          const isSerialItem = matchedPart.is_serial_managed || currentSerials.length > 0

          if (isSerialItem) {
            const qty = 1
            const codePrefix = partCode ? `[${partCode}] ` : ''
            summaryParts.push(`${codePrefix}${partName} (S/N: ${cleanSn})`)
            deliveryDetailItems.push({
              partId,
              code: partCode,
              name: partName,
              quantity: qty,
              unit: matchedPart.unit || '개',
              selectedSn: cleanSn,
              isCustomSn: Boolean(p.isCustomSn),
              usageType: 'FIELD_USAGE',
            })

            const existsInStock = currentSerials.some(
              (s) => String(s?.sn || '').trim() === cleanSn
            )
            if (existsInStock && !p.isCustomSn) {
              const updatedSerials = currentSerials.filter(
                (s) => String(s?.sn || '').trim() !== cleanSn
              )
              const nextStock = Math.max(
                0,
                (Number(matchedPart.carry_over_stock) || 0) + updatedSerials.length
              )
              stockDeductionPlans.push({
                type: 'SERIAL',
                partId: matchedPart.id,
                cleanSn,
                serials: JSON.stringify(updatedSerials),
                stock: nextStock,
              })
            }
          } else {
            const qty = Math.max(1, Number(p.quantity) || 1)
            const codePrefix = partCode ? `[${partCode}] ` : ''
            summaryParts.push(`${codePrefix}${partName} (${qty}개)`)
            deliveryDetailItems.push({
              partId,
              code: partCode,
              name: partName,
              quantity: qty,
              unit: matchedPart.unit || '개',
              selectedSn: '',
              isCustomSn: false,
              usageType: 'FIELD_USAGE',
            })

            stockDeductionPlans.push({
              type: 'QTY',
              partId: matchedPart.id,
              qty,
            })
          }
        } else {
          const qty = cleanSn ? 1 : Math.max(1, Number(p.quantity) || 1)
          if (cleanSn) {
            summaryParts.push(`${partName} (S/N: ${cleanSn})`)
          } else {
            summaryParts.push(`${partName} (${qty}개)`)
          }
          deliveryDetailItems.push({
            partId: null,
            code: '',
            name: partName,
            quantity: qty,
            unit: '개',
            selectedSn: cleanSn,
            isCustomSn: Boolean(p.isCustomSn),
            usageType: 'FIELD_USAGE',
          })
        }
      })

      // 💡 confirmor에 담당자와 로그인한 엔지니어 이름을 모두 포함하여 저장
      const { error: reportErr } = await supabase.from('service_history').insert([
        {
          company_id: selectedCompany.id,
          work_date: workDate,
          start_time: `${startHour}:${startMin}`,
          end_time: `${endHour}:${endMin}`,
          model_name: modelName,
          sn: sn,
          work_content: workContent,
          parts: JSON.stringify(activeParts),
          confirmor: `담당: ${selectedManager} / 엔지니어: ${currentLoggedInName}`,
          report_url: reportImageUrl,
        },
      ])

      if (reportErr) throw reportErr

      // 💡 출장 중 사용된 부품을 한 건의 출고 이력(OUTBOUND)으로 묶어 저장하며 [출장 사용] 및 상세 태그 명시
      let outboundWarning = ''
      if (summaryParts.length > 0 && deliveryDetailItems.length > 0) {
        const primaryPartId =
          deliveryDetailItems.length === 1 && deliveryDetailItems[0].partId
            ? deliveryDetailItems[0].partId
            : null

        const detailsPayload = JSON.stringify({
          kind: 'FIELD_SERVICE',
          usageType: '출장 사용',
          companyName: selectedCompany.name,
          workDate,
          modelName,
          equipmentSn: sn || '-',
          manager: selectedManager,
          engineer: currentLoggedInName,
          items: deliveryDetailItems,
        })

        const noteText = `[출장 사용] 서비스 리포트 연동 (${modelName}${
          sn ? ` / S/N: ${sn}` : ''
        } / ${workDate}) [DELIVERY_DETAILS:${detailsPayload}]`

        const { error: outboundErr } = await supabase.from('delivery_history').insert([
          {
            date: workDate,
            company_name: selectedCompany.name,
            equipment_sn: sn || '-',
            part_id: primaryPartId,
            summary: summaryParts.join(', '),
            author: currentLoggedInName,
            note: noteText,
            type: 'OUTBOUND',
          },
        ])

        if (outboundErr) {
          outboundWarning = `\n(출고 이력 저장 경고: ${outboundErr.message})`
        }
      }

      // 💡 리포트 저장 후 재고/시리얼 및 로트 차감 수행
      for (const plan of stockDeductionPlans) {
        if (plan.type === 'SERIAL') {
          await markSerialLotShipped(plan.partId, plan.cleanSn)
          await supabase
            .from('parts')
            .update({ serials: plan.serials, stock: plan.stock })
            .eq('id', plan.partId)
        } else {
          await deductLotsFifo(plan.partId, plan.qty)
          await syncStockFromLots(plan.partId)
        }
      }

      alert('서비스 리포트가 저장되었습니다.' + outboundWarning)
      setWorkContent('')
      setSn('')
      setSignatureDataUrl('')
      setUsedParts([{ partId: '', name: '', quantity: 1, selectedSn: '', isCustomSn: false }])
      if (sigCanvas.current && typeof sigCanvas.current.clear === 'function') {
        sigCanvas.current.clear()
      }
      await fetchServiceHistory(selectedCompany.id)
      if (typeof onRefreshData === 'function') {
        await onRefreshData()
      }
      setViewMode('detail')
    } catch (err) {
      alert('저장 중 오류가 발생했습니다: ' + err.message)
    } finally {
      setUploading(false)
    }
  }

  const filteredCompanies = (companies || [])
    .filter((c) => {
      if (!companySearchTerm.trim()) return true
      const q = companySearchTerm.toLowerCase()
      return (
        c.name?.toLowerCase().includes(q) ||
        c.address?.toLowerCase().includes(q) ||
        c.manager?.toLowerCase().includes(q)
      )
    })
    .sort((a, b) => {
      if (companySortType === 'name') {
        return (a.name || '').localeCompare(b.name || '', 'ko-KR')
      }
      const aLatest = (allHistories || []).find((h) => h.company_id === a.id)?.created_at || ''
      const bLatest = (allHistories || []).find((h) => h.company_id === b.id)?.created_at || ''
      return bLatest.localeCompare(aLatest)
    })

  const inputStyle = {
    width: '100%',
    padding: '10px 12px',
    fontSize: '14px',
    borderRadius: '10px',
    border: '1px solid #CBD5E1',
    backgroundColor: '#F8FAFC',
    outline: 'none',
    boxSizing: 'border-box',
  }
  const labelStyle = {
    fontSize: '12px',
    fontWeight: '700',
    color: '#475569',
    marginBottom: '6px',
    display: 'block',
  }

  // =========================================================================
  // 1. 서비스 리포트 작성 뷰
  // =========================================================================
  if (viewMode === 'report' && selectedCompany) {
    const activeSnapshotParts = usedParts.filter((p) => p.name && p.name.trim())

    return (
      <div
        style={{
          padding: '16px',
          backgroundColor: '#F1F5F9',
          minHeight: '100vh',
          paddingBottom: '40px',
        }}
      >
        {/* 캡처 전용 리포트 출력 카드 (화면 밖 고정 폭 · 큰 글씨 스냅샷) */}
        <div
          style={{
            position: 'fixed',
            left: '-10000px',
            top: 0,
            pointerEvents: 'none',
            zIndex: -1,
          }}
        >
          <div
            ref={reportPrintCardRef}
            style={{
              width: '700px',
              boxSizing: 'border-box',
              backgroundColor: '#ffffff',
              padding: '32px',
              borderRadius: '18px',
              border: '1.5px solid #CBD5E1',
              color: '#0F172A',
              fontFamily: 'inherit',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-end',
                borderBottom: '3px solid #0F172A',
                paddingBottom: '16px',
                marginBottom: '20px',
                gap: '14px',
              }}
            >
              <div>
                <div style={{ fontSize: '14px', fontWeight: '800', color: '#2563EB', marginBottom: '6px' }}>
                  (주)메이쓰 MACE CO., LTD. · 기술지원부
                </div>
                <div style={{ fontSize: '26px', fontWeight: '900', color: '#0F172A', lineHeight: 1.25 }}>
                  {selectedCompany.name}
                </div>
                {selectedCompany.address && (
                  <div style={{ fontSize: '14px', color: '#475569', marginTop: '6px', wordBreak: 'break-word' }}>
                    {selectedCompany.address}
                  </div>
                )}
              </div>
              <div style={{ textAlign: 'right', flexShrink: 0 }}>
                <div style={{ fontSize: '13px', fontWeight: '700', color: '#64748B' }}>작업일자</div>
                <div
                  style={{
                    fontSize: '17px',
                    fontWeight: '800',
                    color: '#0F172A',
                    backgroundColor: '#F1F5F9',
                    padding: '8px 14px',
                    borderRadius: '10px',
                    marginTop: '4px',
                  }}
                >
                  {workDate || '-'}
                </div>
              </div>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '12px',
                backgroundColor: '#F8FAFC',
                border: '1px solid #E2E8F0',
                borderRadius: '14px',
                padding: '16px 18px',
                marginBottom: '20px',
                fontSize: '15px',
                lineHeight: 1.45,
              }}
            >
              <div>
                <span style={{ color: '#64748B', fontWeight: '700' }}>작업 시간: </span>
                <strong style={{ color: '#0F172A' }}>
                  {startHour}:{startMin} ~ {endHour}:{endMin}
                </strong>
              </div>
              <div>
                <span style={{ color: '#64748B', fontWeight: '700' }}>모델명 / S/N: </span>
                <strong style={{ color: '#0F172A' }}>
                  {modelName || '-'} {sn ? `/ ${sn}` : ''}
                </strong>
              </div>
              <div>
                <span style={{ color: '#64748B', fontWeight: '700' }}>고객 담당자: </span>
                <strong style={{ color: '#0F172A' }}>{selectedManager || '-'}</strong>
              </div>
              <div>
                <span style={{ color: '#64748B', fontWeight: '700' }}>작성 엔지니어: </span>
                <strong style={{ color: '#2563EB' }}>{currentLoggedInName || '-'}</strong>
              </div>
            </div>

            <div style={{ marginBottom: '20px' }}>
              <div
                style={{
                  fontSize: '15px',
                  fontWeight: '800',
                  color: '#334155',
                  marginBottom: '8px',
                }}
              >
                작업 내용
              </div>
              <div
                style={{
                  backgroundColor: '#F8FAFC',
                  border: '1px solid #E2E8F0',
                  borderRadius: '14px',
                  padding: '16px 18px',
                  fontSize: '16px',
                  lineHeight: 1.6,
                  color: '#0F172A',
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                  minHeight: '100px',
                }}
              >
                {workContent || '-'}
              </div>
            </div>

            <div style={{ marginBottom: '22px' }}>
              <div
                style={{
                  fontSize: '15px',
                  fontWeight: '800',
                  color: '#334155',
                  marginBottom: '8px',
                }}
              >
                교체 부품 및 수량 / S/N
              </div>
              <div
                style={{
                  backgroundColor: '#F8FAFC',
                  border: '1px solid #E2E8F0',
                  borderRadius: '14px',
                  padding: '14px 18px',
                  fontSize: '15px',
                  color: '#0F172A',
                }}
              >
                {activeSnapshotParts.length === 0 ? (
                  <span style={{ color: '#94A3B8' }}>교체 부품 없음</span>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {activeSnapshotParts.map((up, i) => (
                      <div
                        key={i}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          borderBottom:
                            i < activeSnapshotParts.length - 1 ? '1px dashed #E2E8F0' : 'none',
                          paddingBottom: i < activeSnapshotParts.length - 1 ? '8px' : 0,
                          gap: '14px',
                        }}
                      >
                        <span style={{ fontWeight: '700', wordBreak: 'break-word' }}>
                          {i + 1}. {up.name}
                        </span>
                        <span style={{ fontWeight: '800', color: '#2563EB', flexShrink: 0 }}>
                          {up.selectedSn ? `S/N: ${up.selectedSn}` : `${up.quantity || 1}개`}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                borderTop: '1.5px solid #E2E8F0',
                paddingTop: '16px',
                gap: '18px',
              }}
            >
              <div style={{ fontSize: '14px', color: '#475569', lineHeight: 1.6 }}>
                <div style={{ fontWeight: '800', fontSize: '15px', color: '#1E293B' }}>고객 확인 서명</div>
                <div>확인 담당: {selectedManager || '-'}</div>
              </div>
              <div
                style={{
                  width: '260px',
                  height: '105px',
                  border: '1.5px solid #CBD5E1',
                  borderRadius: '12px',
                  backgroundColor: '#F8FAFC',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  overflow: 'hidden',
                  flexShrink: 0,
                }}
              >
                {signatureDataUrl ? (
                  <img
                    src={signatureDataUrl}
                    alt="고객 서명"
                    style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
                  />
                ) : (
                  <span style={{ fontSize: '14px', color: '#94A3B8' }}>서명 없음</span>
                )}
              </div>
            </div>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '16px',
          }}
        >
          <button
            type="button"
            onClick={() => setViewMode('detail')}
            style={{
              border: 'none',
              background: '#fff',
              padding: '8px 12px',
              borderRadius: '8px',
              fontWeight: '700',
              color: '#334155',
              fontSize: '13px',
              boxShadow: '0 1px 2px rgba(0,0,0,0.05)',
            }}
          >
            ← 뒤로
          </button>
          <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '800', color: '#0F172A' }}>
            📝 서비스 리포트 작성
          </h3>
          <div style={{ width: '50px' }} />
        </div>

        <form onSubmit={handleSaveReport} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div
            ref={reportFormRef}
            style={{
              backgroundColor: '#ffffff',
              padding: '16px',
              borderRadius: '14px',
              border: '1px solid #E2E8F0',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px',
            }}
          >
            <div
              style={{
                borderBottom: '2px solid #0F172A',
                paddingBottom: '10px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <div>
                <div style={{ fontSize: '11px', color: '#2563EB', fontWeight: '800' }}>
                  (주)메이쓰 기술지원부
                </div>
                <div style={{ fontSize: '17px', fontWeight: '900', color: '#0F172A' }}>
                  {selectedCompany.name}
                </div>
              </div>
              <input
                type="date"
                value={workDate}
                onChange={(e) => setWorkDate(e.target.value)}
                style={{
                  border: '1px solid #CBD5E1',
                  borderRadius: '6px',
                  padding: '4px 8px',
                  fontSize: '12px',
                  fontWeight: '700',
                }}
              />
            </div>

            <div
              style={{
                backgroundColor: '#F8FAFC',
                padding: '12px',
                borderRadius: '10px',
                border: '1px solid #E2E8F0',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '8px',
                }}
              >
                <span style={{ fontSize: '12px', fontWeight: '700', color: '#475569' }}>
                  ⏱️ 작업 시간
                </span>
                <button
                  type="button"
                  onClick={handleFillCurrentTime}
                  style={{
                    border: 'none',
                    background: '#EFF6FF',
                    color: '#2563EB',
                    padding: '4px 8px',
                    borderRadius: '6px',
                    fontSize: '11px',
                    fontWeight: '700',
                  }}
                >
                  ⚡ 현재 시간으로 채우기
                </button>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <span
                    style={{
                      fontSize: '11px',
                      color: '#64748B',
                      display: 'block',
                      marginBottom: '4px',
                    }}
                  >
                    시작 시간
                  </span>
                  <div style={{ display: 'flex', gap: '4px' }}>
                    <select
                      value={startHour}
                      onChange={(e) => setStartHour(e.target.value)}
                      style={{ ...inputStyle, padding: '8px' }}
                    >
                      {Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0')).map(
                        (h) => (
                          <option key={h} value={h}>
                            {h}시
                          </option>
                        )
                      )}
                    </select>
                    <select
                      value={startMin}
                      onChange={(e) => setStartMin(e.target.value)}
                      style={{ ...inputStyle, padding: '8px' }}
                    >
                      {['00', '10', '20', '30', '40', '50'].map((m) => (
                        <option key={m} value={m}>
                          {m}분
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <span
                    style={{
                      fontSize: '11px',
                      color: '#64748B',
                      display: 'block',
                      marginBottom: '4px',
                    }}
                  >
                    종료 시간
                  </span>
                  <div style={{ display: 'flex', gap: '4px' }}>
                    <select
                      value={endHour}
                      onChange={(e) => setEndHour(e.target.value)}
                      style={{ ...inputStyle, padding: '8px' }}
                    >
                      {Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0')).map(
                        (h) => (
                          <option key={h} value={h}>
                            {h}시
                          </option>
                        )
                      )}
                    </select>
                    <select
                      value={endMin}
                      onChange={(e) => setEndMin(e.target.value)}
                      style={{ ...inputStyle, padding: '8px' }}
                    >
                      {['00', '10', '20', '30', '40', '50'].map((m) => (
                        <option key={m} value={m}>
                          {m}분
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <div>
                <label style={labelStyle}>모델명</label>
                <select
                  value={modelName}
                  onChange={(e) => setModelName(e.target.value)}
                  style={inputStyle}
                >
                  <option value="JET1Neo">JET1Neo</option>
                  <option value="JET2Neo">JET2Neo</option>
                  <option value="JET3">JET3</option>
                  <option value="JET3up">JET3up</option>
                  <option value="JET3pi">JET3pi</option>
                  <option value="기타">기타</option>
                </select>
              </div>
              <div>
                <label style={labelStyle}>시리얼 번호 (S/N)</label>
                <input
                  type="text"
                  placeholder="S/N 입력"
                  value={sn}
                  onChange={(e) => setSn(e.target.value)}
                  style={inputStyle}
                />
              </div>
            </div>

            <div>
              <label style={labelStyle}>작업 담당자 선택</label>
              <select
                value={selectedManager}
                onChange={(e) => setSelectedManager(e.target.value)}
                style={inputStyle}
              >
                {(selectedCompany.managersList || []).map((m, i) => (
                  <option key={i} value={m.name}>
                    {m.name} {m.role ? `(${m.role})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label style={labelStyle}>작업 내용</label>
              <textarea
                rows="3"
                placeholder="수리 및 점검 내용 입력"
                value={workContent}
                onChange={(e) => setWorkContent(e.target.value)}
                style={{ ...inputStyle, resize: 'vertical' }}
                required
              />
            </div>

            <div>
              <label style={labelStyle}>교체 부품 및 수량 / S/N</label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {usedParts.map((part, idx) => {
                  const matchedPart = (partsList || []).find(
                    (item) => String(item.id) === String(part.partId)
                  )
                  const availableSerials = matchedPart ? parseSerialsSafe(matchedPart.serials) : []
                  const isSerialItem = matchedPart
                    ? matchedPart.is_serial_managed || availableSerials.length > 0
                    : false

                  const filteredDropdownParts = (partsList || []).filter((item) => {
                    const q = (activePartIndex === idx ? partSearchQuery : part.name)
                      .toLowerCase()
                      .trim()
                    if (!q) return true
                    return (
                      (item.name && item.name.toLowerCase().includes(q)) ||
                      (item.code && item.code.toLowerCase().includes(q))
                    )
                  })

                  return (
                    <div
                      key={idx}
                      style={{
                        backgroundColor: '#F8FAFC',
                        padding: '12px',
                        borderRadius: '12px',
                        border: '1px solid #CBD5E1',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '8px',
                        position: 'relative',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          gap: '6px',
                          alignItems: 'center',
                          position: 'relative',
                        }}
                      >
                        <input
                          type="text"
                          placeholder="🔍 부품명 또는 품번(Ident No.) 검색/입력"
                          value={activePartIndex === idx ? partSearchQuery : part.name}
                          onFocus={() => {
                            setActivePartIndex(idx)
                            setPartSearchQuery(part.name)
                          }}
                          onChange={(e) => {
                            const val = e.target.value
                            setPartSearchQuery(val)
                            const updated = [...usedParts]
                            updated[idx].name = val
                            if (!val.trim()) {
                              updated[idx].partId = ''
                              updated[idx].selectedSn = ''
                              updated[idx].isCustomSn = false
                            }
                            setUsedParts(updated)
                          }}
                          style={{
                            ...inputStyle,
                            backgroundColor: '#ffffff',
                            fontWeight: '700',
                            color: '#0F172A',
                            flex: 1,
                          }}
                        />

                        {usedParts.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              setUsedParts(usedParts.filter((_, i) => i !== idx))
                              if (activePartIndex === idx) setActivePartIndex(null)
                            }}
                            style={{
                              border: 'none',
                              background: '#FEE2E2',
                              color: '#EF4444',
                              width: '36px',
                              height: '38px',
                              borderRadius: '8px',
                              fontWeight: '800',
                              fontSize: '14px',
                              flexShrink: 0,
                            }}
                          >
                            ✕
                          </button>
                        )}

                        {activePartIndex === idx && (
                          <div
                            style={{
                              position: 'absolute',
                              top: '42px',
                              left: 0,
                              right: 0,
                              backgroundColor: '#ffffff',
                              border: '1px solid #CBD5E1',
                              borderRadius: '10px',
                              boxShadow: '0 10px 15px -3px rgba(0,0,0,0.15)',
                              maxHeight: '190px',
                              overflowY: 'auto',
                              zIndex: 100,
                            }}
                          >
                            {filteredDropdownParts.length === 0 ? (
                              <div
                                onMouseDown={() => setActivePartIndex(null)}
                                style={{
                                  padding: '12px',
                                  fontSize: '12px',
                                  color: '#64748B',
                                  textAlign: 'center',
                                }}
                              >
                                일치하는 재고 품목이 없습니다. (입력한 이름으로 수기 등록됨)
                              </div>
                            ) : (
                              filteredDropdownParts.map((item) => {
                                const sList = parseSerialsSafe(item.serials)
                                const isSn = item.is_serial_managed || sList.length > 0
                                const cnt = isSn ? sList.length : Number(item.stock) || 0
                                return (
                                  <div
                                    key={item.id}
                                    onMouseDown={() => {
                                      const updated = [...usedParts]
                                      updated[idx] = {
                                        partId: item.id,
                                        name: item.name,
                                        quantity: 1,
                                        selectedSn: '',
                                        isCustomSn: false,
                                      }
                                      setUsedParts(updated)
                                      setActivePartIndex(null)
                                    }}
                                    style={{
                                      padding: '10px 12px',
                                      borderBottom: '1px solid #F1F5F9',
                                      display: 'flex',
                                      justifyContent: 'space-between',
                                      alignItems: 'center',
                                      fontSize: '13px',
                                    }}
                                  >
                                    <div>
                                      <div style={{ fontWeight: '700', color: '#0F172A' }}>
                                        {item.name}
                                      </div>
                                      <div style={{ fontSize: '11px', color: '#64748B' }}>
                                        {item.code}
                                      </div>
                                    </div>
                                    <span
                                      style={{
                                        fontSize: '11px',
                                        fontWeight: '800',
                                        color: isSn ? '#2563EB' : '#059669',
                                      }}
                                    >
                                      재고: {cnt}개 {isSn ? '[S/N]' : ''}
                                    </span>
                                  </div>
                                )
                              })
                            )}
                          </div>
                        )}
                      </div>

                      {isSerialItem ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                          {!part.isCustomSn ? (
                            <select
                              value={part.selectedSn}
                              onChange={(e) => {
                                const val = e.target.value
                                const updated = [...usedParts]
                                if (val === '__CUSTOM__') {
                                  updated[idx].isCustomSn = true
                                  updated[idx].selectedSn = ''
                                } else {
                                  updated[idx].selectedSn = val
                                }
                                setUsedParts(updated)
                              }}
                              style={{
                                ...inputStyle,
                                backgroundColor: '#ffffff',
                                border: '1.5px solid #2563EB',
                                fontWeight: '700',
                                color: '#0F172A',
                              }}
                            >
                              <option value="">
                                -- 보유 S/N 선택 ({availableSerials.length}개 보유) --
                              </option>
                              {availableSerials.map((s, sIdx) => (
                                <option key={sIdx} value={s.sn}>
                                  S/N: {s.sn} ({s.condition})
                                </option>
                              ))}
                              <option value="__CUSTOM__">✏️ 직접 입력 (목록에 없는 S/N)</option>
                            </select>
                          ) : (
                            <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                              <input
                                type="text"
                                placeholder="S/N 번호 직접 입력 (예: LJ-9999)"
                                value={part.selectedSn}
                                onChange={(e) => {
                                  const updated = [...usedParts]
                                  updated[idx].selectedSn = e.target.value
                                  setUsedParts(updated)
                                }}
                                style={{
                                  ...inputStyle,
                                  backgroundColor: '#ffffff',
                                  border: '1.5px solid #059669',
                                  fontWeight: '700',
                                  flex: 1,
                                }}
                                autoFocus
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const updated = [...usedParts]
                                  updated[idx].isCustomSn = false
                                  updated[idx].selectedSn = ''
                                  setUsedParts(updated)
                                }}
                                style={{
                                  border: '1px solid #CBD5E1',
                                  background: '#ffffff',
                                  color: '#475569',
                                  padding: '9px 10px',
                                  borderRadius: '8px',
                                  fontSize: '12px',
                                  fontWeight: '700',
                                  whiteSpace: 'nowrap',
                                }}
                              >
                                목록 선택
                              </button>
                            </div>
                          )}

                          <div
                            style={{
                              fontSize: '11px',
                              fontWeight: '700',
                              color: part.isCustomSn ? '#059669' : '#2563EB',
                            }}
                          >
                            {part.isCustomSn
                              ? '✏️ 수기 입력 모드 (리포트 및 출고 이력에 기록되며 보유 재고는 차감되지 않습니다)'
                              : '🏷️ S/N 관리 품목 (선택 시 해당 S/N가 재고에서 자동 차감됩니다)'}
                          </div>
                        </div>
                      ) : (
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            backgroundColor: '#ffffff',
                            padding: '6px 12px',
                            borderRadius: '8px',
                            border: '1px solid #E2E8F0',
                          }}
                        >
                          <span style={{ fontSize: '12px', fontWeight: '700', color: '#475569' }}>
                            교체 수량 (개)
                          </span>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <button
                              type="button"
                              onClick={() => {
                                const updated = [...usedParts]
                                updated[idx].quantity = Math.max(
                                  1,
                                  (Number(updated[idx].quantity) || 1) - 1
                                )
                                setUsedParts(updated)
                              }}
                              style={{
                                width: '30px',
                                height: '30px',
                                borderRadius: '6px',
                                border: '1px solid #CBD5E1',
                                background: '#F8FAFC',
                                fontWeight: '800',
                                fontSize: '15px',
                              }}
                            >
                              -
                            </button>
                            <span
                              style={{
                                fontWeight: '800',
                                fontSize: '14px',
                                minWidth: '24px',
                                textAlign: 'center',
                              }}
                            >
                              {part.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                const updated = [...usedParts]
                                updated[idx].quantity = (Number(updated[idx].quantity) || 1) + 1
                                setUsedParts(updated)
                              }}
                              style={{
                                width: '30px',
                                height: '30px',
                                borderRadius: '6px',
                                border: '1px solid #CBD5E1',
                                background: '#F8FAFC',
                                fontWeight: '800',
                                fontSize: '15px',
                              }}
                            >
                              +
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>

              <button
                type="button"
                onClick={() =>
                  setUsedParts([
                    ...usedParts,
                    { partId: '', name: '', quantity: 1, selectedSn: '', isCustomSn: false },
                  ])
                }
                style={{
                  width: '100%',
                  marginTop: '10px',
                  padding: '10px',
                  backgroundColor: '#EFF6FF',
                  color: '#2563EB',
                  border: '1px dashed #93C5FD',
                  borderRadius: '10px',
                  fontWeight: '800',
                  fontSize: '13px',
                }}
              >
                + 부품 추가
              </button>
            </div>

            <div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '6px',
                }}
              >
                <label style={{ ...labelStyle, marginBottom: 0 }}>고객 서명</label>
                <button
                  type="button"
                  onClick={() => {
                    sigCanvas.current?.clear()
                    setSignatureDataUrl('')
                  }}
                  style={{
                    border: 'none',
                    background: '#F1F5F9',
                    color: '#475569',
                    padding: '4px 8px',
                    borderRadius: '6px',
                    fontSize: '11px',
                    fontWeight: '700',
                  }}
                >
                  초기화
                </button>
              </div>
              <div
                onMouseUp={syncSignaturePreview}
                onTouchEnd={syncSignaturePreview}
                style={{
                  border: '1px solid #CBD5E1',
                  borderRadius: '10px',
                  backgroundColor: '#ffffff',
                  overflow: 'hidden',
                }}
              >
                <SignatureCanvas
                  ref={sigCanvas}
                  penColor="#0F172A"
                  canvasProps={{
                    width: 380,
                    height: 140,
                    className: 'sigCanvas',
                    style: { width: '100%', height: '140px', display: 'block' },
                  }}
                />
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                fontSize: '12px',
                color: '#475569',
                paddingTop: '6px',
                borderTop: '1px solid #F1F5F9',
              }}
            >
              <span>작성 엔지니어:</span>
              <input
                type="text"
                value={currentLoggedInName}
                readOnly
                style={{
                  borderRadius: '6px',
                  padding: '4px 8px',
                  width: '120px',
                  textAlign: 'right',
                  fontWeight: '700',
                  backgroundColor: '#F1F5F9',
                  color: '#0F172A',
                }}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={uploading}
            style={{
              width: '100%',
              padding: '14px',
              backgroundColor: '#2563EB',
              color: '#ffffff',
              border: 'none',
              borderRadius: '12px',
              fontSize: '15px',
              fontWeight: '800',
              boxShadow: '0 4px 6px rgba(37, 99, 235, 0.25)',
            }}
          >
            {uploading ? '저장 및 이미지 생성 중...' : '✅ 서비스 리포트 저장 완료'}
          </button>
        </form>
      </div>
    )
  }

  // =========================================================================
  // 2. 업체 상세 보기 및 A/S 이력 뷰
  // =========================================================================
  if (viewMode === 'detail' && selectedCompany) {
    const filteredHistory = historyList.filter((h) => {
      if (!detailSnSearchTerm.trim()) return true
      const q = detailSnSearchTerm.toLowerCase()
      const targetSn = h.sn || ''
      const targetContent = h.work_content || ''
      return targetSn.toLowerCase().includes(q) || targetContent.toLowerCase().includes(q)
    })

    return (
      <div
        style={{
          padding: '16px',
          backgroundColor: '#F1F5F9',
          minHeight: '100vh',
          paddingBottom: '40px',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '16px',
          }}
        >
          <button
            type="button"
            onClick={() => setViewMode('list')}
            style={{
              border: 'none',
              background: '#fff',
              padding: '8px 12px',
              borderRadius: '8px',
              fontWeight: '700',
              color: '#334155',
              fontSize: '13px',
              boxShadow: '0 1px 2px rgba(0,0,0,0.05)',
            }}
          >
            ← 목록으로
          </button>
          <button
            type="button"
            onClick={() => setViewMode('report')}
            style={{
              border: 'none',
              background: '#2563EB',
              color: '#fff',
              padding: '9px 14px',
              borderRadius: '8px',
              fontWeight: '800',
              fontSize: '13px',
              boxShadow: '0 2px 4px rgba(37,99,235,0.2)',
            }}
          >
            📝 리포트 작성
          </button>
        </div>

        <div
          style={{
            backgroundColor: '#ffffff',
            borderRadius: '14px',
            padding: '16px',
            border: '1px solid #E2E8F0',
            marginBottom: '16px',
          }}
        >
          {!isEditing ? (
            <>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  marginBottom: '10px',
                }}
              >
                <h2 style={{ margin: 0, fontSize: '18px', fontWeight: '900', color: '#0F172A' }}>
                  {selectedCompany.name}
                </h2>
                <button
                  type="button"
                  onClick={() => setIsEditing(true)}
                  style={{
                    border: '1px solid #CBD5E1',
                    background: '#F8FAFC',
                    color: '#475569',
                    padding: '4px 10px',
                    borderRadius: '6px',
                    fontSize: '11px',
                    fontWeight: '700',
                  }}
                >
                  정보 수정
                </button>
              </div>

              <div
                onClick={() => {
                  const addr = selectedCompany.address
                  if (!addr) return
                  navigator.clipboard
                    .writeText(addr)
                    .then(() => {
                      alert(`주소가 복사되었습니다!\n"${addr}"`)
                    })
                    .catch(() => {
                      alert('주소 복사에 실패했습니다.')
                    })
                }}
                title="클릭하여 주소 복사"
                style={{
                  fontSize: '13px',
                  color: '#2563EB',
                  marginBottom: '8px',
                  cursor: 'pointer',
                  display: 'inline-block',
                  fontWeight: '600',
                }}
              >
                📍 {selectedCompany.address || '주소 미등록'}{' '}
                <span style={{ fontSize: '11px', color: '#64748B', fontWeight: 'normal' }}>
                  (클릭 복사)
                </span>
              </div>

              <div style={{ display: 'flex', gap: '8px', marginBottom: '12px' }}>
                <span
                  style={{
                    backgroundColor: '#EFF6FF',
                    color: '#2563EB',
                    padding: '4px 8px',
                    borderRadius: '6px',
                    fontSize: '11px',
                    fontWeight: '700',
                  }}
                >
                  잉크: {selectedCompany.ink || '-'}
                </span>
                <span
                  style={{
                    backgroundColor: '#F0FDF4',
                    color: '#059669',
                    padding: '4px 8px',
                    borderRadius: '6px',
                    fontSize: '11px',
                    fontWeight: '700',
                  }}
                >
                  희석제: {selectedCompany.solvent || '-'}
                </span>
              </div>

              <div
                style={{
                  borderTop: '1px solid #F1F5F9',
                  paddingTop: '10px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px',
                }}
              >
                {(selectedCompany.managersList || []).map((m, idx) => (
                  <div
                    key={idx}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      fontSize: '13px',
                    }}
                  >
                    <span style={{ fontWeight: '700', color: '#1E293B' }}>
                      👤 {m.name} {m.role ? `(${m.role})` : ''}
                    </span>
                    {m.phone && (
                      <a
                        href={`tel:${m.phone}`}
                        style={{
                          backgroundColor: '#DEF7EC',
                          color: '#03543F',
                          padding: '4px 10px',
                          borderRadius: '6px',
                          textDecoration: 'none',
                          fontWeight: '700',
                          fontSize: '12px',
                        }}
                      >
                        📞 {m.phone}
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <h4 style={{ margin: 0, fontSize: '15px', fontWeight: '800' }}>업체 정보 수정</h4>
              <input
                value={editData.name}
                onChange={(e) => setEditData({ ...editData, name: e.target.value })}
                placeholder="업체명"
                style={inputStyle}
              />
              <input
                value={editData.address}
                onChange={(e) => setEditData({ ...editData, address: e.target.value })}
                placeholder="주소"
                style={inputStyle}
              />

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <input
                  value={editData.ink}
                  onChange={(e) => setEditData({ ...editData, ink: e.target.value })}
                  placeholder="사용 잉크"
                  style={inputStyle}
                />
                <input
                  value={editData.solvent}
                  onChange={(e) => setEditData({ ...editData, solvent: e.target.value })}
                  placeholder="사용 희석제"
                  style={inputStyle}
                />
              </div>

              <div style={{ borderTop: '1px solid #E2E8F0', paddingTop: '10px', marginTop: '4px' }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: '8px',
                  }}
                >
                  <span style={{ fontSize: '13px', fontWeight: '700', color: '#334155' }}>
                    현장 담당자 관리
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setEditData({
                        ...editData,
                        managers: [
                          ...editData.managers,
                          { name: '', phone: '', role: '', email: '' },
                        ],
                      })
                    }
                    style={{
                      border: 'none',
                      background: '#EFF6FF',
                      color: '#2563EB',
                      padding: '4px 8px',
                      borderRadius: '6px',
                      fontSize: '11px',
                      fontWeight: '700',
                    }}
                  >
                    + 담당자 추가
                  </button>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {(editData.managers || []).map((mgr, mIdx) => (
                    <div
                      key={mIdx}
                      style={{
                        display: 'flex',
                        gap: '6px',
                        alignItems: 'center',
                        backgroundColor: '#F8FAFC',
                        padding: '8px',
                        borderRadius: '8px',
                        border: '1px solid #CBD5E1',
                      }}
                    >
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', flex: 1 }}>
                        <div style={{ display: 'flex', gap: '4px' }}>
                          <input
                            placeholder="이름"
                            value={mgr.name}
                            onChange={(e) => {
                              const updated = [...editData.managers]
                              updated[mIdx].name = e.target.value
                              setEditData({ ...editData, managers: updated })
                            }}
                            style={{ ...inputStyle, padding: '6px 8px', fontSize: '12px', flex: 1 }}
                          />
                          <input
                            placeholder="직급 (예: 차장)"
                            value={mgr.role}
                            onChange={(e) => {
                              const updated = [...editData.managers]
                              updated[mIdx].role = e.target.value
                              setEditData({ ...editData, managers: updated })
                            }}
                            style={{ ...inputStyle, padding: '6px 8px', fontSize: '12px', flex: 1 }}
                          />
                        </div>
                        <input
                          placeholder="연락처 (010-0000-0000)"
                          value={mgr.phone}
                          onChange={(e) => {
                            const updated = [...editData.managers]
                            updated[mIdx].phone = e.target.value
                            setEditData({ ...editData, managers: updated })
                          }}
                          style={{ ...inputStyle, padding: '6px 8px', fontSize: '12px' }}
                        />
                      </div>
                      {editData.managers.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            const updated = editData.managers.filter((_, i) => i !== mIdx)
                            setEditData({ ...editData, managers: updated })
                          }}
                          style={{
                            border: 'none',
                            background: '#FEE2E2',
                            color: '#EF4444',
                            width: '28px',
                            height: '28px',
                            borderRadius: '6px',
                            fontWeight: 'bold',
                            cursor: 'pointer',
                          }}
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'flex-end',
                  gap: '8px',
                  marginTop: '10px',
                }}
              >
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  style={{
                    padding: '8px 14px',
                    borderRadius: '8px',
                    border: '1px solid #CBD5E1',
                    background: '#fff',
                    fontSize: '12px',
                  }}
                >
                  취소
                </button>
                <button
                  type="button"
                  onClick={handleSaveCompanyEdit}
                  style={{
                    padding: '8px 16px',
                    borderRadius: '8px',
                    border: 'none',
                    background: '#2563EB',
                    color: '#fff',
                    fontWeight: '700',
                    fontSize: '12px',
                  }}
                >
                  저장
                </button>
              </div>
            </div>
          )}
        </div>

        <div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '10px',
            }}
          >
            <h3 style={{ margin: 0, fontSize: '15px', fontWeight: '800', color: '#0F172A' }}>
              📋 A/S 작업 이력 ({filteredHistory.length})
            </h3>
            <input
              type="text"
              placeholder="S/N 또는 내용 검색"
              value={detailSnSearchTerm}
              onChange={(e) => setDetailSnSearchTerm(e.target.value)}
              style={{
                ...inputStyle,
                width: '150px',
                padding: '6px 10px',
                fontSize: '12px',
                backgroundColor: '#fff',
              }}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {filteredHistory.length === 0 ? (
              <div
                style={{
                  backgroundColor: '#fff',
                  padding: '30px',
                  borderRadius: '12px',
                  textAlign: 'center',
                  color: '#94A3B8',
                  fontSize: '13px',
                }}
              >
                등록된 작업 이력이 없습니다.
              </div>
            ) : (
              filteredHistory.map((h) => {
                let parsedUsedParts = []
                try {
                  parsedUsedParts = h.parts
                    ? typeof h.parts === 'string'
                      ? JSON.parse(h.parts)
                      : h.parts
                    : []
                } catch (err) {}

                const confirmorText = h.confirmor || ''
                let managerDisplay = '-'
                let engineerDisplay = '-'

                if (confirmorText.includes('담당:') && confirmorText.includes('엔지니어:')) {
                  const parts = confirmorText.split('/')
                  const mgrPart = parts.find((p) => p.includes('담당:'))
                  const engPart = parts.find((p) => p.includes('엔지니어:'))
                  if (mgrPart) managerDisplay = mgrPart.replace('담당:', '').trim()
                  if (engPart) engineerDisplay = engPart.replace('엔지니어:', '').trim()
                } else if (confirmorText.includes('담당자:')) {
                  const match = confirmorText.match(/담당자:\s*([^/]+)/)
                  if (match) managerDisplay = match[1].trim()
                } else {
                  managerDisplay =
                    confirmorText ||
                    (selectedCompany.managersList && selectedCompany.managersList[0]?.name) ||
                    '-'
                }

                const targetSn = h.sn || ''
                const targetContent = h.work_content || ''
                const reportImage = h.report_url || ''

                return (
                  <div
                    key={h.id}
                    style={{
                      backgroundColor: '#ffffff',
                      padding: '14px',
                      borderRadius: '12px',
                      border: '1px solid #E2E8F0',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: '6px',
                      }}
                    >
                      <span style={{ fontSize: '12px', fontWeight: '800', color: '#2563EB' }}>
                        {h.work_date || h.created_at?.split('T')[0]}{' '}
                        {h.start_time ? `(${h.start_time}~${h.end_time})` : ''}
                      </span>
                      <span
                        style={{
                          fontSize: '11px',
                          backgroundColor: '#F1F5F9',
                          padding: '3px 8px',
                          borderRadius: '6px',
                          fontWeight: '700',
                          color: '#334155',
                        }}
                      >
                        {h.model_name || ''} {targetSn ? `/ S/N: ${targetSn}` : ''}
                      </span>
                    </div>
                    <div
                      style={{
                        fontSize: '13px',
                        color: '#0F172A',
                        whiteSpace: 'pre-line',
                        marginBottom: '8px',
                        lineHeight: '1.4',
                      }}
                    >
                      {targetContent}
                    </div>

                    {parsedUsedParts.length > 0 && (
                      <div
                        style={{
                          backgroundColor: '#F8FAFC',
                          padding: '8px 10px',
                          borderRadius: '8px',
                          fontSize: '12px',
                          color: '#475569',
                          marginBottom: '8px',
                        }}
                      >
                        <strong>교체 부품:</strong>{' '}
                        {parsedUsedParts
                          .map((up) =>
                            typeof up === 'string'
                              ? up
                              : up.selectedSn
                                ? `${up.name} [S/N: ${up.selectedSn}]`
                                : `${up.name} (${up.quantity}개)`
                          )
                          .join(', ')}
                      </div>
                    )}

                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-end',
                        fontSize: '11px',
                        color: '#64748B',
                        borderTop: '1px solid #F1F5F9',
                        paddingTop: '8px',
                        marginTop: '4px',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '2px',
                          fontWeight: '700',
                        }}
                      >
                        <span>담당: {managerDisplay}</span>
                        <span style={{ color: '#2563EB' }}>엔지니어: {engineerDisplay}</span>
                      </div>
                      {reportImage && (
                        <button
                          type="button"
                          onClick={() => setSelectedReportImage(reportImage)}
                          style={{
                            border: 'none',
                            background: '#EFF6FF',
                            color: '#2563EB',
                            padding: '4px 8px',
                            borderRadius: '6px',
                            fontWeight: '700',
                          }}
                        >
                          리포트 보기
                        </button>
                      )}
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>

        {selectedReportImage && (
          <div
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: 'rgba(0,0,0,0.82)',
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              zIndex: 1200,
              padding: '20px',
            }}
            onClick={() => setSelectedReportImage(null)}
          >
            <div
              style={{
                position: 'relative',
                width: 'min(92vw, 760px)',
                maxHeight: '90vh',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setSelectedReportImage(null)}
                style={{
                  position: 'absolute',
                  top: '-40px',
                  right: 0,
                  border: 'none',
                  background: '#EF4444',
                  color: '#fff',
                  width: '34px',
                  height: '34px',
                  borderRadius: '50%',
                  fontSize: '15px',
                  fontWeight: '800',
                  cursor: 'pointer',
                }}
              >
                ✕
              </button>
              <img
                src={selectedReportImage}
                alt="Service Report"
                style={{
                  width: '100%',
                  maxHeight: '88vh',
                  objectFit: 'contain',
                  borderRadius: '14px',
                  backgroundColor: '#ffffff',
                }}
              />
            </div>
          </div>
        )}
      </div>
    )
  }

  // =========================================================================
  // 3. 기본 거래처 목록 뷰
  // =========================================================================
  return (
    <div
      style={{
        padding: '16px',
        backgroundColor: '#F1F5F9',
        minHeight: '100vh',
        paddingBottom: '40px',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '14px',
        }}
      >
        {onBackToCalendar ? (
          <button
            type="button"
            onClick={onBackToCalendar}
            style={{
              border: 'none',
              background: '#fff',
              padding: '8px 12px',
              borderRadius: '8px',
              fontWeight: '700',
              color: '#334155',
              fontSize: '13px',
            }}
          >
            ← 일정표
          </button>
        ) : (
          <div />
        )}
        <h2 style={{ margin: 0, fontSize: '17px', fontWeight: '900', color: '#0F172A' }}>
          🏢 거래처 및 현장 리포트
        </h2>
        <button
          type="button"
          onClick={() => setShowAddForm(!showAddForm)}
          style={{
            border: 'none',
            background: '#2563EB',
            color: '#fff',
            padding: '8px 12px',
            borderRadius: '8px',
            fontWeight: '700',
            fontSize: '12px',
          }}
        >
          + 업체등록
        </button>
      </div>

      {showAddForm && (
        <form
          onSubmit={handleAddCompany}
          style={{
            backgroundColor: '#ffffff',
            padding: '16px',
            borderRadius: '14px',
            border: '1px solid #CBD5E1',
            marginBottom: '16px',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
          }}
        >
          <h4 style={{ margin: 0, fontSize: '14px', fontWeight: '800' }}>신규 거래처 등록</h4>
          <input
            placeholder="업체명 *"
            value={name}
            onChange={(e) => setName(e.target.value)}
            style={inputStyle}
            required
          />
          <input
            placeholder="담당자 이름"
            value={managers[0].name}
            onChange={(e) => setManagers([{ ...managers[0], name: e.target.value }])}
            style={inputStyle}
          />
          <input
            placeholder="연락처 (010-0000-0000)"
            value={managers[0].phone}
            onChange={(e) => setManagers([{ ...managers[0], phone: e.target.value }])}
            style={inputStyle}
          />
          <input
            placeholder="주소"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            style={inputStyle}
          />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
            <input
              placeholder="사용 잉크"
              value={ink}
              onChange={(e) => setInk(e.target.value)}
              style={inputStyle}
            />
            <input
              placeholder="사용 희석제"
              value={solvent}
              onChange={(e) => setSolvent(e.target.value)}
              style={inputStyle}
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              style={{
                padding: '8px 14px',
                borderRadius: '8px',
                border: '1px solid #CBD5E1',
                background: '#fff',
                fontSize: '12px',
              }}
            >
              취소
            </button>
            <button
              type="submit"
              disabled={uploading}
              style={{
                padding: '8px 16px',
                borderRadius: '8px',
                border: 'none',
                background: '#2563EB',
                color: '#fff',
                fontWeight: '700',
                fontSize: '12px',
              }}
            >
              등록 완료
            </button>
          </div>
        </form>
      )}

      <div style={{ display: 'flex', gap: '8px', marginBottom: '14px' }}>
        <input
          type="text"
          placeholder="🔍 거래처명, 담당자, 주소 검색..."
          value={companySearchTerm}
          onChange={(e) => setCompanySearchTerm(e.target.value)}
          style={{ ...inputStyle, backgroundColor: '#ffffff', flex: 1 }}
        />
        <select
          value={companySortType}
          onChange={(e) => setCompanySortType(e.target.value)}
          style={{
            ...inputStyle,
            backgroundColor: '#ffffff',
            width: '115px',
            fontSize: '12px',
            fontWeight: '700',
          }}
        >
          <option value="recent_history">최근 작업순</option>
          <option value="name">가나다순</option>
        </select>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {filteredCompanies.map((c) => (
          <div
            key={c.id}
            onClick={() => handleSelectCompany(c)}
            style={{
              backgroundColor: '#ffffff',
              padding: '14px 16px',
              borderRadius: '14px',
              border: '1px solid #E2E8F0',
              boxShadow: '0 1px 2px rgba(0,0,0,0.02)',
              cursor: 'pointer',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '4px',
              }}
            >
              <span style={{ fontSize: '15px', fontWeight: '800', color: '#0F172A' }}>
                {c.name}
              </span>
              <span style={{ fontSize: '12px', color: '#2563EB', fontWeight: '700' }}>
                상세보기 ›
              </span>
            </div>
            <div style={{ fontSize: '12px', color: '#64748B', marginBottom: '6px' }}>
              {c.address || '주소 미등록'}
            </div>
            <div style={{ display: 'flex', gap: '6px', fontSize: '11px' }}>
              {c.ink && (
                <span
                  style={{
                    backgroundColor: '#EFF6FF',
                    color: '#2563EB',
                    padding: '2px 6px',
                    borderRadius: '4px',
                    fontWeight: '700',
                  }}
                >
                  잉크: {c.ink}
                </span>
              )}
              {c.solvent && (
                <span
                  style={{
                    backgroundColor: '#F0FDF4',
                    color: '#059669',
                    padding: '2px 6px',
                    borderRadius: '4px',
                    fontWeight: '700',
                  }}
                >
                  희석제: {c.solvent}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
