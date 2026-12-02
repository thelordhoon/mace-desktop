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
  Image as ImageIcon,
  FileText,
  CheckCircle2,
  Circle,
  ExternalLink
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
const ORDER_SHEET_ACCEPT = 'image/*,application/pdf,.pdf'
const WORK_ORDER_BUCKET = 'work-orders'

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
    padding: '5px 10px 5px 6px',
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
  previewModalCard: {
    backgroundColor: '#ffffff',
    borderRadius: '12px',
    width: '100%',
    maxWidth: '860px',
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

function isPdfFile(fileName = '', fileUrl = '') {
  const lowerName = String(fileName || '').toLowerCase()
  const lowerUrl = String(fileUrl || '').toLowerCase()
  return (
    lowerName.endsWith('.pdf') ||
    lowerUrl.startsWith('data:application/pdf') ||
    lowerUrl.includes('.pdf')
  )
}

function normalizeStatus(status) {
  return status === '완료' ? '완료' : '진행중'
}

function getStatusBadgeStyle(status) {
  if (status === '완료') {
    return {
      padding: '3px 10px',
      borderRadius: '999px',
      fontSize: '12px',
      fontWeight: '600',
      backgroundColor: '#dcfce7',
      color: '#166534',
      border: '1px solid #bbf7d0'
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

function splitSerialValues(raw) {
  if (!raw) return []
  const items = Array.isArray(raw) ? raw : [raw]
  return items
    .flatMap((entry) => String(entry ?? '').split(','))
    .map((s) => s.trim())
    .filter(Boolean)
}

function getSerialList(order) {
  const fromList = splitSerialValues(getSpecValue(order, 'serial_numbers'))
  if (fromList.length > 0) {
    return fromList
  }
  return splitSerialValues(getSpecValue(order, 'serial_no'))
}

function createDefaultOrderForm(authorName) {
  return {
    title: '',
    category: '잉크테스트',
    company_name: '(주)메이쓰 테스트벤치',
    equipment_info: DEFAULT_EQUIPMENT,
    source_ink: 'CHEEF INK',
    target_ink: 'CMS INK',
    serial_no: '',
    inspect_ink_no: '',
    serial_numbers: [''],
    ink_no: DEFAULT_INK_NO,
    solvent_no: DEFAULT_SOLVENT_NO,
    delivery_date: '',
    accessories: '',
    order_sheet_file: null,
    order_sheet_preview: '',
    order_sheet_url: '',
    order_sheet_name: '',
    base_viscosity: DEFAULT_VISCOSITY,
    base_pressure: DEFAULT_PRESSURE,
    target_days: 23,
    work_date: new Date().toISOString().slice(0, 10),
    is_same_day: true,
    start_date: new Date().toISOString().slice(0, 10),
    assigned_to: authorName,
    summary: ''
  }
}

function createDefaultLogForm(order) {
  const serials = getSerialList(order)
  return {
    serial_no: serials[0] || '',
    log_date: new Date().toISOString().slice(0, 10),
    setting_date: new Date().toISOString().slice(0, 10),
    setting_ink: getSpecValue(order, 'ink_no') || '',
    diluent: getSpecValue(order, 'solvent_no') || '',
    accessories: getSpecValue(order, 'accessories') || '',
    leak_status: '없음',
    leak_location: '',
    position_status: '정상',
    position_detail: '',
    viscosity: Number(order?.base_viscosity) || DEFAULT_VISCOSITY,
    pressure: Number(order?.base_pressure) || DEFAULT_PRESSURE,
    modulation_v: '',
    print_quality: '양호',
    is_ready: false,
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

function createInitialPrepForms(order) {
  const serials = getSerialList(order)
  const targetSerials = serials.length > 0 ? serials : ['미지정 S/N']
  const savedReports =
    order?.extra_spec && typeof order.extra_spec === 'object' && order.extra_spec.prep_reports
      ? order.extra_spec.prep_reports
      : {}
  const defaultDate = new Date().toISOString().slice(0, 10)
  const defaultInk = getSpecValue(order, 'ink_no') || DEFAULT_INK_NO
  const defaultSolvent = getSpecValue(order, 'solvent_no') || DEFAULT_SOLVENT_NO
  const defaultAcc = getSpecValue(order, 'accessories') || ''

  const result = {}
  targetSerials.forEach((sn) => {
    const prev = savedReports[sn] || {}
    result[sn] = {
      setting_date: prev.setting_date || defaultDate,
      setting_ink: prev.setting_ink !== undefined ? prev.setting_ink : defaultInk,
      diluent: prev.diluent !== undefined ? prev.diluent : defaultSolvent,
      accessories: prev.accessories !== undefined ? prev.accessories : defaultAcc,
      leak_status: prev.leak_status || '없음',
      position_status: prev.position_status || '정상',
      print_quality: prev.print_quality || '양호',
      note: prev.note || '',
      completed: Boolean(prev.completed)
    }
  })
  return result
}

async function uploadOrderSheetToStorage(file) {
  if (!file) return null
  const rawExt = (file.name.split('.').pop() || '').toLowerCase().replace(/[^a-z0-9]/g, '')
  const fallbackExt = file.type === 'application/pdf' ? 'pdf' : 'bin'
  const ext = rawExt || fallbackExt
  const uniqueName = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`
  const filePath = `order-sheets/${uniqueName}`

  const { error: uploadError } = await supabase.storage
    .from(WORK_ORDER_BUCKET)
    .upload(filePath, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type || undefined
    })

  if (uploadError) {
    throw uploadError
  }

  const { data } = supabase.storage.from(WORK_ORDER_BUCKET).getPublicUrl(filePath)
  return data?.publicUrl || null
}

function extractStoragePathFromUrl(fileUrl, bucketName = WORK_ORDER_BUCKET) {
  if (!fileUrl || typeof fileUrl !== 'string') return null
  if (!fileUrl.startsWith('http://') && !fileUrl.startsWith('https://')) {
    return fileUrl.replace(/^\/+/, '')
  }
  try {
    const parsed = new URL(fileUrl)
    const markers = [
      `/storage/v1/object/public/${bucketName}/`,
      `/storage/v1/object/sign/${bucketName}/`,
      `/storage/v1/object/authenticated/${bucketName}/`,
      `/${bucketName}/`
    ]
    for (const marker of markers) {
      const idx = parsed.pathname.indexOf(marker)
      if (idx !== -1) {
        return decodeURIComponent(parsed.pathname.slice(idx + marker.length))
      }
    }
    return null
  } catch {
    return null
  }
}

async function deleteOrderSheetFromStorage(order) {
  const rawUrl =
    getSpecValue(order, 'order_sheet_url') || getSpecValue(order, 'order_sheet_image')
  if (!rawUrl || String(rawUrl).startsWith('data:') || String(rawUrl).startsWith('blob:')) {
    return
  }
  const objectPath = extractStoragePathFromUrl(rawUrl, WORK_ORDER_BUCKET)
  if (!objectPath) return

  const { error } = await supabase.storage
    .from(WORK_ORDER_BUCKET)
    .remove([objectPath])

  if (error) {
    console.warn('Storage 발주서 파일 삭제 경고:', error)
  }
}

export default function WorkOrderBoard({ user, isAdmin }) {
  const authorName = user?.name || user?.full_name || user?.username || '배진철'

  const [workOrders, setWorkOrders] = useState([])
  const [selectedId, setSelectedId] = useState(null)
  const [logs, setLogs] = useState([])

  const [loadingOrders, setLoadingOrders] = useState(false)
  const [loadingLogs, setLoadingLogs] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [savingPrepSn, setSavingPrepSn] = useState(null)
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
  const [prepForms, setPrepForms] = useState({})

  const selectedOrder = useMemo(
    () => workOrders.find((w) => w.id === selectedId) || null,
    [workOrders, selectedId]
  )

  useEffect(() => {
    fetchWorkOrders()
  }, [])

  useEffect(() => {
    if (selectedId) {
      const currentOrder = workOrders.find((w) => w.id === selectedId)
      setActiveTab('feed')
      if (currentOrder?.category === '장비출고준비') {
        setPrepForms(createInitialPrepForms(currentOrder))
        setLogs([])
      } else {
        fetchLogs(selectedId)
        setFormLog(createDefaultLogForm(currentOrder))
      }
    } else {
      setLogs([])
      setPrepForms({})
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
      ...(nextCategory === '잉크테스트'
        ? {
            source_ink: prev.source_ink || 'CHEEF INK',
            target_ink: prev.target_ink || 'CMS INK'
          }
        : { source_ink: '', target_ink: '' }),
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
            accessories: '',
            order_sheet_file: null,
            order_sheet_preview: '',
            order_sheet_url: '',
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
    const previewUrl = URL.createObjectURL(file)
    setFormOrder((prev) => ({
      ...prev,
      order_sheet_file: file,
      order_sheet_preview: previewUrl,
      order_sheet_url: '',
      order_sheet_name: file.name
    }))
  }

  const handleClearOrderSheet = () => {
    setFormOrder((prev) => ({
      ...prev,
      order_sheet_file: null,
      order_sheet_preview: '',
      order_sheet_url: '',
      order_sheet_name: ''
    }))
  }

  const handleCreateOrder = async (e) => {
    e.preventDefault()
    if (!formOrder.title.trim() || submitting) return
    setSubmitting(true)
    setErrorMsg('')

    const cat = formOrder.category
    let orderSheetUrlVal = null
    let orderSheetNameVal = null

    if (cat === '장비출고준비') {
      try {
        if (formOrder.order_sheet_file) {
          orderSheetUrlVal = await uploadOrderSheetToStorage(formOrder.order_sheet_file)
          orderSheetNameVal = formOrder.order_sheet_name || formOrder.order_sheet_file.name
        } else if (formOrder.order_sheet_url) {
          orderSheetUrlVal = formOrder.order_sheet_url
          orderSheetNameVal = formOrder.order_sheet_name || null
        }
      } catch (uploadErr) {
        console.error('발주서 Storage 업로드 실패:', uploadErr)
        setSubmitting(false)
        setErrorMsg(
          `발주서 업로드에 실패했습니다. "${WORK_ORDER_BUCKET}" 버킷 및 업로드 정책(INSERT)을 확인해 주세요.`
        )
        return
      }
    }

    const cleanedSerials =
      cat === '장비출고준비'
        ? splitSerialValues(formOrder.serial_numbers)
        : []
    const inkNoVal = cat === '장비출고준비' ? (formOrder.ink_no.trim() || null) : null
    const solventNoVal = cat === '장비출고준비' ? (formOrder.solvent_no.trim() || null) : null
    const deliveryDateVal = cat === '장비출고준비' ? (formOrder.delivery_date || null) : null
    const accessoriesVal = cat === '장비출고준비' ? (formOrder.accessories.trim() || null) : null

    const inspectSerialVal = cat === '장비점검' ? (formOrder.serial_no.trim() || null) : null
    const inspectInkNoVal = cat === '장비점검' ? (formOrder.inspect_ink_no.trim() || null) : null

    const workDateVal = (cat === '현장작업' || cat === '기타') ? (formOrder.work_date || null) : null
    const isSameDayVal = (cat === '현장작업' || cat === '기타') ? Boolean(formOrder.is_same_day) : false

    const targetDaysVal =
      cat === '잉크테스트'
        ? Number(formOrder.target_days) || 23
        : 1

    const extraSpec = {
      ...(cat === '장비출고준비'
        ? {
            serial_numbers: cleanedSerials,
            ink_no: inkNoVal,
            solvent_no: solventNoVal,
            delivery_date: deliveryDateVal,
            accessories: accessoriesVal,
            order_sheet_url: orderSheetUrlVal,
            order_sheet_image: orderSheetUrlVal,
            order_sheet_name: orderSheetNameVal,
            prep_reports: {}
          }
        : {}),
      ...(cat === '장비점검'
        ? {
            serial_no: inspectSerialVal,
            inspect_ink_no: inspectInkNoVal
          }
        : {}),
      ...(cat === '현장작업' || cat === '기타'
        ? {
            work_date: workDateVal,
            is_same_day: isSameDayVal
          }
        : {})
    }

    const payload = {
      title: formOrder.title.trim(),
      category: cat,
      status: '진행중',
      company_name: formOrder.company_name.trim() || null,
      equipment_info: cat === '기타' ? null : (formOrder.equipment_info || DEFAULT_EQUIPMENT),
      source_ink: cat === '잉크테스트' ? (formOrder.source_ink.trim() || null) : null,
      target_ink: cat === '잉크테스트' ? (formOrder.target_ink.trim() || null) : null,
      base_viscosity: cat === '잉크테스트' ? (Number(formOrder.base_viscosity) || DEFAULT_VISCOSITY) : DEFAULT_VISCOSITY,
      base_pressure: cat === '잉크테스트' ? (Number(formOrder.base_pressure) || DEFAULT_PRESSURE) : DEFAULT_PRESSURE,
      target_days: targetDaysVal,
      start_date: workDateVal || formOrder.start_date,
      assigned_to: formOrder.assigned_to.trim() || authorName,
      created_by: authorName,
      summary: formOrder.summary.trim() || null,
      extra_spec: extraSpec
    }

    const { data, error } = await supabase
      .from('work_orders')
      .insert([payload])
      .select()
      .single()

    setSubmitting(false)
    if (error) {
      console.error('업무지시서 등록 실패:', error)
      setErrorMsg(`업무지시서 등록 중 오류가 발생했습니다. (${error.message || '400'})`)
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
      `"${order.title}" 프로젝트를 DB에서 완전히 삭제하시겠습니까?\n연결된 진행 보고 이력과 첨부 발주서 파일도 함께 삭제되며 되돌릴 수 없습니다.`
    )
    if (!confirmed) return

    setDeletingId(order.id)
    setErrorMsg('')

    await deleteOrderSheetFromStorage(order)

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

  const handlePrepFieldChange = (sn, field, value) => {
    setPrepForms((prev) => ({
      ...prev,
      [sn]: {
        ...(prev[sn] || {}),
        [field]: value
      }
    }))
  }

  const handleSavePrepReport = async (sn, overrideCompleted) => {
    if (!selectedOrder || savingPrepSn) return
    setSavingPrepSn(sn)
    setErrorMsg('')

    const currentEntry = prepForms[sn] || {}
    const nextCompleted =
      typeof overrideCompleted === 'boolean' ? overrideCompleted : Boolean(currentEntry.completed)

    const updatedReports = {
      ...prepForms,
      [sn]: {
        ...currentEntry,
        completed: nextCompleted,
        updated_at: new Date().toISOString(),
        updated_by: authorName
      }
    }

    const serials = Object.keys(updatedReports)
    const allCompleted = serials.length > 0 && serials.every((key) => updatedReports[key]?.completed)
    const nextStatus = allCompleted ? '완료' : '진행중'

    const currentExtra =
      selectedOrder.extra_spec && typeof selectedOrder.extra_spec === 'object'
        ? selectedOrder.extra_spec
        : {}

    const nextExtraSpec = {
      ...currentExtra,
      prep_reports: updatedReports
    }

    const { error } = await supabase
      .from('work_orders')
      .update({
        extra_spec: nextExtraSpec,
        status: nextStatus
      })
      .eq('id', selectedOrder.id)

    setSavingPrepSn(null)
    if (error) {
      console.error('출고 준비 보고 저장 실패:', error)
      setErrorMsg('출고 준비 보고 저장 중 오류가 발생했습니다.')
      return
    }

    setPrepForms(updatedReports)
    setWorkOrders((prev) =>
      prev.map((w) =>
        w.id === selectedOrder.id
          ? { ...w, extra_spec: nextExtraSpec, status: nextStatus }
          : w
      )
    )
  }

  const handleAddLog = async (e) => {
    e.preventDefault()
    if (!selectedOrder || submitting) return
    setSubmitting(true)
    setErrorMsg('')

    const isInkTest = selectedOrder.category === '잉크테스트'
    const nextDayCount = logs.length + 1
    const baseLogPayload = {
      work_order_id: selectedOrder.id,
      day_count: nextDayCount,
      log_date: formLog.log_date,
      author: authorName,
      leak_status: isInkTest ? formLog.leak_status : '없음',
      leak_location: null,
      position_status: isInkTest ? formLog.position_status : '정상',
      position_detail: null,
      viscosity: isInkTest && formLog.viscosity !== '' ? Number(formLog.viscosity) : null,
      pressure: isInkTest && formLog.pressure !== '' ? Number(formLog.pressure) : null,
      modulation_v: null,
      print_quality: isInkTest ? formLog.print_quality : '양호',
      note: formLog.note.trim() || null
    }

    const { data, error } = await supabase
      .from('work_order_logs')
      .insert([baseLogPayload])
      .select()
      .single()

    setSubmitting(false)
    if (error) {
      console.error('보고 등록 실패:', error)
      setErrorMsg('진행 보고 저장에 실패했습니다.')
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
      const normalized = normalizeStatus(w.status)
      const matchStatus = statusFilter === '전체' || normalized === statusFilter
      const q = searchQuery.trim().toLowerCase()
      const serialsText = getSerialList(w).join(' ').toLowerCase()
      const matchQuery =
        !q ||
        (w.title || '').toLowerCase().includes(q) ||
        (w.category || '').toLowerCase().includes(q) ||
        (w.company_name || '').toLowerCase().includes(q) ||
        (w.equipment_info || '').toLowerCase().includes(q) ||
        (w.assigned_to || '').toLowerCase().includes(q) ||
        serialsText.includes(q)
      return matchStatus && matchQuery
    })
  }, [workOrders, statusFilter, searchQuery])

  const renderOrderSheetButton = (fileSrc, fileName, fallbackLabel = '발주서 보기') => {
    if (!fileSrc) return null
    const isPdf = isPdfFile(fileName, fileSrc)
    return (
      <button
        type="button"
        onClick={() =>
          setPreviewOrderSheet({
            src: fileSrc,
            name: fileName || (isPdf ? '발주서 PDF' : '발주서 사진'),
            isPdf
          })
        }
        style={styles.thumbBtn}
        title={isPdf ? '클릭하여 발주서 PDF 미리보기' : '클릭하여 발주서 사진 크게 보기'}
      >
        {isPdf ? (
          <FileText size={16} color="#dc2626" />
        ) : (
          <img
            src={fileSrc}
            alt="발주서 썸네일"
            style={{
              width: '26px',
              height: '26px',
              borderRadius: '5px',
              objectFit: 'cover',
              border: '1px solid #cbd5e1'
            }}
          />
        )}
        {isPdf ? <FileText size={13} color="#dc2626" /> : <ImageIcon size={13} color="#2563eb" />}
        <span>{fileName ? `${fallbackLabel} (${fileName})` : fallbackLabel}</span>
      </button>
    )
  }

  if (selectedOrder) {
    const cat = selectedOrder.category || '잉크테스트'
    const isPrepOrder = cat === '장비출고준비'
    const isInkTest = cat === '잉크테스트'
    const isInspectOrder = cat === '장비점검'
    const currentStatus = normalizeStatus(selectedOrder.status)

    const baseVisc = Number(selectedOrder.base_viscosity) || DEFAULT_VISCOSITY
    const basePress = Number(selectedOrder.base_pressure) || DEFAULT_PRESSURE
    const targetDays = Number(selectedOrder.target_days) || 23
    const progressPct = Math.min(100, Math.round((logs.length / targetDays) * 100))

    const inkDisplay = getInkDisplay(selectedOrder)
    const serialList = getSerialList(selectedOrder)
    const inspectInkNo = getSpecValue(selectedOrder, 'inspect_ink_no')
    const inkNoDisplay = getSpecValue(selectedOrder, 'ink_no')
    const solventNoDisplay = getSpecValue(selectedOrder, 'solvent_no')
    const deliveryDateDisplay = getSpecValue(selectedOrder, 'delivery_date')
    const accessoriesDisplay = getSpecValue(selectedOrder, 'accessories')
    const orderSheetUrl = getSpecValue(selectedOrder, 'order_sheet_url') || getSpecValue(selectedOrder, 'order_sheet_image')
    const orderSheetName = getSpecValue(selectedOrder, 'order_sheet_name')
    const isSameDay = Boolean(getSpecValue(selectedOrder, 'is_same_day'))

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

    const prepSerialKeys = Object.keys(prepForms)
    const completedPrepCount = prepSerialKeys.filter((sn) => prepForms[sn]?.completed).length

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
            {['진행중', '완료'].map((st) => {
              const active = currentStatus === st
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => handleStatusChange(st)}
                  style={{
                    padding: '6px 14px',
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
                <span style={getStatusBadgeStyle(currentStatus)}>{currentStatus}</span>
                {isSameDay && (
                  <span style={{ padding: '3px 8px', borderRadius: '6px', fontSize: '11px', fontWeight: '600', backgroundColor: '#f1f5f9', color: '#334155' }}>
                    당일 업무
                  </span>
                )}
                <span style={{ fontSize: '12px', color: '#64748b', fontWeight: '500' }}>
                  {cat}
                  {selectedOrder.company_name ? ` · ${selectedOrder.company_name}` : ''}
                  {selectedOrder.equipment_info ? ` · ${selectedOrder.equipment_info}` : ''}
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
                  <span style={{ fontSize: '12px', fontWeight: '600', color: '#475569' }}>
                    {isPrepOrder ? '출고 장비 S/N:' : '장비 S/N:'}
                  </span>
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

              {isPrepOrder && accessoriesDisplay && (
                <div style={{ marginTop: '8px', fontSize: '12px', color: '#334155' }}>
                  <span style={{ color: '#64748b', fontWeight: '600' }}>출고 구성품 / 액세서리: </span>
                  <strong>{accessoriesDisplay}</strong>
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
              {isInspectOrder && inspectInkNo && (
                <div>
                  잉크No.: <strong>{inspectInkNo}</strong>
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
              {!deliveryDateDisplay && selectedOrder.start_date && (
                <div>
                  작업 예정일: <strong>{selectedOrder.start_date}</strong>
                </div>
              )}
              {orderSheetUrl && (
                <div style={{ marginTop: '6px', display: 'flex', justifyContent: 'flex-end' }}>
                  {renderOrderSheetButton(orderSheetUrl, orderSheetName, '발주서 보기')}
                </div>
              )}
            </div>
          </div>

          {isInkTest && (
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
          )}
        </div>

        {isPrepOrder ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ ...styles.panel, padding: '14px 18px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap', fontSize: '13px' }}>
                <strong>장비별 출고 준비 보고등록표</strong>
                <span style={{ color: '#64748b' }}>
                  출고 준비 완료: <strong style={{ color: '#0f172a' }}>{completedPrepCount} / {prepSerialKeys.length}대</strong>
                </span>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', fontSize: '12px', color: '#475569' }}>
                {inkNoDisplay && (
                  <span>잉크 넘버: <strong style={{ color: '#0f172a' }}>{inkNoDisplay}</strong></span>
                )}
                {solventNoDisplay && (
                  <span>솔벤트 넘버: <strong style={{ color: '#0f172a' }}>{solventNoDisplay}</strong></span>
                )}
              </div>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(380px, 1fr))',
                gap: '16px'
              }}
            >
              {prepSerialKeys.map((sn, index) => {
                const entry = prepForms[sn] || {}
                const isDone = Boolean(entry.completed)
                const isSavingThis = savingPrepSn === sn

                return (
                  <div
                    key={sn}
                    style={{
                      ...styles.panel,
                      border: isDone ? '1px solid #86efac' : '1px solid #e2e8f0',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '12px'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', paddingBottom: '10px', borderBottom: '1px solid #f1f5f9' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ padding: '2px 8px', borderRadius: '6px', backgroundColor: '#0f172a', color: '#ffffff', fontSize: '11px', fontWeight: '700' }}>
                          #{index + 1}
                        </span>
                        <span style={{ fontSize: '15px', fontWeight: '700', color: '#0f172a' }}>
                          S/N: {sn}
                        </span>
                      </div>

                      <button
                        type="button"
                        disabled={isSavingThis}
                        onClick={() => handleSavePrepReport(sn, !isDone)}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          padding: '6px 12px',
                          borderRadius: '999px',
                          fontSize: '12px',
                          fontWeight: '600',
                          cursor: 'pointer',
                          border: isDone ? '1px solid #16a34a' : '1px solid #cbd5e1',
                          backgroundColor: isDone ? '#dcfce7' : '#f8fafc',
                          color: isDone ? '#166534' : '#475569'
                        }}
                      >
                        {isDone ? <CheckCircle2 size={14} /> : <Circle size={14} />}
                        {isDone ? '준비 완료됨' : '준비 완료 체크'}
                      </button>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
                      <div style={styles.formGroup}>
                        <label style={styles.label}>Setting 일자</label>
                        <input
                          type="date"
                          value={entry.setting_date || ''}
                          onChange={(e) => handlePrepFieldChange(sn, 'setting_date', e.target.value)}
                          style={styles.input}
                        />
                      </div>
                      <div style={styles.formGroup}>
                        <label style={styles.label}>Setting 잉크</label>
                        <input
                          type="text"
                          value={entry.setting_ink || ''}
                          onChange={(e) => handlePrepFieldChange(sn, 'setting_ink', e.target.value)}
                          placeholder={DEFAULT_INK_NO}
                          style={styles.input}
                        />
                      </div>
                      <div style={styles.formGroup}>
                        <label style={styles.label}>희석제</label>
                        <input
                          type="text"
                          value={entry.diluent || ''}
                          onChange={(e) => handlePrepFieldChange(sn, 'diluent', e.target.value)}
                          placeholder={DEFAULT_SOLVENT_NO}
                          style={styles.input}
                        />
                      </div>
                    </div>

                    <div style={styles.formGroup}>
                      <label style={styles.label}>출고 구성품 / 액세서리</label>
                      <input
                        type="text"
                        value={entry.accessories || ''}
                        onChange={(e) => handlePrepFieldChange(sn, 'accessories', e.target.value)}
                        placeholder="동봉 구성품 및 액세서리 기입"
                        style={styles.input}
                      />
                    </div>

                    <div style={styles.formGroup}>
                      <label style={styles.label}>잉크 누유</label>
                      <div style={styles.choiceGrid3}>
                        {['없음', '미세맺힘', '누유발생'].map((opt) => {
                          const active = (entry.leak_status || '없음') === opt
                          return (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => handlePrepFieldChange(sn, 'leak_status', opt)}
                              style={{
                                padding: '7px 6px',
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
                          const active = (entry.position_status || '정상') === opt
                          return (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => handlePrepFieldChange(sn, 'position_status', opt)}
                              style={{
                                padding: '7px 6px',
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
                          const active = (entry.print_quality || '양호') === opt
                          return (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => handlePrepFieldChange(sn, 'print_quality', opt)}
                              style={{
                                padding: '7px 6px',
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
                      <label style={styles.label}>특이사항 / 세팅 메모</label>
                      <textarea
                        rows={2}
                        value={entry.note || ''}
                        onChange={(e) => handlePrepFieldChange(sn, 'note', e.target.value)}
                        placeholder="장비별 세팅 및 출고 특이사항 입력"
                        style={styles.textarea}
                      />
                    </div>

                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button
                        type="button"
                        disabled={isSavingThis}
                        onClick={() => handleSavePrepReport(sn)}
                        style={{ ...styles.btnSecondary, flex: 1, justifyContent: 'center' }}
                      >
                        {isSavingThis ? '저장 중...' : '내용 저장'}
                      </button>
                      <button
                        type="button"
                        disabled={isSavingThis}
                        onClick={() => handleSavePrepReport(sn, true)}
                        style={{ ...styles.btnPrimary, flex: 1, justifyContent: 'center' }}
                      >
                        {isDone ? '완료 저장됨' : '준비 완료 처리'}
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        ) : (
          <>
            {isInkTest && (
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
            )}

            {activeTab === 'feed' || !isInkTest ? (
              <div style={styles.detailLayout}>
                <form onSubmit={handleAddLog} style={{ ...styles.panel, display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <h2 style={{ margin: 0, fontSize: '15px', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Send size={16} color="#2563eb" />
                    {isInkTest ? '진행 사항 보고 등록' : '점검 / 작업 보고 등록'}
                  </h2>

                  <div style={styles.formGroup}>
                    <label style={styles.label}>{isInkTest ? '점검 일자' : '보고 일자'}</label>
                    <input
                      type="date"
                      value={formLog.log_date}
                      onChange={(e) => setFormLog({ ...formLog, log_date: e.target.value })}
                      style={styles.input}
                    />
                  </div>

                  {isInkTest && (
                    <>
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
                    </>
                  )}

                  <div style={styles.formGroup}>
                    <label style={styles.label}>
                      {isInkTest ? '진행 사항 / 점도·포지션 특이사항' : '점검 · 작업 내역 및 조치 결과'}
                    </label>
                    <textarea
                      rows={isInkTest ? 3 : 5}
                      required={!isInkTest}
                      value={formLog.note}
                      onChange={(e) => setFormLog({ ...formLog, note: e.target.value })}
                      placeholder={
                        isInkTest
                          ? '누유 여부, 대전 시 포지션 편향 방향, 점도 변동 및 조치 내용 기입'
                          : '원인 분석, 부품 교체, 현장 조치 및 완료 내용을 입력하세요.'
                      }
                      style={styles.textarea}
                    />
                  </div>

                  <button type="submit" disabled={submitting} style={{ ...styles.btnPrimary, justifyContent: 'center', width: '100%' }}>
                    {submitting ? '저장 중...' : '보고 등록'}
                  </button>
                </form>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {loadingLogs ? (
                    <div style={{ ...styles.panel, textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
                      보고 이력을 불러오는 중입니다...
                    </div>
                  ) : logs.length === 0 ? (
                    <div style={{ ...styles.panel, textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
                      등록된 보고 이력이 없습니다. 좌측 폼에서 첫 보고를 등록해 주세요.
                    </div>
                  ) : (
                    logs.map((log, idx) => {
                      const viscVal = log.viscosity != null ? Number(log.viscosity) : null
                      const pressVal = log.pressure != null ? Number(log.pressure) : null
                      const viscDiff = viscVal != null ? viscVal - baseVisc : null
                      const pressDiff = pressVal != null ? (pressVal - basePress).toFixed(2) : null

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
                              {isInkTest && (
                                <>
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
                                </>
                              )}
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

                          {isInkTest && (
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
                          )}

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
          </>
        )}

        {previewOrderSheet && (
          <div style={styles.modalOverlay} onClick={() => setPreviewOrderSheet(null)}>
            <div style={styles.previewModalCard} onClick={(e) => e.stopPropagation()}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
                <h3 style={{ margin: 0, fontSize: '15px', fontWeight: '700', color: '#0f172a' }}>
                  {previewOrderSheet.name}
                </h3>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <a
                    href={previewOrderSheet.src}
                    target="_blank"
                    rel="noreferrer"
                    style={{ ...styles.btnSmallSecondary, textDecoration: 'none' }}
                  >
                    <ExternalLink size={13} />
                    새 창에서 열기
                  </a>
                  <button
                    type="button"
                    onClick={() => setPreviewOrderSheet(null)}
                    style={styles.deleteBadgeBtn}
                    title="닫기"
                  >
                    <X size={14} />
                  </button>
                </div>
              </div>
              {previewOrderSheet.isPdf ? (
                <iframe
                  src={previewOrderSheet.src}
                  title={previewOrderSheet.name}
                  style={{
                    width: '100%',
                    height: '72vh',
                    border: '1px solid #e2e8f0',
                    borderRadius: '8px',
                    backgroundColor: '#f8fafc'
                  }}
                />
              ) : (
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
              )}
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
          {['전체', '진행중', '완료'].map((tab) => {
            const active = statusFilter === tab
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                style={{
                  padding: '6px 14px',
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
            placeholder="업무명, 구분, 거래처, 장비, S/N 검색..."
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
            const normalized = normalizeStatus(order.status)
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
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span style={getStatusBadgeStyle(normalized)}>{normalized}</span>
                      <span style={{ fontSize: '11px', fontWeight: '600', color: '#64748b', backgroundColor: '#f1f5f9', padding: '2px 7px', borderRadius: '6px' }}>
                        {order.category || '기타'}
                      </span>
                    </div>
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
                    {order.company_name || '-'}
                    {order.equipment_info ? ` · ${order.equipment_info}` : ''}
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

            <div style={{ display: 'grid', gridTemplateColumns: formOrder.category === '기타' ? '1fr' : '1fr 1fr', gap: '10px' }}>
              <div style={styles.formGroup}>
                <label style={styles.label}>거래처 / 장소</label>
                <input
                  type="text"
                  value={formOrder.company_name}
                  onChange={(e) => setFormOrder({ ...formOrder, company_name: e.target.value })}
                  style={styles.input}
                />
              </div>
              {formOrder.category !== '기타' && (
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
              )}
            </div>

            {formOrder.category === '잉크테스트' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', padding: '12px', backgroundColor: '#f8fafc', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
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
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                  <div style={styles.formGroup}>
                    <label style={styles.label}>기준 점도 (ms)</label>
                    <input
                      type="number"
                      value={formOrder.base_viscosity}
                      onChange={(e) => setFormOrder({ ...formOrder, base_viscosity: e.target.value })}
                      style={styles.input}
                    />
                  </div>
                  <div style={styles.formGroup}>
                    <label style={styles.label}>기준 압력 (bar)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={formOrder.base_pressure}
                      onChange={(e) => setFormOrder({ ...formOrder, base_pressure: e.target.value })}
                      style={styles.input}
                    />
                  </div>
                  <div style={styles.formGroup}>
                    <label style={styles.label}>목표 일수 (일)</label>
                    <input
                      type="number"
                      min="1"
                      value={formOrder.target_days}
                      onChange={(e) => setFormOrder({ ...formOrder, target_days: e.target.value })}
                      style={styles.input}
                    />
                  </div>
                </div>
              </div>
            )}

            {formOrder.category === '장비점검' && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', padding: '12px', backgroundColor: '#f8fafc', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                <div style={styles.formGroup}>
                  <label style={styles.label}>S/N</label>
                  <input
                    type="text"
                    value={formOrder.serial_no}
                    onChange={(e) => setFormOrder({ ...formOrder, serial_no: e.target.value })}
                    placeholder="점검 장비 S/N 입력"
                    style={styles.input}
                  />
                </div>
                <div style={styles.formGroup}>
                  <label style={styles.label}>잉크No.</label>
                  <input
                    type="text"
                    value={formOrder.inspect_ink_no}
                    onChange={(e) => setFormOrder({ ...formOrder, inspect_ink_no: e.target.value })}
                    placeholder={DEFAULT_INK_NO}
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
                          placeholder={`출고 장비 S/N #${idx + 1} (콤마로 여러 대 입력 가능)`}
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

                <div style={{ display: 'grid', gridTemplateColumns: '160px 1fr', gap: '10px' }}>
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
                    <label style={styles.label}>출고 구성품 / 액세서리</label>
                    <input
                      type="text"
                      value={formOrder.accessories}
                      onChange={(e) => setFormOrder({ ...formOrder, accessories: e.target.value })}
                      placeholder="예: 전원케이블, 통신케이블, 매뉴얼 등"
                      style={styles.input}
                    />
                  </div>
                </div>

                <div style={styles.formGroup}>
                  <label style={styles.label}>발주서 파일 등록 (사진 또는 PDF)</label>
                  <input
                    type="file"
                    accept={ORDER_SHEET_ACCEPT}
                    onChange={handleOrderSheetFileChange}
                    style={{ fontSize: '12px', color: '#334155' }}
                  />
                  {(formOrder.order_sheet_preview || formOrder.order_sheet_url) && (
                    <div style={{ marginTop: '4px', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      {renderOrderSheetButton(
                        formOrder.order_sheet_preview || formOrder.order_sheet_url,
                        formOrder.order_sheet_name,
                        '미리보기'
                      )}
                      <button
                        type="button"
                        onClick={handleClearOrderSheet}
                        style={styles.btnSmallSecondary}
                      >
                        제거
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {(formOrder.category === '현장작업' || formOrder.category === '기타') && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', padding: '12px', backgroundColor: '#f8fafc', borderRadius: '10px', border: '1px solid #e2e8f0', alignItems: 'end' }}>
                <div style={styles.formGroup}>
                  <label style={styles.label}>작업 예정일</label>
                  <input
                    type="date"
                    value={formOrder.work_date}
                    onChange={(e) => setFormOrder({ ...formOrder, work_date: e.target.value })}
                    style={styles.input}
                  />
                </div>
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: '600', color: '#334155', paddingBottom: '8px', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={formOrder.is_same_day}
                    onChange={(e) => setFormOrder({ ...formOrder, is_same_day: e.target.checked })}
                  />
                  당일 처리 업무지시서
                </label>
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