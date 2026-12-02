import React, { useState, useEffect, useMemo } from 'react'
import { supabase } from '../supabaseClient'
import {
  ClipboardList,
  Plus,
  Search,
  ArrowLeft,
  Send,
  RefreshCw,
  Trash2,
  X,
  Image as ImageIcon
} from 'lucide-react'

const DEFAULT_VISCOSITY = 7000 // ms
const DEFAULT_PRESSURE = 3.6   // bar
const CATEGORY_OPTIONS = ['잉크테스트', '장비점검', '장비출고준비', '현장작업', '기타']
const EQUIPMENT_OPTIONS = [
  'JET1Neo',
  'JET2Neo',
  'JET2Neo S',
  'JET3up',
  'JET3up mi',
  'JET3up pi'
]
const DEFAULT_EQUIPMENT = 'JET2Neo'
const DEFAULT_INK_NO = '70000-00000'
const DEFAULT_SOLVENT_NO = '77001-00000'

const styles = {
  page: {
    maxWidth: '1280px',
    margin: '0 auto',
    display: 'flex',
    flexDirection: 'column',
    gap: '18px',
    color: '#0f172a'
  },
  headerRow: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '12px'
  },
  titleGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: '4px'
  },
  pageTitle: {
    margin: 0,
    fontSize: '22px',
    fontWeight: '700',
    color: '#0f172a',
    display: 'flex',
    alignItems: 'center',
    gap: '8px'
  },
  pageSubtitle: {
    margin: 0,
    fontSize: '13px',
    color: '#64748b'
  },
  buttonRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    flexWrap: 'wrap'
  },
  btnPrimary: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    padding: '9px 16px',
    backgroundColor: '#2563eb',
    color: '#ffffff',
    border: 'none',
    borderRadius: '8px',
    fontSize: '13px',
    fontWeight: '600',
    cursor: 'pointer'
  },
  btnSecondary: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    padding: '9px 14px',
    backgroundColor: '#ffffff',
    color: '#334155',
    border: '1px solid #cbd5e1',
    borderRadius: '8px',
    fontSize: '13px',
    fontWeight: '600',
    cursor: 'pointer'
  },
  btnSmallSecondary: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    padding: '6px 10px',
    backgroundColor: '#ffffff',
    color: '#334155',
    border: '1px solid #cbd5e1',
    borderRadius: '7px',
    fontSize: '12px',
    fontWeight: '600',
    cursor: 'pointer'
  },
  btnManageActive: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    padding: '9px 14px',
    backgroundColor: '#0f172a',
    color: '#ffffff',
    border: '1px solid #0f172a',
    borderRadius: '8px',
    fontSize: '13px',
    fontWeight: '600',
    cursor: 'pointer'
  },
  thumbBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '8px',
    padding: '5px 10px 5px 5px',
    borderRadius: '8px',
    border: '1px solid #cbd5e1',
    backgroundColor: '#f8fafc',
    color: '#0f172a',
    fontSize: '12px',
    fontWeight: '600',
    cursor: 'pointer'
  },
  errorBox: {
    padding: '12px 14px',
    backgroundColor: '#fef2f2',
    border: '1px solid #fecaca',
    borderRadius: '8px',
    color: '#b91c1c',
    fontSize: '13px',
    fontWeight: '500'
  },
  filterBar: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '12px',
    backgroundColor: '#ffffff',
    padding: '12px 14px',
    borderRadius: '10px',
    border: '1px solid #e2e8f0'
  },
  filterTabs: {
    display: 'flex',
    gap: '6px',
    flexWrap: 'wrap'
  },
  searchBox: {
    position: 'relative',
    width: '280px',
    maxWidth: '100%'
  },
  searchInput: {
    width: '100%',
    padding: '8px 12px 8px 34px',
    border: '1px solid #cbd5e1',
    borderRadius: '8px',
    fontSize: '13px',
    backgroundColor: '#f8fafc',
    color: '#0f172a',
    boxSizing: 'border-box'
  },
  grid3: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))',
    gap: '16px'
  },
  card: {
    position: 'relative',
    backgroundColor: '#ffffff',
    border: '1px solid #e2e8f0',
    borderRadius: '12px',
    padding: '18px',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    gap: '14px',
    cursor: 'pointer',
    boxShadow: '0 1px 2px rgba(15, 23, 42, 0.04)'
  },
  cardManage: {
    position: 'relative',
    backgroundColor: '#ffffff',
    border: '1px solid #fca5a5',
    borderRadius: '12px',
    padding: '18px',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    gap: '14px',
    cursor: 'pointer',
    boxShadow: '0 1px 2px rgba(15, 23, 42, 0.04)'
  },
  deleteBadgeBtn: {
    width: '26px',
    height: '26px',
    borderRadius: '999px',
    border: '1px solid #fecaca',
    backgroundColor: '#fef2f2',
    color: '#dc2626',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    flexShrink: 0
  },
  panel: {
    backgroundColor: '#ffffff',
    border: '1px solid #e2e8f0',
    borderRadius: '12px',
    padding: '20px',
    boxShadow: '0 1px 2px rgba(15, 23, 42, 0.04)'
  },
  kpiGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
    gap: '12px',
    marginTop: '16px',
    paddingTop: '16px',
    borderTop: '1px solid #f1f5f9'
  },
  kpiCard: {
    backgroundColor: '#f8fafc',
    border: '1px solid #e2e8f0',
    borderRadius: '10px',
    padding: '12px 14px'
  },
  kpiLabel: {
    fontSize: '12px',
    color: '#64748b',
    marginBottom: '4px'
  },
  kpiValue: {
    fontSize: '18px',
    fontWeight: '700',
    color: '#0f172a'
  },
  subTabs: {
    display: 'flex',
    gap: '8px',
    borderBottom: '1px solid #e2e8f0'
  },
  detailLayout: {
    display: 'grid',
    gridTemplateColumns: 'minmax(320px, 380px) minmax(0, 1fr)',
    gap: '20px',
    alignItems: 'start'
  },
  formGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: '5px'
  },
  label: {
    fontSize: '12px',
    fontWeight: '600',
    color: '#334155'
  },
  input: {
    width: '100%',
    padding: '8px 10px',
    border: '1px solid #cbd5e1',
    borderRadius: '8px',
    fontSize: '13px',
    color: '#0f172a',
    backgroundColor: '#ffffff',
    boxSizing: 'border-box'
  },
  select: {
    width: '100%',
    padding: '8px 10px',
    border: '1px solid #cbd5e1',
    borderRadius: '8px',
    fontSize: '13px',
    color: '#0f172a',
    backgroundColor: '#ffffff',
    boxSizing: 'border-box'
  },
  textarea: {
    width: '100%',
    padding: '9px 10px',
    border: '1px solid #cbd5e1',
    borderRadius: '8px',
    fontSize: '13px',
    color: '#0f172a',
    backgroundColor: '#ffffff',
    resize: 'vertical',
    boxSizing: 'border-box',
    fontFamily: 'inherit'
  },
  choiceGrid3: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: '6px'
  },
  modalOverlay: {
    position: 'fixed',
    inset: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '16px',
    zIndex: 1000
  },
  modalCard: {
    backgroundColor: '#ffffff',
    borderRadius: '12px',
    width: '100%',
    maxWidth: '560px',
    padding: '22px',
    boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.15)',
    display: 'flex',
    flexDirection: 'column',
    gap: '14px',
    maxHeight: '90vh',
    overflowY: 'auto'
  },
  imageModalCard: {
    backgroundColor: '#ffffff',
    borderRadius: '12px',
    width: '100%',
    maxWidth: '820px',
    padding: '18px',
    boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.25)',
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
    maxHeight: '90vh',
    overflowY: 'auto'
  },
  tableWrap: {
    backgroundColor: '#ffffff',
    border: '1px solid #e2e8f0',
    borderRadius: '12px',
    overflowX: 'auto'
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    fontSize: '13px',
    textAlign: 'left'
  },
  th: {
    backgroundColor: '#1e293b',
    color: '#ffffff',
    padding: '11px 14px',
    fontSize: '12px',
    fontWeight: '600',
    whiteSpace: 'nowrap'
  },
  td: {
    padding: '11px 14px',
    borderBottom: '1px solid #e2e8f0',
    color: '#1e293b',
    verticalAlign: 'top'
  }
}

function getStatusBadgeStyle(status) {
  if (status === '완료') {
    return {
      padding: '3px 10px',
      borderRadius: '999px',
      fontSize: '12px',
      fontWeight: '600',
      backgroundColor: '#e2e8f0',
      color: '#334155'
    }
  }
  if (status === '주의') {
    return {
      padding: '3px 10px',
      borderRadius: '999px',
      fontSize: '12px',
      fontWeight: '600',
      backgroundColor: '#fef3c7',
      color: '#92400e',
      border: '1px solid #fcd34d'
    }
  }
  return {
    padding: '3px 10px',
    borderRadius: '999px',
    fontSize: '12px',
    fontWeight: '600',
    backgroundColor: '#eff6ff',
    color: '#1d4ed8',
    border: '1px solid #bfdbfe'
  }
}

function getSpecValue(order, key) {
  if (!order) return null
  if (order[key] !== undefined && order[key] !== null && order[key] !== '') {
    return order[key]
  }
  if (order.extra_spec && typeof order.extra_spec === 'object') {
    const val = order.extra_spec[key]
    if (val !== undefined && val !== null && val !== '') {
      return val
    }
  }
  return null
}

function getSerialList(order) {
  const raw = getSpecValue(order, 'serial_numbers')
  if (Array.isArray(raw)) {
    return raw.map((s) => String(s).trim()).filter(Boolean)
  }
  if (typeof raw === 'string' && raw.trim()) {
    return raw.split(',').map((s) => s.trim()).filter(Boolean)
  }
  return []
}

function createDefaultOrderForm(authorName) {
  return {
    title: '',
    category: '잉크테스트',
    company_name: '(주)메이쓰 테스트벤치',
    equipment_info: DEFAULT_EQUIPMENT,
    source_ink: 'CHEEF INK',
    target_ink: 'CMS INK',
    serial_numbers: [''],
    ink_no: DEFAULT_INK_NO,
    solvent_no: DEFAULT_SOLVENT_NO,
    delivery_date: '',
    order_sheet_image: '',
    order_sheet_name: '',
    base_viscosity: DEFAULT_VISCOSITY,
    base_pressure: DEFAULT_PRESSURE,
    target_days: 23,
    start_date: new Date().toISOString().slice(0, 10),
    assigned_to: authorName,
    summary: ''
  }
}

function createDefaultLogForm(order) {
  return {
    log_date: new Date().toISOString().slice(0, 10),
    setting_date: new Date().toISOString().slice(0, 10),
    setting_ink: '',
    diluent: '',
    leak_status: '없음',
    leak_location: '',
    position_status: '정상',
    position_detail: '',
    viscosity: Number(order?.base_viscosity) || DEFAULT_VISCOSITY,
    pressure: Number(order?.base_pressure) || DEFAULT_PRESSURE,
    modulation_v: '',
    print_quality: '양호',
    note: ''
  }
}

function getInkDisplay(order) {
  if (!order) return null
  const src = (order.source_ink || '').trim()
  const tgt = (order.target_ink || '').trim()
  if (src && tgt) return `${src} → ${tgt}`
  return src || tgt || null
}

export default function WorkOrderBoard({ user, isAdmin }) {
  const authorName = user?.name || user?.full_name || user?.username || '배진철'

  const [workOrders, setWorkOrders] = useState([])
  const [selectedId, setSelectedId] = useState(null)
  const [logs, setLogs] = useState([])

  const [loadingOrders, setLoadingOrders] = useState(false)
  const [loadingLogs, setLoadingLogs] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [deletingId, setDeletingId] = useState(null)
  const [manageMode, setManageMode] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [previewOrderSheet, setPreviewOrderSheet] = useState(null)

  const [statusFilter, setStatusFilter] = useState('전체')
  const [searchQuery, setSearchQuery] = useState('')
  const [activeTab, setActiveTab] = useState('feed')
  const [showCreateModal, setShowCreateModal] = useState(false)

  const [formOrder, setFormOrder] = useState(() => createDefaultOrderForm(authorName))
  const [formLog, setFormLog] = useState(() => createDefaultLogForm(null))

  const selectedOrder = useMemo(
    () => workOrders.find((w) => w.id === selectedId) || null,
    [workOrders, selectedId]
  )

  useEffect(() => {
    fetchWorkOrders()
  }, [])

  useEffect(() => {
    if (selectedId) {
      fetchLogs(selectedId)
      const currentOrder = workOrders.find((w) => w.id === selectedId)
      setFormLog(createDefaultLogForm(currentOrder))
    } else {
      setLogs([])
    }
  }, [selectedId])

  const fetchWorkOrders = async () => {
    setLoadingOrders(true)
    setErrorMsg('')
    const { data, error } = await supabase
      .from('work_orders')
      .select('*')
      .order('created_at', { ascending: false })

    if (error) {
      console.error('업무지시서 조회 실패:', error)
      setErrorMsg('업무지시서 목록을 불러오지 못했습니다. DB 테이블과 권한을 확인해 주세요.')
    } else {
      setWorkOrders(data || [])
    }
    setLoadingOrders(false)
  }

  const fetchLogs = async (workOrderId) => {
    setLoadingLogs(true)
    setErrorMsg('')
    const { data, error } = await supabase
      .from('work_order_logs')
      .select('*')
      .eq('work_order_id', workOrderId)
      .order('log_date', { ascending: false })
      .order('created_at', { ascending: false })

    if (error) {
      console.error('진행 보고 조회 실패:', error)
      setErrorMsg('진행 보고 이력을 불러오지 못했습니다.')
    } else {
      setLogs(data || [])
    }
    setLoadingLogs(false)
  }

  const handleOpenCreateModal = () => {
    setManageMode(false)
    setFormOrder(createDefaultOrderForm(authorName))
    setShowCreateModal(true)
  }

  const handleCategoryChange = (nextCategory) => {
    setFormOrder((prev) => ({
      ...prev,
      category: nextCategory,
      ...(nextCategory !== '잉크테스트' ? { source_ink: '', target_ink: '' } : {}),
      ...(nextCategory === '장비출고준비'
        ? {
            ink_no: prev.ink_no || DEFAULT_INK_NO,
            solvent_no: prev.solvent_no || DEFAULT_SOLVENT_NO
          }
        : {
            serial_numbers: [''],
            ink_no: '',
            solvent_no: '',
            delivery_date: '',
            order_sheet_image: '',
            order_sheet_name: ''
          })
    }))
  }

  const handleSerialChange = (index, value) => {
    setFormOrder((prev) => {
      const next = [...prev.serial_numbers]
      next[index] = value
      return { ...prev, serial_numbers: next }
    })
  }

  const handleAddSerialField = () => {
    setFormOrder((prev) => ({
      ...prev,
      serial_numbers: [...prev.serial_numbers, '']
    }))
  }

  const handleRemoveSerialField = (index) => {
    setFormOrder((prev) => {
      if (prev.serial_numbers.length <= 1) {
        return { ...prev, serial_numbers: [''] }
      }
      return {
        ...prev,
        serial_numbers: prev.serial_numbers.filter((_, i) => i !== index)
      }
    })
  }

  const handleOrderSheetFileChange = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      setFormOrder((prev) => ({
        ...prev,
        order_sheet_image: typeof reader.result === 'string' ? reader.result : '',
        order_sheet_name: file.name
      }))
    }
    reader.readAsDataURL(file)
  }

  const handleCreateOrder = async (e) => {
    e.preventDefault()
    if (!formOrder.title.trim() || submitting) return
    setSubmitting(true)
    setErrorMsg('')

    const cleanedSerials = formOrder.serial_numbers
      .map((s) => String(s).trim())
      .filter(Boolean)
    const inkNoVal = formOrder.ink_no.trim() || null
    const solventNoVal = formOrder.solvent_no.trim() || null
    const deliveryDateVal = formOrder.delivery_date || null
    const orderSheetImageVal = formOrder.order_sheet_image || null
    const orderSheetNameVal = formOrder.order_sheet_name || null

    const basePayload = {
      title: formOrder.title.trim(),
      category: formOrder.category,
      status: '진행중',
      company_name: formOrder.company_name.trim() || null,
      equipment_info: formOrder.equipment_info || DEFAULT_EQUIPMENT,
      source_ink: formOrder.source_ink.trim() || null,
      target_ink: formOrder.target_ink.trim() || null,
      base_viscosity: Number(formOrder.base_viscosity) || DEFAULT_VISCOSITY,
      base_pressure: Number(formOrder.base_pressure) || DEFAULT_PRESSURE,
      target_days: Number(formOrder.target_days) || 23,
      start_date: formOrder.start_date,
      assigned_to: formOrder.assigned_to.trim() || authorName,
      created_by: authorName,
      summary: formOrder.summary.trim() || null,
      extra_spec: {
        serial_numbers: cleanedSerials,
        ink_no: inkNoVal,
        solvent_no: solventNoVal,
        delivery_date: deliveryDateVal,
        order_sheet_image: orderSheetImageVal,
        order_sheet_name: orderSheetNameVal
      }
    }

    let { data, error } = await supabase
      .from('work_orders')
      .insert([
        {
          ...basePayload,
          serial_numbers: cleanedSerials,
          ink_no: inkNoVal,
          solvent_no: solventNoVal,
          delivery_date: deliveryDateVal,
          order_sheet_image: orderSheetImageVal,
          order_sheet_name: orderSheetNameVal
        }
      ])
      .select()
      .single()

    if (error) {
      const retry = await supabase
        .from('work_orders')
        .insert([basePayload])
        .select()
        .single()
      data = retry.data
      error = retry.error
    }

    setSubmitting(false)
    if (error) {
      console.error('업무지시서 등록 실패:', error)
      setErrorMsg('업무지시서 등록 중 오류가 발생했습니다.')
      return
    }

    setWorkOrders((prev) => [data, ...prev])
    setShowCreateModal(false)
    setFormOrder(createDefaultOrderForm(authorName))
    setSelectedId(data.id)
  }

  const handleDeleteOrder = async (e, order) => {
    e.stopPropagation()
    if (!order || deletingId) return

    const confirmed = window.confirm(
      `"${order.title}" 프로젝트를 DB에서 완전히 삭제하시겠습니까?\n연결된 진행 보고 이력도 함께 삭제되며 되돌릴 수 없습니다.`
    )
    if (!confirmed) return

    setDeletingId(order.id)
    setErrorMsg('')

    const { error } = await supabase
      .from('work_orders')
      .delete()
      .eq('id', order.id)

    setDeletingId(null)
    if (error) {
      console.error('업무지시서 삭제 실패:', error)
      setErrorMsg('프로젝트 삭제에 실패했습니다. DB 권한(RLS DELETE 정책)을 확인해 주세요.')
      return
    }

    setWorkOrders((prev) => prev.filter((item) => item.id !== order.id))
    if (selectedId === order.id) {
      setSelectedId(null)
    }
  }

  const handleStatusChange = async (newStatus) => {
    if (!selectedOrder) return
    const { error } = await supabase
      .from('work_orders')
      .update({ status: newStatus })
      .eq('id', selectedOrder.id)

    if (error) {
      console.error('상태 변경 실패:', error)
      setErrorMsg('상태 변경에 실패했습니다.')
      return
    }
    setWorkOrders((prev) =>
      prev.map((w) => (w.id === selectedOrder.id ? { ...w, status: newStatus } : w))
    )
  }

  const handleAddLog = async (e) => {
    e.preventDefault()
    if (!selectedOrder || submitting) return
    setSubmitting(true)
    setErrorMsg('')

    const isPrepOrder = selectedOrder.category === '장비출고준비'
    const settingDateVal = isPrepOrder ? (formLog.setting_date || null) : null
    const settingInkVal = isPrepOrder ? (formLog.setting_ink.trim() || null) : null
    const diluentVal = isPrepOrder ? (formLog.diluent.trim() || null) : null

    const nextDayCount = logs.length + 1
    const baseLogPayload = {
      work_order_id: selectedOrder.id,
      day_count: nextDayCount,
      log_date: formLog.log_date,
      author: authorName,
      leak_status: formLog.leak_status,
      leak_location: formLog.leak_location.trim() || null,
      position_status: formLog.position_status,
      position_detail: formLog.position_detail.trim() || null,
      viscosity: formLog.viscosity !== '' ? Number(formLog.viscosity) : null,
      pressure: formLog.pressure !== '' ? Number(formLog.pressure) : null,
      modulation_v: formLog.modulation_v !== '' ? Number(formLog.modulation_v) : null,
      print_quality: formLog.print_quality,
      note: formLog.note.trim() || null
    }

    let { data, error } = await supabase
      .from('work_order_logs')
      .insert([
        {
          ...baseLogPayload,
          setting_date: settingDateVal,
          setting_ink: settingInkVal,
          diluent: diluentVal
        }
      ])
      .select()
      .single()

    if (error && isPrepOrder) {
      const mergedNote = [
        settingDateVal ? `Setting 일자: ${settingDateVal}` : '',
        settingInkVal ? `Setting 잉크: ${settingInkVal}` : '',
        diluentVal ? `희석제: ${diluentVal}` : '',
        baseLogPayload.note || ''
      ]
        .filter(Boolean)
        .join('\n')

      const retry = await supabase
        .from('work_order_logs')
        .insert([{ ...baseLogPayload, note: mergedNote || null }])
        .select()
        .single()
      data = retry.data
      error = retry.error
    }

    setSubmitting(false)
    if (error) {
      console.error('보고 등록 실패:', error)
      setErrorMsg('일일 보고 저장에 실패했습니다.')
      return
    }

    setLogs((prev) => [data, ...prev])
    setFormLog(createDefaultLogForm(selectedOrder))
  }

  const handleDeleteLog = async (logId) => {
    const { error } = await supabase
      .from('work_order_logs')
      .delete()
      .eq('id', logId)

    if (error) {
      console.error('보고 삭제 실패:', error)
      setErrorMsg('보고 삭제 중 오류가 발생했습니다.')
      return
    }
    setLogs((prev) => prev.filter((item) => item.id !== logId))
  }

  const filteredOrders = useMemo(() => {
    return workOrders.filter((w) => {
      const matchStatus = statusFilter === '전체' || w.status === statusFilter
      const q = searchQuery.trim().toLowerCase()
      const matchQuery =
        !q ||
        (w.title || '').toLowerCase().includes(q) ||
        (w.company_name || '').toLowerCase().includes(q) ||
        (w.equipment_info || '').toLowerCase().includes(q) ||
        (w.assigned_to || '').toLowerCase().includes(q)
      return matchStatus && matchQuery
    })
  }, [workOrders, statusFilter, searchQuery])

  if (selectedOrder) {
    const isPrepOrder = selectedOrder.category === '장비출고준비'
    const baseVisc = Number(selectedOrder.base_viscosity) || DEFAULT_VISCOSITY
    const basePress = Number(selectedOrder.base_pressure) || DEFAULT_PRESSURE
    const targetDays = Number(selectedOrder.target_days) || 23
    const progressPct = Math.min(100, Math.round((logs.length / targetDays) * 100))
    const inkDisplay = getInkDisplay(selectedOrder)
    const serialList = getSerialList(selectedOrder)
    const inkNoDisplay = getSpecValue(selectedOrder, 'ink_no')
    const solventNoDisplay = getSpecValue(selectedOrder, 'solvent_no')
    const deliveryDateDisplay = getSpecValue(selectedOrder, 'delivery_date')
    const orderSheetImage = getSpecValue(selectedOrder, 'order_sheet_image')
    const orderSheetName = getSpecValue(selectedOrder, 'order_sheet_name')

    const leakIssues = logs.filter((l) => l.leak_status !== '없음').length
    const posIssues = logs.filter((l) => l.position_status !== '정상').length

    const validVisc = logs.map((l) => Number(l.viscosity)).filter((v) => !Number.isNaN(v) && v > 0)
    const validPress = logs.map((l) => Number(l.pressure)).filter((p) => !Number.isNaN(p) && p > 0)

    const avgVisc =
      validVisc.length > 0
        ? Math.round(validVisc.reduce((a, b) => a + b, 0) / validVisc.length)
        : baseVisc
    const avgPress =
      validPress.length > 0
        ? (validPress.reduce((a, b) => a + b, 0) / validPress.length).toFixed(2)
        : basePress.toFixed(2)

    return (
      <div style={styles.page}>
        {errorMsg && <div style={styles.errorBox}>{errorMsg}</div>}

        <div style={styles.headerRow}>
          <button type="button" onClick={() => setSelectedId(null)} style={styles.btnSecondary}>
            <ArrowLeft size={16} />
            업무지시서 목록으로
          </button>

          <div style={styles.buttonRow}>
            <span style={{ fontSize: '12px', color: '#64748b' }}>상태 변경:</span>
            {['진행중', '주의', '완료'].map((st) => {
              const active = selectedOrder.status === st
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => handleStatusChange(st)}
                  style={{
                    padding: '6px 12px',
                    borderRadius: '8px',
                    fontSize: '12px',
                    fontWeight: '600',
                    cursor: 'pointer',
                    border: active ? '1px solid #0f172a' : '1px solid #cbd5e1',
                    backgroundColor: active ? '#0f172a' : '#ffffff',
                    color: active ? '#ffffff' : '#475569'
                  }}
                >
                  {st}
                </button>
              )
            })}
          </div>
        </div>

        <div style={styles.panel}>
          <div style={styles.headerRow}>
            <div style={{ flex: 1, minWidth: '280px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '6px' }}>
                <span style={getStatusBadgeStyle(selectedOrder.status)}>{selectedOrder.status}</span>
                <span style={{ fontSize: '12px', color: '#64748b', fontWeight: '500' }}>
                  {selectedOrder.category} · {selectedOrder.company_name || '미지정'} · {selectedOrder.equipment_info || '장비 미지정'}
                </span>
              </div>
              <h1 style={{ margin: 0, fontSize: '20px', fontWeight: '700', color: '#0f172a' }}>
                {selectedOrder.title}
              </h1>
              {selectedOrder.summary && (
                <p style={{ margin: '6px 0 0 0', fontSize: '13px', color: '#475569' }}>
                  {selectedOrder.summary}
                </p>
              )}
              {serialList.length > 0 && (
                <div style={{ marginTop: '10px', display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '12px', fontWeight: '600', color: '#475569' }}>출고 장비 S/N:</span>
                  {serialList.map((sn, idx) => (
                    <span
                      key={`${sn}-${idx}`}
                      style={{
                        padding: '2px 8px',
                        borderRadius: '6px',
                        backgroundColor: '#f1f5f9',
                        border: '1px solid #cbd5e1',
                        fontSize: '12px',
                        fontWeight: '600',
                        color: '#0f172a'
                      }}
                    >
                      {sn}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div style={{ fontSize: '12px', color: '#475569', textAlign: 'right', lineHeight: '1.65' }}>
              <div>담당자: <strong style={{ color: '#0f172a' }}>{selectedOrder.assigned_to || authorName}</strong></div>
              {inkDisplay && (
                <div>
                  잉크: <strong>{inkDisplay}</strong>
                </div>
              )}
              {inkNoDisplay && (
                <div>
                  잉크 넘버: <strong>{inkNoDisplay}</strong>
                </div>
              )}
              {solventNoDisplay && (
                <div>
                  솔벤트 넘버: <strong>{solventNoDisplay}</strong>
                </div>
              )}
              {deliveryDateDisplay && (
                <div>
                  납품 예정일: <strong>{deliveryDateDisplay}</strong>
                </div>
              )}
              {orderSheetImage && (
                <div style={{ marginTop: '6px', display: 'flex', justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewOrderSheet({
                        src: orderSheetImage,
                        name: orderSheetName || '발주서 사진'
                      })
                    }
                    style={styles.thumbBtn}
                    title="클릭하여 발주서 사진 크게 보기"
                  >
                    <img
                      src={orderSheetImage}
                      alt="발주서 썸네일"
                      style={{
                        width: '28px',
                        height: '28px',
                        borderRadius: '5px',
                        objectFit: 'cover',
                        border: '1px solid #cbd5e1'
                      }}
                    />
                    <ImageIcon size={13} color="#2563eb" />
                    <span>발주서 보기</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          <div style={styles.kpiGrid}>
            <div style={styles.kpiCard}>
              <div style={styles.kpiLabel}>진행 현황</div>
              <div style={styles.kpiValue}>{logs.length} / {targetDays}일 ({progressPct}%)</div>
            </div>
            <div style={styles.kpiCard}>
              <div style={styles.kpiLabel}>누유 / 대전 포지션 이상</div>
              <div style={styles.kpiValue}>
                누유 <span style={{ color: leakIssues > 0 ? '#dc2626' : '#15803d' }}>{leakIssues}건</span> · 이탈{' '}
                <span style={{ color: posIssues > 0 ? '#d97706' : '#15803d' }}>{posIssues}건</span>
              </div>
            </div>
            <div style={styles.kpiCard}>
              <div style={styles.kpiLabel}>평균 점도</div>
              <div style={styles.kpiValue}>
                {avgVisc} <span style={{ fontSize: '12px', fontWeight: '500', color: '#64748b' }}>ms</span>
              </div>
            </div>
            <div style={styles.kpiCard}>
              <div style={styles.kpiLabel}>평균 압력</div>
              <div style={styles.kpiValue}>
                {avgPress} <span style={{ fontSize: '12px', fontWeight: '500', color: '#64748b' }}>bar</span>
              </div>
            </div>
          </div>
        </div>

        <div style={styles.subTabs}>
          <button
            type="button"
            onClick={() => setActiveTab('feed')}
            style={{
              padding: '10px 16px',
              border: 'none',
              borderBottom: activeTab === 'feed' ? '2px solid #2563eb' : '2px solid transparent',
              backgroundColor: 'transparent',
              color: activeTab === 'feed' ? '#2563eb' : '#64748b',
              fontWeight: '600',
              fontSize: '13px',
              cursor: 'pointer'
            }}
          >
            진행 보고 피드 ({logs.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('metrics')}
            style={{
              padding: '10px 16px',
              border: 'none',
              borderBottom: activeTab === 'metrics' ? '2px solid #2563eb' : '2px solid transparent',
              backgroundColor: 'transparent',
              color: activeTab === 'metrics' ? '#2563eb' : '#64748b',
              fontWeight: '600',
              fontSize: '13px',
              cursor: 'pointer'
            }}
          >
            점도(ms) · 압력(bar) 누적표
          </button>
        </div>

        {activeTab === 'feed' ? (
          <div style={styles.detailLayout}>
            <form onSubmit={handleAddLog} style={{ ...styles.panel, display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <h2 style={{ margin: 0, fontSize: '15px', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Send size={16} color="#2563eb" />
                진행 사항 보고 등록
              </h2>

              <div style={styles.formGroup}>
                <label style={styles.label}>점검 일자</label>
                <input
                  type="date"
                  value={formLog.log_date}
                  onChange={(e) => setFormLog({ ...formLog, log_date: e.target.value })}
                  style={styles.input}
                />
              </div>

              {isPrepOrder && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', padding: '12px', backgroundColor: '#f8fafc', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                  <div style={styles.formGroup}>
                    <label style={styles.label}>Setting 일자</label>
                    <input
                      type="date"
                      value={formLog.setting_date}
                      onChange={(e) => setFormLog({ ...formLog, setting_date: e.target.value })}
                      style={styles.input}
                    />
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                    <div style={styles.formGroup}>
                      <label style={styles.label}>Setting 잉크</label>
                      <input
                        type="text"
                        value={formLog.setting_ink}
                        onChange={(e) => setFormLog({ ...formLog, setting_ink: e.target.value })}
                        placeholder="예: CMS INK"
                        style={styles.input}
                      />
                    </div>
                    <div style={styles.formGroup}>
                      <label style={styles.label}>희석제</label>
                      <input
                        type="text"
                        value={formLog.diluent}
                        onChange={(e) => setFormLog({ ...formLog, diluent: e.target.value })}
                        placeholder="예: 솔벤트/희석제명"
                        style={styles.input}
                      />
                    </div>
                  </div>
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div style={styles.formGroup}>
                  <label style={styles.label}>점도 (단위: ms)</label>
                  <input
                    type="number"
                    step="1"
                    value={formLog.viscosity}
                    onChange={(e) => setFormLog({ ...formLog, viscosity: e.target.value })}
                    style={styles.input}
                  />
                </div>
                <div style={styles.formGroup}>
                  <label style={styles.label}>압력 (단위: bar)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={formLog.pressure}
                    onChange={(e) => setFormLog({ ...formLog, pressure: e.target.value })}
                    style={styles.input}
                  />
                </div>
              </div>

              <div style={styles.formGroup}>
                <label style={styles.label}>잉크 누유</label>
                <div style={styles.choiceGrid3}>
                  {['없음', '미세맺힘', '누유발생'].map((opt) => {
                    const active = formLog.leak_status === opt
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setFormLog({ ...formLog, leak_status: opt })}
                        style={{
                          padding: '8px 6px',
                          borderRadius: '8px',
                          fontSize: '12px',
                          fontWeight: '600',
                          cursor: 'pointer',
                          border: active ? '1px solid #0f172a' : '1px solid #cbd5e1',
                          backgroundColor: active ? '#0f172a' : '#f8fafc',
                          color: active ? '#ffffff' : '#334155'
                        }}
                      >
                        {opt}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div style={styles.formGroup}>
                <label style={styles.label}>대전 시 Ink Position</label>
                <div style={styles.choiceGrid3}>
                  {['정상', '미세이탈', '이탈(보정필요)'].map((opt) => {
                    const active = formLog.position_status === opt
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setFormLog({ ...formLog, position_status: opt })}
                        style={{
                          padding: '8px 6px',
                          borderRadius: '8px',
                          fontSize: '12px',
                          fontWeight: '600',
                          cursor: 'pointer',
                          border: active ? '1px solid #0f172a' : '1px solid #cbd5e1',
                          backgroundColor: active ? '#0f172a' : '#f8fafc',
                          color: active ? '#ffffff' : '#334155'
                        }}
                      >
                        {opt}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div style={styles.formGroup}>
                <label style={styles.label}>인쇄 퀄리티</label>
                <div style={styles.choiceGrid3}>
                  {['양호', '보통', '불량'].map((opt) => {
                    const active = formLog.print_quality === opt
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setFormLog({ ...formLog, print_quality: opt })}
                        style={{
                          padding: '8px 6px',
                          borderRadius: '8px',
                          fontSize: '12px',
                          fontWeight: '600',
                          cursor: 'pointer',
                          border: active ? '1px solid #0f172a' : '1px solid #cbd5e1',
                          backgroundColor: active ? '#0f172a' : '#f8fafc',
                          color: active ? '#ffffff' : '#334155'
                        }}
                      >
                        {opt}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div style={styles.formGroup}>
                <label style={styles.label}>진행 사항 / 점도·포지션 특이사항</label>
                <textarea
                  rows={3}
                  value={formLog.note}
                  onChange={(e) => setFormLog({ ...formLog, note: e.target.value })}
                  placeholder="누유 여부, 대전 시 포지션 편향 방향, 점도 변동 및 조치 내용 기입"
                  style={styles.textarea}
                />
              </div>

              <button type="submit" disabled={submitting} style={{ ...styles.btnPrimary, justifyContent: 'center', width: '100%' }}>
                {submitting ? '저장 중...' : '보고 등록'}
              </button>
            </form>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {(serialList.length > 0 || inkNoDisplay || solventNoDisplay) && (
                <div
                  style={{
                    ...styles.panel,
                    padding: '12px 16px',
                    backgroundColor: '#f8fafc',
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    gap: '12px',
                    fontSize: '12px',
                    color: '#334155'
                  }}
                >
                  {serialList.length > 0 && (
                    <div>
                      <span style={{ color: '#64748b' }}>S/N: </span>
                      <strong style={{ color: '#0f172a' }}>{serialList.join(', ')}</strong>
                    </div>
                  )}
                  {inkNoDisplay && (
                    <div>
                      <span style={{ color: '#64748b' }}>잉크 넘버: </span>
                      <strong style={{ color: '#0f172a' }}>{inkNoDisplay}</strong>
                    </div>
                  )}
                  {solventNoDisplay && (
                    <div>
                      <span style={{ color: '#64748b' }}>솔벤트 넘버: </span>
                      <strong style={{ color: '#0f172a' }}>{solventNoDisplay}</strong>
                    </div>
                  )}
                </div>
              )}

              {loadingLogs ? (
                <div style={{ ...styles.panel, textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
                  보고 이력을 불러오는 중입니다...
                </div>
              ) : logs.length === 0 ? (
                <div style={{ ...styles.panel, textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
                  등록된 진행 보고가 없습니다. 좌측 폼에서 첫 점검 결과를 등록해 주세요.
                </div>
              ) : (
                logs.map((log, idx) => {
                  const viscVal = log.viscosity != null ? Number(log.viscosity) : null
                  const pressVal = log.pressure != null ? Number(log.pressure) : null
                  const viscDiff = viscVal != null ? viscVal - baseVisc : null
                  const pressDiff = pressVal != null ? (pressVal - basePress).toFixed(2) : null
                  const logSettingDate = log.setting_date || null
                  const logSettingInk = log.setting_ink || null
                  const logDiluent = log.diluent || null

                  return (
                    <div key={log.id} style={{ ...styles.panel, padding: '16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '8px', paddingBottom: '10px', borderBottom: '1px solid #f1f5f9' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span style={{ padding: '2px 8px', borderRadius: '6px', backgroundColor: '#0f172a', color: '#ffffff', fontSize: '11px', fontWeight: '700' }}>
                            #{logs.length - idx}
                          </span>
                          <span style={{ fontSize: '14px', fontWeight: '700', color: '#0f172a' }}>{log.log_date}</span>
                          <span style={{ fontSize: '12px', color: '#64748b' }}>작성: {log.author || authorName}</span>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', fontSize: '11px', fontWeight: '600' }}>
                          <span style={{
                            padding: '3px 8px',
                            borderRadius: '6px',
                            backgroundColor: log.leak_status === '없음' ? '#dcfce7' : '#fee2e2',
                            color: log.leak_status === '없음' ? '#166534' : '#991b1b'
                          }}>
                            누유: {log.leak_status}
                          </span>
                          <span style={{
                            padding: '3px 8px',
                            borderRadius: '6px',
                            backgroundColor: log.position_status === '정상' ? '#dcfce7' : '#fef3c7',
                            color: log.position_status === '정상' ? '#166534' : '#92400e'
                          }}>
                            대전 포지션: {log.position_status}
                          </span>
                          <span style={{ padding: '3px 8px', borderRadius: '6px', backgroundColor: '#f1f5f9', color: '#334155' }}>
                            품질: {log.print_quality}
                          </span>
                          {(isAdmin || log.author === authorName) && (
                            <button
                              type="button"
                              onClick={() => handleDeleteLog(log.id)}
                              title="삭제"
                              style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#94a3b8', padding: '2px' }}
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </div>

                      {(serialList.length > 0 || inkNoDisplay || solventNoDisplay) && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', fontSize: '12px', color: '#475569' }}>
                          {serialList.length > 0 && (
                            <div>
                              <span>S/N: </span>
                              <strong style={{ color: '#0f172a' }}>{serialList.join(', ')}</strong>
                            </div>
                          )}
                          {inkNoDisplay && (
                            <div>
                              <span>잉크 넘버: </span>
                              <strong style={{ color: '#0f172a' }}>{inkNoDisplay}</strong>
                            </div>
                          )}
                          {solventNoDisplay && (
                            <div>
                              <span>솔벤트 넘버: </span>
                              <strong style={{ color: '#0f172a' }}>{solventNoDisplay}</strong>
                            </div>
                          )}
                        </div>
                      )}

                      {(logSettingDate || logSettingInk || logDiluent) && (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '8px', backgroundColor: '#eff6ff', padding: '8px 12px', borderRadius: '8px', fontSize: '12px', color: '#1e3a8a' }}>
                          {logSettingDate && (
                            <div>
                              <span>Setting 일자: </span>
                              <strong>{logSettingDate}</strong>
                            </div>
                          )}
                          {logSettingInk && (
                            <div>
                              <span>Setting 잉크: </span>
                              <strong>{logSettingInk}</strong>
                            </div>
                          )}
                          {logDiluent && (
                            <div>
                              <span>희석제: </span>
                              <strong>{logDiluent}</strong>
                            </div>
                          )}
                        </div>
                      )}

                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '8px', backgroundColor: '#f8fafc', padding: '10px 12px', borderRadius: '8px', fontSize: '12px' }}>
                        <div>
                          <span style={{ color: '#64748b' }}>점도: </span>
                          <strong>{viscVal != null ? `${viscVal} ms` : '-'}</strong>
                          {viscDiff != null && (
                            <span style={{ color: '#64748b', marginLeft: '4px' }}>
                              ({viscDiff >= 0 ? `+${viscDiff}` : viscDiff} ms)
                            </span>
                          )}
                        </div>
                        <div>
                          <span style={{ color: '#64748b' }}>압력: </span>
                          <strong>{pressVal != null ? `${pressVal} bar` : '-'}</strong>
                          {pressDiff != null && (
                            <span style={{ color: '#64748b', marginLeft: '4px' }}>
                              ({Number(pressDiff) >= 0 ? `+${pressDiff}` : pressDiff} bar)
                            </span>
                          )}
                        </div>
                      </div>

                      {log.note && (
                        <p style={{ margin: 0, fontSize: '13px', color: '#334155', whiteSpace: 'pre-line', lineHeight: '1.5' }}>
                          {log.note}
                        </p>
                      )}
                    </div>
                  )
                })
              )}
            </div>
          </div>
        ) : (
          <div style={styles.tableWrap}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>일자</th>
                  <th style={styles.th}>점도 (ms)</th>
                  <th style={styles.th}>기준 대비 편차</th>
                  <th style={styles.th}>압력 (bar)</th>
                  <th style={styles.th}>누유</th>
                  <th style={styles.th}>대전 Ink Position</th>
                  <th style={styles.th}>인쇄 품질</th>
                  <th style={styles.th}>비고</th>
                </tr>
              </thead>
              <tbody>
                {logs.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ ...styles.td, textAlign: 'center', color: '#64748b', padding: '24px' }}>
                      누적 데이터가 없습니다.
                    </td>
                  </tr>
                ) : (
                  logs.map((log) => {
                    const viscVal = log.viscosity != null ? Number(log.viscosity) : null
                    const diff = viscVal != null ? viscVal - baseVisc : null
                    return (
                      <tr key={log.id}>
                        <td style={styles.td}><strong>{log.log_date}</strong></td>
                        <td style={styles.td}><strong>{viscVal != null ? `${viscVal} ms` : '-'}</strong></td>
                        <td style={styles.td}>{diff != null ? `${diff >= 0 ? `+${diff}` : diff} ms` : '-'}</td>
                        <td style={styles.td}><strong>{log.pressure != null ? `${Number(log.pressure)} bar` : '-'}</strong></td>
                        <td style={styles.td}>{log.leak_status}</td>
                        <td style={styles.td}>{log.position_status}</td>
                        <td style={styles.td}>{log.print_quality}</td>
                        <td style={styles.td}>{log.note || '-'}</td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        {previewOrderSheet && (
          <div style={styles.modalOverlay} onClick={() => setPreviewOrderSheet(null)}>
            <div style={styles.imageModalCard} onClick={(e) => e.stopPropagation()}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
                <h3 style={{ margin: 0, fontSize: '15px', fontWeight: '700', color: '#0f172a' }}>
                  {previewOrderSheet.name}
                </h3>
                <button
                  type="button"
                  onClick={() => setPreviewOrderSheet(null)}
                  style={styles.deleteBadgeBtn}
                  title="닫기"
                >
                  <X size={14} />
                </button>
              </div>
              <img
                src={previewOrderSheet.src}
                alt={previewOrderSheet.name}
                style={{
                  width: '100%',
                  maxHeight: '75vh',
                  objectFit: 'contain',
                  borderRadius: '8px',
                  border: '1px solid #e2e8f0',
                  backgroundColor: '#f8fafc'
                }}
              />
            </div>
          </div>
        )}
      </div>
    )
  }

  return (
    <div style={styles.page}>
      <div style={styles.headerRow}>
        <div style={styles.titleGroup}>
          <h1 style={styles.pageTitle}>
            <ClipboardList size={22} color="#2563eb" />
            업무지시서
          </h1>
          <p style={styles.pageSubtitle}>
            프로젝트별 진행 보고 및 점검 데이터 관리
          </p>
        </div>

        <div style={styles.buttonRow}>
          <button
            type="button"
            onClick={() => setManageMode((prev) => !prev)}
            style={manageMode ? styles.btnManageActive : styles.btnSecondary}
          >
            {manageMode ? '관리 완료' : '관리'}
          </button>
          <button type="button" onClick={fetchWorkOrders} style={styles.btnSecondary}>
            <RefreshCw size={15} />
            새로고침
          </button>
          <button type="button" onClick={handleOpenCreateModal} style={styles.btnPrimary}>
            <Plus size={15} />
            새 업무지시서
          </button>
        </div>
      </div>

      {errorMsg && <div style={styles.errorBox}>{errorMsg}</div>}

      <div style={styles.filterBar}>
        <div style={styles.filterTabs}>
          {['전체', '진행중', '주의', '완료'].map((tab) => {
            const active = statusFilter === tab
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                style={{
                  padding: '6px 12px',
                  borderRadius: '8px',
                  border: 'none',
                  fontSize: '12px',
                  fontWeight: '600',
                  cursor: 'pointer',
                  backgroundColor: active ? '#0f172a' : '#f1f5f9',
                  color: active ? '#ffffff' : '#475569'
                }}
              >
                {tab}
              </button>
            )
          })}
        </div>

        <div style={styles.searchBox}>
          <Search size={15} color="#94a3b8" style={{ position: 'absolute', left: '10px', top: '9px' }} />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="업무명, 거래처, 장비, 담당자 검색..."
            style={styles.searchInput}
          />
        </div>
      </div>

      {loadingOrders ? (
        <div style={{ ...styles.panel, textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
          업무지시서를 불러오는 중입니다...
        </div>
      ) : filteredOrders.length === 0 ? (
        <div style={{ ...styles.panel, textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
          등록된 업무지시서가 없습니다. &ldquo;새 업무지시서&rdquo; 버튼으로 추가해 주세요.
        </div>
      ) : (
        <div style={styles.grid3}>
          {filteredOrders.map((order) => {
            const cardDeliveryDate = getSpecValue(order, 'delivery_date')
            const cardSerials = getSerialList(order)
            return (
              <div
                key={order.id}
                onClick={() => {
                  if (!manageMode) setSelectedId(order.id)
                }}
                style={manageMode ? styles.cardManage : styles.card}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginBottom: '10px' }}>
                    <span style={getStatusBadgeStyle(order.status)}>{order.status}</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ fontSize: '12px', color: '#94a3b8' }}>
                        {cardDeliveryDate ? `납품예정 ${cardDeliveryDate}` : order.start_date}
                      </span>
                      {manageMode && (
                        <button
                          type="button"
                          disabled={deletingId === order.id}
                          onClick={(e) => handleDeleteOrder(e, order)}
                          title="프로젝트 완전 삭제"
                          style={styles.deleteBadgeBtn}
                        >
                          <X size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                  <h2 style={{ margin: '0 0 6px 0', fontSize: '16px', fontWeight: '700', color: '#0f172a' }}>
                    {order.title}
                  </h2>
                  <div style={{ fontSize: '12px', color: '#64748b', marginBottom: '6px' }}>
                    {order.company_name || '-'} · {order.equipment_info || '-'}
                  </div>
                  {cardSerials.length > 0 && (
                    <div style={{ fontSize: '12px', color: '#334155', marginBottom: '6px' }}>
                      S/N: <strong>{cardSerials.join(', ')}</strong>
                    </div>
                  )}
                  {order.summary && (
                    <p style={{ margin: 0, fontSize: '12px', color: '#475569', lineHeight: '1.5' }}>
                      {order.summary}
                    </p>
                  )}
                </div>

                <div style={{ paddingTop: '12px', borderTop: '1px solid #f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '12px' }}>
                  <span style={{ color: '#64748b' }}>
                    담당: {order.assigned_to || authorName}
                  </span>
                  <span style={{ color: manageMode ? '#dc2626' : '#2563eb', fontWeight: '600' }}>
                    {manageMode ? '우측 상단 X로 삭제' : '보고 열기 →'}
                  </span>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {showCreateModal && (
        <div style={styles.modalOverlay}>
          <form onSubmit={handleCreateOrder} style={styles.modalCard}>
            <h2 style={{ margin: 0, fontSize: '17px', fontWeight: '700', color: '#0f172a' }}>
              새 업무지시서 등록
            </h2>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 150px', gap: '10px' }}>
              <div style={styles.formGroup}>
                <label style={styles.label}>업무지시서 제목 *</label>
                <input
                  type="text"
                  required
                  value={formOrder.title}
                  onChange={(e) => setFormOrder({ ...formOrder, title: e.target.value })}
                  placeholder="예: JET2Neo 출고 준비 또는 CMS INK 테스트"
                  style={styles.input}
                />
              </div>
              <div style={styles.formGroup}>
                <label style={styles.label}>업무 구분</label>
                <select
                  value={formOrder.category}
                  onChange={(e) => handleCategoryChange(e.target.value)}
                  style={styles.select}
                >
                  {CATEGORY_OPTIONS.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <div style={styles.formGroup}>
                <label style={styles.label}>거래처 / 장소</label>
                <input
                  type="text"
                  value={formOrder.company_name}
                  onChange={(e) => setFormOrder({ ...formOrder, company_name: e.target.value })}
                  style={styles.input}
                />
              </div>
              <div style={styles.formGroup}>
                <label style={styles.label}>대상 장비</label>
                <select
                  value={formOrder.equipment_info}
                  onChange={(e) => setFormOrder({ ...formOrder, equipment_info: e.target.value })}
                  style={styles.select}
                >
                  {EQUIPMENT_OPTIONS.map((eq) => (
                    <option key={eq} value={eq}>{eq}</option>
                  ))}
                </select>
              </div>
            </div>

            {formOrder.category === '잉크테스트' && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div style={styles.formGroup}>
                  <label style={styles.label}>기존 잉크</label>
                  <input
                    type="text"
                    value={formOrder.source_ink}
                    onChange={(e) => setFormOrder({ ...formOrder, source_ink: e.target.value })}
                    placeholder="예: CHEEF INK"
                    style={styles.input}
                  />
                </div>
                <div style={styles.formGroup}>
                  <label style={styles.label}>신규 / 대상 잉크</label>
                  <input
                    type="text"
                    value={formOrder.target_ink}
                    onChange={(e) => setFormOrder({ ...formOrder, target_ink: e.target.value })}
                    placeholder="예: CMS INK"
                    style={styles.input}
                  />
                </div>
              </div>
            )}

            {formOrder.category === '장비출고준비' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', padding: '12px', backgroundColor: '#f8fafc', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                <div style={styles.formGroup}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <label style={styles.label}>출고 장비 S/N</label>
                    <button type="button" onClick={handleAddSerialField} style={styles.btnSmallSecondary}>
                      <Plus size={13} />
                      S/N 추가
                    </button>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {formOrder.serial_numbers.map((sn, idx) => (
                      <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <input
                          type="text"
                          value={sn}
                          onChange={(e) => handleSerialChange(idx, e.target.value)}
                          placeholder={`출고 장비 S/N #${idx + 1}`}
                          style={styles.input}
                        />
                        {formOrder.serial_numbers.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveSerialField(idx)}
                            title="S/N 항목 제거"
                            style={{ ...styles.btnSmallSecondary, padding: '8px' }}
                          >
                            <X size={14} />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div style={styles.formGroup}>
                    <label style={styles.label}>잉크 넘버</label>
                    <input
                      type="text"
                      value={formOrder.ink_no}
                      onChange={(e) => setFormOrder({ ...formOrder, ink_no: e.target.value })}
                      placeholder={DEFAULT_INK_NO}
                      style={styles.input}
                    />
                  </div>
                  <div style={styles.formGroup}>
                    <label style={styles.label}>솔벤트 넘버</label>
                    <input
                      type="text"
                      value={formOrder.solvent_no}
                      onChange={(e) => setFormOrder({ ...formOrder, solvent_no: e.target.value })}
                      placeholder={DEFAULT_SOLVENT_NO}
                      style={styles.input}
                    />
                  </div>
                </div>

                <div style={styles.formGroup}>
                  <label style={styles.label}>납품 예정일</label>
                  <input
                    type="date"
                    value={formOrder.delivery_date}
                    onChange={(e) => setFormOrder({ ...formOrder, delivery_date: e.target.value })}
                    style={styles.input}
                  />
                </div>

                <div style={styles.formGroup}>
                  <label style={styles.label}>발주서 사진 등록</label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleOrderSheetFileChange}
                    style={{ fontSize: '12px', color: '#334155' }}
                  />
                  {formOrder.order_sheet_image && (
                    <div style={{ marginTop: '4px' }}>
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewOrderSheet({
                            src: formOrder.order_sheet_image,
                            name: formOrder.order_sheet_name || '발주서 미리보기'
                          })
                        }
                        style={styles.thumbBtn}
                      >
                        <img
                          src={formOrder.order_sheet_image}
                          alt="발주서 미리보기 썸네일"
                          style={{
                            width: '28px',
                            height: '28px',
                            borderRadius: '5px',
                            objectFit: 'cover',
                            border: '1px solid #cbd5e1'
                          }}
                        />
                        <span>{formOrder.order_sheet_name || '미리보기'}</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            <div style={styles.formGroup}>
              <label style={styles.label}>지시 내용 및 목표</label>
              <textarea
                rows={3}
                value={formOrder.summary}
                onChange={(e) => setFormOrder({ ...formOrder, summary: e.target.value })}
                placeholder="핵심 점검 사항과 진행 목표를 입력하세요."
                style={styles.textarea}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '4px' }}>
              <button type="button" onClick={() => setShowCreateModal(false)} style={styles.btnSecondary}>
                취소
              </button>
              <button type="submit" disabled={submitting} style={styles.btnPrimary}>
                {submitting ? '등록 중...' : '등록'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}