import React, { useState, useEffect } from 'react'
import { supabase } from '../../supabaseClient'

export default function GeneralPartsTab({ partsList, refreshParts, showAddForm, setShowAddForm, user }) {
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

  const [searchTerm, setSearchTerm] = useState('')
  const [companies, setCompanies] = useState([])

  const [partName, setPartName] = useState('')
  const [partCode, setPartCode] = useState('')
  const [partCategory, setPartCategory] = useState('일반부품')
  const [dealerPrice, setDealerPrice] = useState(0)
  const [customerPrice, setCustomerPrice] = useState(0)
  const [partNote, setPartNote] = useState('')
  const [isSerialManaged, setIsSerialManaged] = useState(false)
  const [carryOverStock, setCarryOverStock] = useState(0)
  const [serials, setSerials] = useState([])
  const [imageFile, setImageFile] = useState(null)

  const [selectedSerialPart, setSelectedSerialPart] = useState(null)
  const [editableSerials, setEditableSerials] = useState([])
  const [existingSerialsForPart, setExistingSerialsForPart] = useState([])

  const [quantityStockPart, setQuantityStockPart] = useState(null)
  const [qtyChangeAmount, setQtyChangeAmount] = useState(1)
  const [qtyChangeType, setQtyChangeType] = useState('IN')
  const [qtyPoNumber, setQtyPoNumber] = useState('')
  const [qtyImportDate, setQtyImportDate] = useState(new Date().toISOString().split('T')[0])
  const [qtyNote, setQtyNote] = useState('')

  const [lotCheckPart, setLotCheckPart] = useState(null)
  const [partLotsList, setPartLotsList] = useState([])
  const [lotPriceInputs, setLotPriceInputs] = useState({})

  const [previewImage, setPreviewImage] = useState(null)

  const [editingPart, setEditingPart] = useState(null)
  const [editForm, setEditForm] = useState({ name: '', code: '', category: '일반부품', customer_price: 0, dealer_price: 0, note: '', is_serial_managed: false, carry_over_stock: 0, stock: 0 })
  const [editImageFile, setEditImageFile] = useState(null)

  const [isInternalIssueModalOpen, setIsInternalIssueModalOpen] = useState(false)
  const [deliveryCompanyName, setDeliveryCompanyName] = useState('엔지니어실 (내근용)')
  const [deliveryDate, setDeliveryDate] = useState(new Date().toISOString().split('T')[0])
  const [deliveryAuthor, setDeliveryAuthor] = useState(currentLoggedInName)
  const [equipmentSns, setEquipmentSns] = useState([''])
  const [deliveryItems, setDeliveryItems] = useState([
    { partId: '', searchKeyword: '', selectedSn: '', quantity: 1, note: '', showDropdown: false }
  ])
  const [deliveryNoteText, setDeliveryNoteText] = useState('')

  useEffect(() => {
    fetchCompanies()
  }, [])

  useEffect(() => {
    setDeliveryAuthor(getLoggedInUserName())
  }, [user])

  const fetchCompanies = async () => {
    const { data } = await supabase.from('companies').select('*').order('name', { ascending: true })
    if (data) setCompanies(data)
  }

  const handleOpenLotCheck = async (part) => {
    setLotCheckPart(part)
    setLotPriceInputs({})
    const { data, error } = await supabase
      .from('part_stock_lots')
      .select('*')
      .eq('part_id', part.id)
      .order('import_date', { ascending: false })

    if (!error && data) {
      setPartLotsList(data)
    } else {
      setPartLotsList([])
    }
  }

  const parseSerialsArray = (rawSerials) => {
    try {
      const parsed = typeof rawSerials === 'string' ? JSON.parse(rawSerials || '[]') : rawSerials
      return Array.isArray(parsed) ? parsed : []
    } catch (e) {
      return []
    }
  }

  const extractSnFromPoNumber = (poNumber) => {
    if (!poNumber) return ''
    const match = String(poNumber).match(/^SN-([^\s(]+)/i)
    return match ? match[1].trim() : ''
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

  const inputStyle = {
    width: '100%', padding: '9px 12px', fontSize: '13px', borderRadius: '8px',
    border: '1px solid #CBD5E1', backgroundColor: '#F8FAFC', outline: 'none', boxSizing: 'border-box'
  }
  const labelStyle = { fontSize: '12px', fontWeight: '700', color: '#475569', marginBottom: '4px', display: 'block' }

  const uploadImageToStorage = async (file) => {
    if (!file) return ''
    try {
      const fileExt = file.name.split('.').pop()
      const fileName = `${Date.now()}_${Math.random().toString(36).substring(2)}.${fileExt}`
      const { error: uploadError } = await supabase.storage.from('part-images').upload(fileName, file)
      if (uploadError) return ''
      const { data } = supabase.storage.from('part-images').getPublicUrl(fileName)
      return data.publicUrl || ''
    } catch (err) {
      return ''
    }
  }

  const handleAddPart = async (e) => {
    e.preventDefault()
    if (!partName.trim() || !partCode.trim()) return alert('품명과 Ident No.(코드)를 입력해주세요!')

    let imageUrl = ''
    if (imageFile) imageUrl = await uploadImageToStorage(imageFile)

    let calculatedStock = 0
    let validSerials = []
    const carryOver = Math.max(0, Number(carryOverStock) || 0)

    if (isSerialManaged) {
      validSerials = (serials || []).filter(s => s && s.sn && s.sn.trim() !== '').map(s => ({
        sn: s.sn.trim().replace(/^SN-/i, ''),
        condition: s.condition || 'BG',
        received_date: s.received_date || new Date().toISOString().split('T')[0]
      }))
      calculatedStock = Math.max(0, validSerials.length + carryOver)
    } else {
      calculatedStock = carryOver
    }

    const { data: insertedPart, error } = await supabase.from('parts').insert([{
      name: partName.trim(),
      code: partCode.trim(),
      category: partCategory,
      dealer_price: Number(dealerPrice),
      customer_price: Number(customerPrice),
      unit_price: 0,
      stock: calculatedStock,
      carry_over_stock: carryOver,
      serials: JSON.stringify(validSerials),
      lots: JSON.stringify([]),
      image_url: imageUrl,
      note: partNote,
      is_serial_managed: isSerialManaged,
      is_favorite: false
    }]).select().single()

    if (!error && insertedPart) {
      if (isSerialManaged && validSerials.length > 0) {
        for (const s of validSerials) {
          await supabase.from('part_stock_lots').insert([{
            part_id: insertedPart.id,
            po_number: `SN-${s.sn} (${s.condition})`,
            import_date: s.received_date,
            unit_price: 0,
            initial_qty: 1,
            current_qty: 1
          }])
        }
      }
    }

    if (!error) {
      alert('신규 부품이 정상 등록되었습니다.')
      setPartName(''); setPartCode(''); setPartNote(''); setSerials([]); setImageFile(null); setIsSerialManaged(false); setCarryOverStock(0); setDealerPrice(0); setCustomerPrice(0); setShowAddForm(false)
      refreshParts()
    } else {
      alert('등록 실패: ' + error.message)
    }
  }

  const handleSaveEdit = async (e) => {
    e.preventDefault()
    if (!editingPart) return

    let imageUrl = editingPart.image_url || ''
    if (editImageFile) {
      const uploadedUrl = await uploadImageToStorage(editImageFile)
      if (uploadedUrl) imageUrl = uploadedUrl
    }

    const newCarryOver = Math.max(0, Number(editForm.carry_over_stock) || 0)
    const prevCarryOver = Math.max(0, Number(editingPart.carry_over_stock) || 0)
    const diffCarry = newCarryOver - prevCarryOver
    const updatedStock = Math.max(0, (Number(editingPart.stock) || 0) + diffCarry)

    const updatePayload = {
      name: editForm.name.trim(),
      code: editForm.code.trim(),
      category: editForm.category,
      customer_price: Number(editForm.customer_price),
      dealer_price: Number(editForm.dealer_price),
      note: editForm.note,
      is_serial_managed: !!editForm.is_serial_managed,
      carry_over_stock: newCarryOver,
      stock: updatedStock,
      image_url: imageUrl
    }

    if (!editForm.is_serial_managed) {
      updatePayload.serials = JSON.stringify([])
    }

    const { error } = await supabase.from('parts').update(updatePayload).eq('id', editingPart.id)

    if (!error) {
      alert('부품 정보가 수정되었습니다.')
      setEditingPart(null)
      setEditImageFile(null)
      refreshParts()
    } else {
      alert('수정 실패: ' + error.message)
    }
  }

  const handleDeletePart = async (id, name) => {
    if (!window.confirm(`[${name}] 부품을 정말 삭제하시겠습니까?`)) return
    const { error } = await supabase.from('parts').delete().eq('id', id)
    if (!error) {
      await supabase.from('part_stock_lots').delete().eq('part_id', id)
      alert('부품이 삭제되었습니다.')
      refreshParts()
    } else {
      alert('삭제 실패: ' + error.message)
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

    for (const lot of (lots || [])) {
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

  const handleQuantityStockChange = async (e) => {
    e.preventDefault()
    if (!quantityStockPart) return
    const amount = Number(qtyChangeAmount) || 0
    if (amount <= 0) return alert('수량을 올바르게 입력해주세요!')

    const currentStock = Number(quantityStockPart.stock) || 0

    if (qtyChangeType === 'IN') {
      const lotPoNumber = qtyPoNumber.trim() || `LOT-${Date.now().toString().slice(-6)}`
      const lotImportDate = qtyImportDate || new Date().toISOString().split('T')[0]

      const { error: lotInsErr } = await supabase.from('part_stock_lots').insert([{
        part_id: quantityStockPart.id,
        po_number: lotPoNumber,
        import_date: lotImportDate,
        unit_price: 0,
        initial_qty: amount,
        current_qty: amount
      }])
      if (lotInsErr) return alert('로트 입고 등록 실패: ' + lotInsErr.message)

      await supabase.from('delivery_history').insert([{
        date: lotImportDate,
        company_name: '본사 창고 (입고)',
        equipment_sn: '-',
        summary: `[${quantityStockPart.code}] ${quantityStockPart.name} (${amount}개)`,
        author: currentLoggedInName,
        note: `LOT/PO: ${lotPoNumber} / ${qtyNote || '수량 입고'}`,
        type: 'INBOUND',
        part_id: quantityStockPart.id
      }])

      try {
        await syncStockFromLots(quantityStockPart.id)
      } catch (syncErr) {
        return alert('재고 동기화 실패: ' + (syncErr?.message || syncErr))
      }
    } else {
      if (currentStock < amount) return alert('현재 재고보다 출고 수량이 많습니다!')

      try {
        await deductLotsFifo(quantityStockPart.id, amount)
        await syncStockFromLots(quantityStockPart.id)
      } catch (lotErr) {
        return alert('로트 출고 차감 실패: ' + (lotErr?.message || lotErr))
      }

      await supabase.from('delivery_history').insert([{
        date: new Date().toISOString().split('T')[0],
        company_name: '일반 출고',
        equipment_sn: '-',
        summary: `[${quantityStockPart.code}] ${quantityStockPart.name} (${amount}개)`,
        author: currentLoggedInName,
        note: qtyNote || '수량 출고',
        type: 'OUTBOUND',
        part_id: quantityStockPart.id
      }])
    }

    alert(qtyChangeType === 'IN' ? '입고 처리되어 수불부 및 발행 이력에 반영되었습니다.' : '수량이 출고되었습니다.')
    setQuantityStockPart(null)
    setQtyChangeAmount(1)
    setQtyPoNumber('')
    setQtyImportDate(new Date().toISOString().split('T')[0])
    setQtyNote('')
    refreshParts()
  }

  const handleInternalDeliverySubmit = async (e) => {
    e.preventDefault()
    if (deliveryItems.length === 0) return alert('출고할 부품 명세를 1개 이상 추가해주세요!')

    for (let i = 0; i < deliveryItems.length; i++) {
      const item = deliveryItems[i]
      if (!item.partId) return alert((i + 1) + '행의 부품을 선택해주세요!')
      const partObj = (partsList || []).find(p => String(p.id) === String(item.partId))
      if (!partObj) return alert((i + 1) + '행의 부품 정보를 찾을 수 없습니다.')

      if (partObj.is_serial_managed) {
        if (!item.selectedSn) {
          return alert((i + 1) + '행(' + partObj.name + ')은 S/N 관리품입니다. 보유 S/N를 선택해주세요!')
        }
      } else {
        const amt = Number(item.quantity) || 1
        const currentStock = Number(partObj.stock) || 0
        if (currentStock < amt) {
          return alert(`[${partObj.name}] 부품의 재고가 부족합니다! (현재고: ${currentStock}개)`)
        }
      }
    }

    let summaryPartsList = []
    let serialListForNote = []

    for (const item of deliveryItems) {
      const partObj = (partsList || []).find(p => String(p.id) === String(item.partId))
      if (!partObj) continue

      const parsedSerials = parseSerialsArray(partObj.serials)
      let newStock = Number(partObj.stock) || 0
      let updatedSerials = [...parsedSerials]

      if (partObj.is_serial_managed) {
        const cleanSn = String(item.selectedSn || '').trim().replace(/^SN-/i, '')
        updatedSerials = parsedSerials.filter(s => String(s?.sn || '').trim() !== cleanSn)
        newStock = Math.max(0, (Number(partObj.carry_over_stock) || 0) + updatedSerials.length)
        summaryPartsList.push(`${partObj.name} (S/N: ${cleanSn})`)
        serialListForNote.push(`${cleanSn}: ${partObj.name} 교체`)

        await markSerialLotShipped(partObj.id, cleanSn)
      } else {
        const amt = Number(item.quantity) || 1
        await deductLotsFifo(partObj.id, amt)
        newStock = await syncStockFromLots(partObj.id)
        summaryPartsList.push(`${partObj.name} (${amt}개)`)
      }

      const updatePayload = { stock: newStock }
      if (partObj.is_serial_managed) {
        updatePayload.serials = JSON.stringify(updatedSerials)
      }
      await supabase.from('parts').update(updatePayload).eq('id', partObj.id)
    }

    const validEquipSns = equipmentSns.filter(s => s && s.trim() !== '').join(', ')
    const finalSummary = summaryPartsList.join(', ')

    const deliveryPayloadJson = JSON.stringify({
      equipmentSns: equipmentSns.filter(s => s && s.trim() !== ''),
      items: deliveryItems.map(item => {
        const partObj = (partsList || []).find(p => String(p.id) === String(item.partId))
        return {
          partId: partObj ? partObj.id : null,
          code: partObj ? partObj.code : '-',
          name: partObj ? partObj.name : item.searchKeyword,
          isSerial: partObj ? partObj.is_serial_managed : false,
          selectedSn: item.selectedSn,
          quantity: item.quantity
        }
      })
    })

    const userNoteInput = deliveryNoteText ? deliveryNoteText.trim() : (serialListForNote.join(', ') || '엔지니어실 내근 출고')
    const finalNote = `${userNoteInput} [DELIVERY_DETAILS:${deliveryPayloadJson}]`

    const singlePartId = deliveryItems.length === 1 ? deliveryItems[0].partId : null

    const { error: historyErr } = await supabase.from('delivery_history').insert([{
      date: deliveryDate,
      company_name: deliveryCompanyName.trim() || '엔지니어실 (내근용)',
      equipment_sn: validEquipSns || '-',
      summary: finalSummary,
      author: deliveryAuthor || currentLoggedInName,
      note: finalNote,
      type: 'OUTBOUND',
      part_id: singlePartId
    }])

    if (historyErr) {
      return alert('출고증 저장 오류: ' + historyErr.message)
    }

    alert('출고증이 성공적으로 발행 및 저장되었습니다!')
    setIsInternalIssueModalOpen(false)
    setDeliveryCompanyName('엔지니어실 (내근용)')
    setEquipmentSns([''])
    setDeliveryItems([{ partId: '', searchKeyword: '', selectedSn: '', quantity: 1, note: '', showDropdown: false }])
    setDeliveryNoteText('')
    refreshParts()
  }

  const filteredParts = (partsList || []).filter(p => {
    if (!p) return false
    const cat = (p.category || '').toLowerCase()
    const isConsumable = cat.includes('잉크') || cat.includes('희석제') || cat.includes('소모품')
    return !isConsumable && (!searchTerm.trim() || p.name?.toLowerCase().includes(searchTerm.toLowerCase()) || p.code?.toLowerCase().includes(searchTerm.toLowerCase()))
  }).sort((a, b) => (a.name || '').localeCompare(b.name || '', 'ko-KR'))

  const computedLotDisplayItems = (() => {
    if (!lotCheckPart || !Array.isArray(partLotsList) || partLotsList.length === 0) return []

    const sortedDesc = [...partLotsList].sort((a, b) =>
      String(b?.import_date || '').localeCompare(String(a?.import_date || ''))
    )

    let remainingStock = Math.max(0, Number(lotCheckPart.stock) || 0)

    return sortedDesc.map((lot) => {
      const lotQty = Math.max(0, Number(lot.current_qty ?? lot.initial_qty ?? 0))
      const explicitlyUsed =
        lot?.is_shipped === true ||
        lot?.status === '출고됨' ||
        Number(lot?.current_qty ?? 0) === 0

      if (explicitlyUsed) {
        return { lot, isUsed: true }
      }

      if (remainingStock <= 0) {
        return { lot, isUsed: true }
      }

      if (remainingStock >= lotQty) {
        remainingStock -= lotQty
        return { lot, isUsed: false }
      }

      remainingStock = 0
      return { lot, isUsed: false }
    })
  })()

  return (
    <div onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault() }}>
      {showAddForm && (
        <div style={{ backgroundColor: '#ffffff', borderRadius: '14px', padding: '18px 20px', border: '1px solid #CBD5E1', marginBottom: '16px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <h4 style={{ margin: 0, fontSize: '15px', fontWeight: '800', color: '#0F172A' }}>⚙️ 신규 스페어 부품 등록</h4>
            <button type="button" onClick={() => setShowAddForm(false)} style={{ border: 'none', background: 'none', fontSize: '14px', color: '#64748B', cursor: 'pointer', fontWeight: 'bold' }}>✕ 닫기</button>
          </div>

          <form onSubmit={handleAddPart} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1.8fr 1fr 1fr', gap: '10px' }}>
              <div><label style={labelStyle}>Ident No. (코드)*</label><input placeholder="예: E55-010271T" value={partCode} onChange={e => setPartCode(e.target.value)} style={inputStyle} required /></div>
              <div><label style={labelStyle}>품명*</label><input placeholder="예: Display cable" value={partName} onChange={e => setPartName(e.target.value)} style={inputStyle} required /></div>
              <div>
                <label style={labelStyle}>구분 / 모델</label>
                <select value={partCategory} onChange={e => setPartCategory(e.target.value)} style={inputStyle}>
                  <option value="일반부품">일반부품</option>
                  <option value="Spare parts">Spare parts</option>
                  <option value="Accessories">Accessories</option>
                  <option value="Tools">Tools</option>
                  <option value="부자재">부자재</option>
                </select>
              </div>
              <div>
                <label style={labelStyle}>부품 사진 첨부</label>
                <input type="file" accept="image/*" onChange={e => setImageFile(e.target.files[0])} style={{ ...inputStyle, padding: '5px', fontSize: '11px' }} />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 2fr', gap: '10px' }}>
              <div><label style={labelStyle}>소비자 기본가 (원)</label><input type="number" value={customerPrice} onChange={e => setCustomerPrice(e.target.value)} style={inputStyle} /></div>
              <div><label style={labelStyle}>딜러 기본가 (원)</label><input type="number" value={dealerPrice} onChange={e => setDealerPrice(e.target.value)} style={inputStyle} /></div>
              <div>
                <label style={{ ...labelStyle, color: '#2563EB' }}>📦 이월 재고 (기초)*</label>
                <input type="number" min="0" value={carryOverStock} onChange={e => setCarryOverStock(e.target.value)} style={{ ...inputStyle, fontWeight: '700', backgroundColor: '#EFF6FF', border: '1px solid #BFDBFE' }} />
              </div>
              <div><label style={labelStyle}>📌 비고</label><input placeholder="특이사항 입력..." value={partNote} onChange={e => setPartNote(e.target.value)} style={inputStyle} /></div>
            </div>

            <div style={{ backgroundColor: '#F8FAFC', padding: '10px 12px', borderRadius: '8px', border: '1px solid #E2E8F0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <input
                    type="checkbox"
                    id="addQtyManagedCheck"
                    checked={!isSerialManaged}
                    onChange={e => {
                      const nextIsSerial = !e.target.checked
                      setIsSerialManaged(nextIsSerial)
                      if (!nextIsSerial) setSerials([])
                    }}
                    style={{ width: '16px', height: '16px', cursor: 'pointer', accentColor: '#059669' }}
                  />
                  <label htmlFor="addQtyManagedCheck" style={{ fontSize: '13px', fontWeight: '700', color: '#0F172A', cursor: 'pointer' }}>
                    📦 수량 관리품
                  </label>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <input
                    type="checkbox"
                    id="serialCheck"
                    checked={isSerialManaged}
                    onChange={e => {
                      const checked = e.target.checked
                      setIsSerialManaged(checked)
                      if (!checked) setSerials([])
                    }}
                    style={{ width: '16px', height: '16px', cursor: 'pointer', accentColor: '#2563EB' }}
                  />
                  <label htmlFor="serialCheck" style={{ fontSize: '13px', fontWeight: '700', color: '#1E293B', cursor: 'pointer' }}>
                    🏷️ S/N 관리품 (시리얼 번호 및 BG/EX/OH 상태 관리)
                  </label>
                </div>
              </div>

              {isSerialManaged && (
                <button type="button" onClick={() => setSerials([...serials, { sn: '', condition: 'BG', received_date: new Date().toISOString().split('T')[0] }])} style={{ border: 'none', background: '#2563EB', color: '#fff', padding: '4px 10px', borderRadius: '6px', fontSize: '11px', fontWeight: '700', cursor: 'pointer' }}>+ S/N 추가</button>
              )}
            </div>

            {isSerialManaged && (
              (serials || []).length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '130px', overflowY: 'auto' }}>
                  {serials.map((s, idx) => (
                    <div key={idx} style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                      <input type="text" placeholder="S/N 입력..." value={s.sn} onChange={e => {
                        const updated = [...serials]; updated[idx].sn = e.target.value; setSerials(updated);
                      }} style={{ ...inputStyle, flex: 2, padding: '6px 10px' }} />
                      <select value={s.condition} onChange={e => {
                        const updated = [...serials]; updated[idx].condition = e.target.value; setSerials(updated);
                      }} style={{ ...inputStyle, flex: 1, padding: '6px 10px' }}>
                        <option value="BG">BG (신품)</option>
                        <option value="EX">EX (수리)</option>
                        <option value="OH">OH (중고)</option>
                      </select>
                      <input type="date" value={s.received_date} onChange={e => {
                        const updated = [...serials]; updated[idx].received_date = e.target.value; setSerials(updated);
                      }} style={{ ...inputStyle, flex: 1, padding: '6px 10px', fontSize: '11px' }} />
                      <button type="button" onClick={() => setSerials(serials.filter((_, i) => i !== idx))} style={{ border: 'none', background: 'none', color: '#EF4444', fontSize: '13px', cursor: 'pointer' }}>✕</button>
                    </div>
                  ))}
                </div>
              )
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '4px' }}>
              <button type="button" onClick={() => setShowAddForm(false)} style={{ padding: '8px 14px', background: '#F1F5F9', border: '1px solid #CBD5E1', borderRadius: '6px', cursor: 'pointer', fontWeight: '600', fontSize: '12px' }}>취소</button>
              <button type="submit" style={{ padding: '8px 16px', background: '#2563EB', color: '#fff', border: 'none', borderRadius: '6px', fontWeight: '700', cursor: 'pointer', fontSize: '12px' }}>등록 저장</button>
            </div>
          </form>
        </div>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', gap: '10px', flexWrap: 'wrap' }}>
        <input type="text" placeholder="🔍 스페어 부품 품명 또는 Ident No.(코드) 검색..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} style={{ ...inputStyle, padding: '12px', maxWidth: '360px', flex: 1 }} />
        
        <button type="button" onClick={() => {
          setDeliveryAuthor(currentLoggedInName)
          setIsInternalIssueModalOpen(true)
        }} style={{ background: '#059669', color: '#fff', border: 'none', padding: '11px 16px', borderRadius: '8px', fontSize: '13px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', boxShadow: '0 2px 4px rgba(0,0,0,0.1)' }}>
          📄 출고증 발행
        </button>
      </div>

      <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', border: '1px solid #E2E8F0', overflow: 'hidden', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.02)' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '14px', tableLayout: 'fixed' }}>
          <thead>
            <tr style={{ backgroundColor: '#F8FAFC', borderBottom: '1px solid #E2E8F0', color: '#475569' }}>
              <th style={{ padding: '14px 16px', width: '70px', textAlign: 'center' }}>사진</th>
              <th style={{ padding: '14px 16px', width: '100px' }}>구분</th>
              <th style={{ padding: '14px 16px', width: '140px' }}>Ident No.</th>
              <th style={{ padding: '14px 16px', width: '180px' }}>품명</th>
              <th style={{ padding: '14px 16px', width: '180px' }}>재고 수량 및 로트</th>
              <th style={{ padding: '14px 16px', width: '100px' }}>딜러가</th>
              <th style={{ padding: '14px 16px', width: '100px' }}>소비자가</th>
              <th style={{ padding: '14px 16px', width: '110px', textAlign: 'center' }}>입·출고</th>
              <th style={{ padding: '14px 16px', width: '90px', textAlign: 'center' }}>관리</th>
            </tr>
          </thead>
          <tbody>
            {filteredParts.length === 0 ? (
              <tr><td colSpan="9" style={{ padding: '40px', textAlign: 'center', color: '#94A3B8' }}>등록된 스페어 부품이 없습니다.</td></tr>
            ) : (
              filteredParts.map(p => {
                const parsedSerials = parseSerialsArray(p.serials)
                const totalStock = Number(p.stock) || 0

                return (
                  <tr key={p.id} style={{ borderBottom: '1px solid #F1F5F9', verticalAlign: 'middle' }}>
                    <td style={{ padding: '10px 16px', textAlign: 'center' }}>
                      {p.image_url ? (
                        <img src={p.image_url} alt={p.name} onClick={() => setPreviewImage(p.image_url)} style={{ width: '42px', height: '42px', objectFit: 'cover', borderRadius: '6px', cursor: 'pointer', border: '1px solid #CBD5E1' }} />
                      ) : (
                        <div style={{ width: '42px', height: '42px', backgroundColor: '#F1F5F9', borderRadius: '6px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '10px', color: '#94A3B8', margin: '0 auto' }}>No Img</div>
                      )}
                    </td>
                    <td style={{ padding: '12px 16px' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                        <span style={{ padding: '3px 6px', backgroundColor: '#F1F5F9', color: '#334155', borderRadius: '4px', fontSize: '11px', fontWeight: '700', width: 'fit-content' }}>{p.category || '일반부품'}</span>
                        <span style={{ fontSize: '10px', fontWeight: '800', color: p.is_serial_managed ? '#2563EB' : '#64748B' }}>
                          {p.is_serial_managed ? '🏷️ S/N 관리품' : '📦 수량 관리품'}
                        </span>
                      </div>
                    </td>
                    <td style={{ padding: '12px 16px', fontWeight: '600', color: '#475569', wordBreak: 'break-all' }}>{p.code || '-'}</td>
                    <td style={{ padding: '12px 16px', fontWeight: '700', color: '#0F172A', wordBreak: 'break-all' }}>{p.name}</td>
                    
                    <td style={{ padding: '12px 16px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ fontWeight: '800', fontSize: '14px', color: '#0F172A' }}>{totalStock} 개</span>
                        <button type="button" onClick={() => handleOpenLotCheck(p)} style={{ border: 'none', background: '#F0FDF4', color: '#166534', padding: '3px 6px', borderRadius: '6px', fontSize: '11px', fontWeight: '700', cursor: 'pointer' }}>
                          ⏳ 로트확인 🔍
                        </button>
                      </div>
                    </td>

                    <td style={{ padding: '12px 16px', fontWeight: '700', color: '#D97706' }}>{p.dealer_price ? Number(p.dealer_price).toLocaleString() : 0} 원</td>
                    <td style={{ padding: '12px 16px', fontWeight: '700', color: '#2563EB' }}>{p.customer_price ? Number(p.customer_price).toLocaleString() : 0} 원</td>
                    
                    <td style={{ padding: '12px 16px', textAlign: 'center' }}>
                      {p.is_serial_managed ? (
                        <button type="button" onClick={() => {
                          const clonedExisting = parsedSerials.map(s => ({ ...s }))
                          setSelectedSerialPart(p)
                          setExistingSerialsForPart(clonedExisting)
                          setEditableSerials([{ sn: '', condition: 'BG', received_date: new Date().toISOString().split('T')[0] }])
                        }} style={{ border: 'none', background: '#EFF6FF', color: '#2563EB', padding: '6px 12px', borderRadius: '6px', fontSize: '11px', fontWeight: '800', cursor: 'pointer' }}>
                          + S/N 추가
                        </button>
                      ) : (
                        <button type="button" onClick={() => {
                          setQuantityStockPart(p)
                          setQtyPoNumber('')
                          setQtyImportDate(new Date().toISOString().split('T')[0])
                        }} style={{ background: '#2563EB', color: '#fff', border: 'none', padding: '6px 12px', borderRadius: '6px', fontSize: '11px', fontWeight: '700', cursor: 'pointer' }}>
                          + 수량 입·출고
                        </button>
                      )}
                    </td>

                    <td style={{ padding: '12px 16px', textAlign: 'center' }}>
                      <div style={{ display: 'flex', justifyContent: 'center', gap: '4px' }}>
                        <button type="button" onClick={() => {
                          setEditingPart(p)
                          setEditForm({ 
                            name: p.name, 
                            code: p.code, 
                            category: p.category || '일반부품', 
                            customer_price: p.customer_price || 0, 
                            dealer_price: p.dealer_price || 0, 
                            note: p.note || '', 
                            is_serial_managed: !!p.is_serial_managed, 
                            carry_over_stock: p.carry_over_stock || 0,
                            stock: p.stock || 0 
                          })
                          setEditImageFile(null)
                        }} style={{ background: '#EFF6FF', color: '#2563EB', border: 'none', padding: '4px 6px', borderRadius: '6px', fontSize: '11px', fontWeight: '700', cursor: 'pointer' }}>
                          수정
                        </button>
                        <button type="button" onClick={() => handleDeletePart(p.id, p.name)} style={{ background: '#FEE2E2', color: '#EF4444', border: 'none', padding: '4px 6px', borderRadius: '6px', fontSize: '11px', fontWeight: '700', cursor: 'pointer' }}>
                          삭제
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>

      {/* S/N 로트 추가 모달 */}
      {selectedSerialPart && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1100, padding: '20px' }}>
          <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', padding: '24px', width: '600px', maxHeight: '85vh', overflowY: 'auto', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', borderBottom: '1px solid #E2E8F0', paddingBottom: '10px' }}>
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '800', color: '#0F172A' }}>+ S/N 로트 추가 입고</h3>
              <button type="button" onClick={() => setSelectedSerialPart(null)} style={{ border: 'none', background: 'none', fontSize: '16px', color: '#64748B', cursor: 'pointer', fontWeight: 'bold' }}>✕</button>
            </div>
            <div style={{ fontSize: '13px', color: '#2563EB', fontWeight: '700', marginBottom: '14px' }}>{selectedSerialPart.code} - {selectedSerialPart.name}</div>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '340px', overflowY: 'auto', marginBottom: '16px', paddingRight: '4px' }}>
              {(editableSerials || []).map((s, idx) => (
                <div key={idx} style={{ backgroundColor: '#F8FAFC', padding: '12px', borderRadius: '10px', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr 1.2fr 36px', gap: '8px', alignItems: 'center' }}>
                    <div>
                      <span style={{ fontSize: '11px', fontWeight: '700', color: '#475569', display: 'block', marginBottom: '3px' }}>📌 S/N 번호</span>
                      <input type="text" placeholder="예: LJ-300001" value={s.sn} onChange={e => {
                        const updated = [...editableSerials]; updated[idx].sn = e.target.value.replace(/^SN-/i, ''); setEditableSerials(updated);
                      }} style={{ ...inputStyle, backgroundColor: '#ffffff', height: '38px' }} />
                    </div>
                    <div>
                      <span style={{ fontSize: '11px', fontWeight: '700', color: '#475569', display: 'block', marginBottom: '3px' }}>🏷️ 상태</span>
                      <select value={s.condition || 'BG'} onChange={e => {
                        const updated = [...editableSerials]; updated[idx].condition = e.target.value; setEditableSerials(updated);
                      }} style={{ ...inputStyle, backgroundColor: '#ffffff', height: '38px', fontWeight: '700' }}>
                        <option value="BG">BG (신품)</option>
                        <option value="EX">EX (수리)</option>
                        <option value="OH">OH (중고)</option>
                      </select>
                    </div>
                    <div>
                      <span style={{ fontSize: '11px', fontWeight: '700', color: '#475569', display: 'block', marginBottom: '3px' }}>📅 입고일자</span>
                      <input type="date" value={s.received_date || new Date().toISOString().split('T')[0]} onChange={e => {
                        const updated = [...editableSerials]; updated[idx].received_date = e.target.value; setEditableSerials(updated);
                      }} style={{ ...inputStyle, backgroundColor: '#ffffff', height: '38px', fontSize: '12px' }} />
                    </div>
                    <button type="button" onClick={() => setEditableSerials(editableSerials.filter((_, i) => i !== idx))} style={{ border: 'none', background: '#FEE2E2', color: '#EF4444', height: '38px', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', marginTop: '16px' }}>✕</button>
                  </div>
                </div>
              ))}

              <button type="button" onClick={() => setEditableSerials([...editableSerials, { sn: '', condition: 'BG', received_date: new Date().toISOString().split('T')[0] }])} style={{ background: '#EFF6FF', color: '#2563EB', border: '1px dashed #BFDBFE', padding: '12px', borderRadius: '10px', fontWeight: '800', fontSize: '13px', cursor: 'pointer', marginTop: '4px' }}>
                + S/N 입력칸 추가
              </button>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', borderTop: '1px solid #E2E8F0', paddingTop: '14px' }}>
              <button type="button" onClick={() => setSelectedSerialPart(null)} style={{ padding: '10px 18px', background: '#F1F5F9', border: '1px solid #CBD5E1', borderRadius: '8px', fontWeight: '600', cursor: 'pointer' }}>취소</button>
              <button type="button" onClick={async () => {
                const newInputSerials = editableSerials
                  .filter(s => s && s.sn && s.sn.trim() !== '')
                  .map(s => ({
                    sn: s.sn.trim().replace(/^SN-/i, ''),
                    condition: s.condition || 'BG',
                    received_date: s.received_date || new Date().toISOString().split('T')[0]
                  }))

                if (newInputSerials.length === 0) {
                  alert('추가할 S/N을 입력해주세요.')
                  return
                }

                const existingClean = (existingSerialsForPart || [])
                  .filter(s => s && s.sn && s.sn.trim() !== '')
                  .map(s => ({
                    sn: s.sn.trim().replace(/^SN-/i, ''),
                    condition: s.condition || 'BG',
                    received_date: s.received_date || new Date().toISOString().split('T')[0]
                  }))

                const existingSnSet = new Set(existingClean.map(s => s.sn))
                const addedSerials = newInputSerials.filter(s => !existingSnSet.has(s.sn))

                if (addedSerials.length === 0) {
                  alert('이미 등록된 S/N입니다. 새로운 S/N을 입력해주세요.')
                  return
                }

                for (const s of addedSerials) {
                  const { error: lotErr } = await supabase.from('part_stock_lots').insert([{
                    part_id: selectedSerialPart.id,
                    po_number: `SN-${s.sn} (${s.condition})`,
                    import_date: s.received_date,
                    unit_price: 0,
                    initial_qty: 1,
                    current_qty: 1
                  }])
                  if (lotErr) {
                    return alert('로트 추가 실패: ' + lotErr.message)
                  }
                }

                const mergedSerials = [...existingClean, ...addedSerials]

                const { error } = await supabase.from('parts').update({
                  serials: JSON.stringify(mergedSerials),
                  stock: Math.max(0, (Number(selectedSerialPart.carry_over_stock) || 0) + mergedSerials.length)
                }).eq('id', selectedSerialPart.id)

                if (error) {
                  return alert('저장 실패: ' + error.message)
                }

                alert('신규 S/N이 로트에 추가되고 재고가 반영되었습니다.')
                setSelectedSerialPart(null)
                refreshParts()
              }} style={{ padding: '10px 22px', background: '#2563EB', color: 'white', border: 'none', borderRadius: '8px', fontWeight: '800', cursor: 'pointer' }}>로트에 추가</button>
            </div>
          </div>
        </div>
      )}

      {/* 수량 입·출고 모달 */}
      {quantityStockPart && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1100, padding: '20px' }}>
          <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', padding: '24px', width: '420px', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', borderBottom: '1px solid #E2E8F0', paddingBottom: '10px' }}>
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '800', color: '#0F172A' }}>📦 수량 입·출고 처리</h3>
              <button type="button" onClick={() => setQuantityStockPart(null)} style={{ border: 'none', background: 'none', fontSize: '16px', color: '#64748B', cursor: 'pointer', fontWeight: 'bold' }}>✕</button>
            </div>
            <div style={{ fontSize: '13px', color: '#2563EB', fontWeight: '700', marginBottom: '14px' }}>{quantityStockPart.code} - {quantityStockPart.name} (현재고: {quantityStockPart.stock}개)</div>

            <form onSubmit={handleQuantityStockChange} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label style={labelStyle}>처리 구분</label>
                <select value={qtyChangeType} onChange={e => setQtyChangeType(e.target.value)} style={inputStyle}>
                  <option value="IN">입고 (+)</option>
                  <option value="OUTBOUND">출고 (-)</option>
                </select>
              </div>

              <div><label style={labelStyle}>수량*</label><input type="number" min="1" value={qtyChangeAmount} onChange={e => setQtyChangeAmount(e.target.value)} style={inputStyle} required /></div>

              {qtyChangeType === 'IN' && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div>
                    <label style={labelStyle}>입고 날짜*</label>
                    <input type="date" value={qtyImportDate} onChange={e => setQtyImportDate(e.target.value)} style={inputStyle} required />
                  </div>
                  <div>
                    <label style={labelStyle}>LOT 번호 / P.O.*</label>
                    <input type="text" placeholder="예: LOT-2026-001" value={qtyPoNumber} onChange={e => setQtyPoNumber(e.target.value)} style={inputStyle} required />
                  </div>
                </div>
              )}

              <div><label style={labelStyle}>비고 및 메모</label><input type="text" placeholder="사유 입력..." value={qtyNote} onChange={e => setQtyNote(e.target.value)} style={inputStyle} /></div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '10px' }}>
                <button type="button" onClick={() => setQuantityStockPart(null)} style={{ padding: '8px 16px', background: '#F1F5F9', border: '1px solid #CBD5E1', borderRadius: '8px', fontWeight: '600', cursor: 'pointer' }}>취소</button>
                <button type="submit" style={{ padding: '8px 20px', background: '#2563EB', color: 'white', border: 'none', borderRadius: '8px', fontWeight: '700', cursor: 'pointer' }}>확인</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 로트 확인 모달 */}
      {lotCheckPart && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1100, padding: '20px' }}>
          <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', padding: '24px', width: '680px', maxWidth: '95vw', maxHeight: '85vh', overflowY: 'auto', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', borderBottom: '1px solid #E2E8F0', paddingBottom: '12px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '18px', fontWeight: '800', color: '#0F172A' }}>⏳ 로트별 단가 및 입고 내역 관리</h3>
                <span style={{ fontSize: '13px', color: '#2563EB', fontWeight: '700', marginTop: '2px', display: 'block' }}>
                  [{lotCheckPart.code}] {lotCheckPart.name} · 현재고: {Number(lotCheckPart.stock) || 0}개
                </span>
              </div>
              <button type="button" onClick={() => setLotCheckPart(null)} style={{ border: 'none', background: 'none', fontSize: '18px', color: '#64748B', cursor: 'pointer', fontWeight: 'bold' }}>✕</button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {computedLotDisplayItems.length === 0 ? (
                <div style={{ padding: '30px', textAlign: 'center', color: '#94A3B8' }}>등록된 추가 입고 로트 내역이 없습니다. (이월 재고로 관리 중)</div>
              ) : (
                computedLotDisplayItems.map(({ lot, isUsed }, idx) => {
                  const lotKey = lot.id ?? idx
                  const displayQty = lot.initial_qty ?? lot.current_qty ?? 0
                  const currentPriceInput = lotPriceInputs[lotKey] !== undefined ? lotPriceInputs[lotKey] : (lot.unit_price > 0 ? lot.unit_price : '')
                  
                  return (
                    <div key={lotKey} style={{ backgroundColor: isUsed ? '#F8FAFC' : '#ffffff', border: isUsed ? '1px solid #E2E8F0' : '1px solid #CBD5E1', borderRadius: '12px', padding: '16px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', display: 'flex', flexDirection: 'column', gap: '10px', opacity: isUsed ? 0.72 : 1 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div style={{ fontSize: '15px', fontWeight: '800', color: isUsed ? '#64748B' : '#0F172A', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          <span>Lot/PO: <span style={{ color: isUsed ? '#64748B' : '#2563EB' }}>{lot.po_number || '(미지정)'}</span></span>
                          <span style={{ color: isUsed ? '#94A3B8' : '#059669', fontSize: '14px' }}>수량: {displayQty}개</span>
                          {isUsed && (
                            <span style={{ backgroundColor: '#E2E8F0', color: '#475569', fontSize: '11px', fontWeight: '800', padding: '2px 8px', borderRadius: '999px' }}>
                              사용됨
                            </span>
                          )}
                        </div>
                        <button type="button" onClick={async () => {
                          if (!window.confirm(`이 로트 항목을 삭제하시겠습니까? (총 재고 수량도 함께 차감됩니다)`)) return
                          
                          const deletedQty = Number(lot.current_qty || lot.initial_qty) || 0
                          const currentStock = Number(lotCheckPart.stock) || 0
                          const snToRemove = extractSnFromPoNumber(lot.po_number)
                          const currentSerials = parseSerialsArray(lotCheckPart.serials)

                          let updatedSerials = currentSerials
                          let newStock = Math.max(0, currentStock - deletedQty)

                          if (lotCheckPart.is_serial_managed && snToRemove) {
                            updatedSerials = currentSerials.filter(s => String(s?.sn || '').trim() !== snToRemove)
                            const carryOver = Math.max(0, Number(lotCheckPart.carry_over_stock) || 0)
                            newStock = Math.max(0, carryOver + updatedSerials.length)
                          }

                          const { error: lotErr } = await supabase.from('part_stock_lots').delete().eq('id', lot.id)
                          if (lotErr) return alert('로트 삭제 실패: ' + lotErr.message)

                          const partUpdatePayload = { stock: newStock }
                          if (lotCheckPart.is_serial_managed && snToRemove) {
                            partUpdatePayload.serials = JSON.stringify(updatedSerials)
                          }

                          const { error: partErr } = await supabase.from('parts').update(partUpdatePayload).eq('id', lotCheckPart.id)
                          if (partErr) return alert('재고 수량 업데이트 실패: ' + partErr.message)

                          alert('로트가 삭제되었으며, 재고 수량도 정상적으로 차감되었습니다.')
                          
                          const updatedPart = {
                            ...lotCheckPart,
                            stock: newStock,
                            serials: lotCheckPart.is_serial_managed && snToRemove ? JSON.stringify(updatedSerials) : lotCheckPart.serials
                          }
                          setLotCheckPart(updatedPart)
                          handleOpenLotCheck(updatedPart)
                          refreshParts()
                        }} style={{ backgroundColor: '#FEE2E2', color: '#DC2626', border: 'none', padding: '5px 12px', borderRadius: '8px', fontWeight: '700', fontSize: '12px', cursor: 'pointer' }}>
                          삭제
                        </button>
                      </div>

                      <div style={{ fontSize: '13px', color: '#64748B' }}>
                        입고일: <strong style={{ color: isUsed ? '#64748B' : '#0F172A' }}>{lot.import_date || '-'}</strong> | 입고 단가: <strong style={{ color: isUsed ? '#64748B' : '#059669' }}>{Number(lot.unit_price || 0).toLocaleString()}원</strong>
                      </div>

                      <div style={{ borderTop: '1px dashed #E2E8F0', margin: '2px 0' }}></div>
                      
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <span style={{ fontSize: '13px', fontWeight: '700', color: '#D97706', whiteSpace: 'nowrap' }}>💰 입고 단가(원):</span>
                        <input
                          type="number"
                          placeholder="단가 입력..."
                          value={currentPriceInput}
                          onChange={e => {
                            const val = e.target.value
                            setLotPriceInputs(prev => ({ ...prev, [lotKey]: val }))
                          }}
                          style={{ ...inputStyle, backgroundColor: '#F8FAFC', flex: 1 }}
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            const newPrice = Number(currentPriceInput || 0)
                            const { error } = await supabase
                              .from('part_stock_lots')
                              .update({ unit_price: newPrice })
                              .eq('id', lot.id)

                            if (!error) {
                              alert(`단가가 ${newPrice.toLocaleString()}원으로 저장되었습니다.`)
                              handleOpenLotCheck(lotCheckPart)
                              refreshParts()
                            } else {
                              alert('단가 저장 실패: ' + error.message)
                            }
                          }}
                          style={{ backgroundColor: '#2563EB', color: '#fff', border: 'none', padding: '9px 18px', borderRadius: '8px', fontWeight: '800', fontSize: '13px', cursor: 'pointer', whiteSpace: 'nowrap' }}
                        >
                          단가 저장
                        </button>
                      </div>
                    </div>
                  )
                })
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '20px', borderTop: '1px solid #E2E8F0', paddingTop: '14px' }}>
              <button type="button" onClick={() => setLotCheckPart(null)} style={{ padding: '9px 20px', background: '#475569', color: '#fff', border: 'none', borderRadius: '8px', fontWeight: '700', cursor: 'pointer', fontSize: '13px' }}>닫기</button>
            </div>
          </div>
        </div>
      )}

      {/* 부품 정보 수정 모달 */}
      {editingPart && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1100, padding: '20px' }}>
          <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', padding: '24px', width: '480px', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', borderBottom: '1px solid #E2E8F0', paddingBottom: '10px' }}>
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '800', color: '#0F172A' }}>✏️ 부품 정보 수정</h3>
              <button type="button" onClick={() => setEditingPart(null)} style={{ border: 'none', background: 'none', fontSize: '16px', color: '#64748B', cursor: 'pointer', fontWeight: 'bold' }}>✕</button>
            </div>

            <form onSubmit={handleSaveEdit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div><label style={labelStyle}>Ident No. (코드)*</label><input type="text" value={editForm.code} onChange={e => setEditForm({ ...editForm, code: e.target.value })} style={inputStyle} required /></div>
              <div><label style={labelStyle}>품명*</label><input type="text" value={editForm.name} onChange={e => setEditForm({ ...editForm, name: e.target.value })} style={inputStyle} required /></div>
              
              <div>
                <label style={labelStyle}>구분 / 모델</label>
                <select value={editForm.category} onChange={e => setEditForm({ ...editForm, category: e.target.value })} style={inputStyle}>
                  <option value="일반부품">일반부품</option>
                  <option value="Spare parts">Spare parts</option>
                  <option value="Accessories">Accessories</option>
                  <option value="Tools">Tools</option>
                  <option value="부자재">부자재</option>
                </select>
              </div>

              <div style={{ backgroundColor: '#F8FAFC', padding: '10px 12px', borderRadius: '8px', border: '1px solid #E2E8F0', display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <input
                    type="checkbox"
                    id="editQtyManagedCheck"
                    checked={!editForm.is_serial_managed}
                    onChange={e => setEditForm({ ...editForm, is_serial_managed: !e.target.checked })}
                    style={{ width: '16px', height: '16px', cursor: 'pointer', accentColor: '#059669' }}
                  />
                  <label htmlFor="editQtyManagedCheck" style={{ fontSize: '13px', fontWeight: '700', color: '#0F172A', cursor: 'pointer' }}>
                    📦 수량 관리품
                  </label>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <input
                    type="checkbox"
                    id="editSerialManagedCheck"
                    checked={!!editForm.is_serial_managed}
                    onChange={e => setEditForm({ ...editForm, is_serial_managed: e.target.checked })}
                    style={{ width: '16px', height: '16px', cursor: 'pointer', accentColor: '#2563EB' }}
                  />
                  <label htmlFor="editSerialManagedCheck" style={{ fontSize: '13px', fontWeight: '700', color: '#1E293B', cursor: 'pointer' }}>
                    🏷️ S/N 관리품
                  </label>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div><label style={labelStyle}>소비자가 (원)</label><input type="number" value={editForm.customer_price} onChange={e => setEditForm({ ...editForm, customer_price: e.target.value })} style={inputStyle} /></div>
                <div><label style={{ ...labelStyle, color: '#D97706' }}>딜러가 (원)</label><input type="number" value={editForm.dealer_price} onChange={e => setEditForm({ ...editForm, dealer_price: e.target.value })} style={{ ...inputStyle, fontWeight: '700', color: '#D97706', backgroundColor: '#FEF3C7', border: '1px solid #FCD34D' }} /></div>
              </div>

              <div>
                <label style={{ ...labelStyle, color: '#2563EB' }}>📦 이월 재고 (기초 수량)*</label>
                <input type="number" min="0" value={editForm.carry_over_stock} onChange={e => setEditForm({ ...editForm, carry_over_stock: e.target.value })} style={{ ...inputStyle, fontWeight: '700', backgroundColor: '#EFF6FF', border: '1px solid #BFDBFE' }} required />
              </div>

              <div><label style={labelStyle}>부품 사진 변경</label><input type="file" accept="image/*" onChange={e => setEditImageFile(e.target.files[0])} style={{ ...inputStyle, padding: '5px', fontSize: '11px' }} /></div>
              <div><label style={labelStyle}>비고</label><input type="text" value={editForm.note} onChange={e => setEditForm({ ...editForm, note: e.target.value })} style={inputStyle} /></div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '10px' }}>
                <button type="button" onClick={() => setEditingPart(null)} style={{ padding: '8px 16px', background: '#F1F5F9', border: '1px solid #CBD5E1', borderRadius: '8px', fontWeight: '600', cursor: 'pointer' }}>취소</button>
                <button type="submit" style={{ padding: '8px 20px', background: '#2563EB', color: 'white', border: 'none', borderRadius: '8px', fontWeight: '700', cursor: 'pointer' }}>저장하기</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 출고증 발행 모달 */}
      {isInternalIssueModalOpen && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1100, padding: '20px' }}>
          <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', padding: '24px', width: '900px', maxWidth: '95vw', maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', borderBottom: '2px solid #0F172A', paddingBottom: '12px' }}>
              <h2 style={{ margin: 0, fontSize: '20px', color: '#0F172A', fontWeight: '900' }}>출 고 증 (DELIVERY NOTE)</h2>
              <button type="button" onClick={() => setIsInternalIssueModalOpen(false)} style={{ border: 'none', background: 'none', fontSize: '20px', color: '#64748B', cursor: 'pointer', fontWeight: 'bold' }}>✕</button>
            </div>

            <form onSubmit={handleInternalDeliverySubmit} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr 1fr', gap: '12px', backgroundColor: '#F8FAFC', padding: '14px', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
                <div>
                  <label style={labelStyle}>공급받는 자 (업체명 또는 수신자) *</label>
                  <input type="text" value={deliveryCompanyName} onChange={e => setDeliveryCompanyName(e.target.value)} placeholder="예: 엔지니어실 (내근용) 또는 거래처명" style={{ ...inputStyle, backgroundColor: '#ffffff', fontWeight: 'bold', color: '#0F172A', border: '1.5px solid #2563EB' }} required />
                </div>
                <div>
                  <label style={labelStyle}>발행 일자</label>
                  <input type="date" value={deliveryDate} onChange={e => setDeliveryDate(e.target.value)} style={inputStyle} required />
                </div>
                <div>
                  <label style={labelStyle}>발행자 (작성자)</label>
                  <input type="text" value={deliveryAuthor} onChange={e => setDeliveryAuthor(e.target.value)} style={{ ...inputStyle, fontWeight: 'bold', color: '#2563EB' }} required />
                </div>
              </div>

              <div style={{ backgroundColor: '#F8FAFC', padding: '14px', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <label style={{ fontSize: '13px', fontWeight: '800', color: '#1E293B' }}>장비 S/N 목록</label>
                  <button type="button" onClick={() => setEquipmentSns([...equipmentSns, ''])} style={{ background: '#EFF6FF', color: '#2563EB', border: '1px solid #BFDBFE', padding: '4px 10px', borderRadius: '6px', fontSize: '11px', fontWeight: '700', cursor: 'pointer' }}>+ S/N 추가</button>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  {equipmentSns.map((eqSn, idx) => (
                    <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '4px', backgroundColor: '#fff', padding: '4px 8px', borderRadius: '8px', border: '1px solid #CBD5E1' }}>
                      <input type="text" placeholder="장비 S/N 입력" value={eqSn} onChange={e => {
                        const updated = [...equipmentSns]; updated[idx] = e.target.value; setEquipmentSns(updated);
                      }} style={{ border: 'none', outline: 'none', fontSize: '13px', width: '130px' }} />
                      {equipmentSns.length > 1 && (
                        <button type="button" onClick={() => setEquipmentSns(equipmentSns.filter((_, i) => i !== idx))} style={{ border: 'none', background: 'none', color: '#EF4444', fontWeight: 'bold', cursor: 'pointer' }}>✕</button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <h3 style={{ margin: 0, fontSize: '14px', fontWeight: '800', color: '#1E293B' }}>출고 부품 품목 명세</h3>
                  <button type="button" onClick={() => setDeliveryItems([...deliveryItems, { partId: '', searchKeyword: '', selectedSn: '', quantity: 1, note: '', showDropdown: false }])} style={{ background: '#2563EB', color: '#fff', border: 'none', padding: '6px 12px', borderRadius: '6px', fontSize: '12px', fontWeight: '700', cursor: 'pointer' }}>+ 부품 추가</button>
                </div>

                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
                  <thead>
                    <tr style={{ backgroundColor: '#F1F5F9', borderBottom: '1px solid #CBD5E1', color: '#475569' }}>
                      <th style={{ padding: '10px', width: '50px', textAlign: 'center' }}>NO</th>
                      <th style={{ padding: '10px', width: '150px' }}>부품 ID / 코드</th>
                      <th style={{ padding: '10px', width: '160px' }}>부품 S/N (관리품 시)</th>
                      <th style={{ padding: '10px', width: '310px' }}>품명 / 규격 (검색 및 선택)</th>
                      <th style={{ padding: '10px', width: '70px' }}>수량</th>
                      <th style={{ padding: '10px', width: '60px', textAlign: 'center' }}>삭제</th>
                    </tr>
                  </thead>
                  <tbody>
                    {deliveryItems.map((item, idx) => {
                      const selectedPartObj = (partsList || []).find(p => String(p.id) === String(item.partId))
                      const matchedParts = (partsList || []).filter(p => {
                        const cat = (p.category || '').toLowerCase()
                        const isConsumable = cat.includes('잉크') || cat.includes('희석제') || cat.includes('소모품')
                        if (isConsumable) return false
                        const kw = item.searchKeyword.trim().toLowerCase()
                        const pName = (p.name || '').toLowerCase()
                        const pCode = (p.code || '').toLowerCase()
                        return !kw || pName.includes(kw) || pCode.includes(kw)
                      })

                      let activeSerials = []
                      if (selectedPartObj && selectedPartObj.is_serial_managed) {
                        activeSerials = [...parseSerialsArray(selectedPartObj.serials)]
                          .filter(s => s && s.sn && s.is_shipped !== true && s.status !== '출고됨')
                          .sort((a, b) =>
                            String(a?.received_date || '').localeCompare(String(b?.received_date || ''))
                          )
                      }

                      return (
                        <tr key={idx} style={{ borderBottom: '1px solid #E2E8F0', verticalAlign: 'middle' }}>
                          <td style={{ padding: '10px', textAlign: 'center', fontWeight: 'bold', color: '#64748B' }}>{idx + 1}</td>
                          <td style={{ padding: '10px' }}><input type="text" value={selectedPartObj ? selectedPartObj.code : '-'} readOnly style={{ ...inputStyle, backgroundColor: '#E2E8F0', fontWeight: 'bold' }} /></td>
                          <td style={{ padding: '10px' }}>
                            {selectedPartObj && selectedPartObj.is_serial_managed ? (
                              <select value={item.selectedSn} onChange={e => {
                                const updated = [...deliveryItems]; updated[idx].selectedSn = e.target.value; setDeliveryItems(updated);
                              }} style={inputStyle} required>
                                <option value="">-- 보유 S/N 선택 --</option>
                                {activeSerials.map((s, sIdx) => (
                                  <option key={sIdx} value={s.sn}>
                                    S/N: {s.sn} ({s.condition}) · 입고일: {s.received_date || '-'}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <input type="text" value="해당없음" readOnly style={{ ...inputStyle, backgroundColor: '#F1F5F9', color: '#94A3B8', textAlign: 'center' }} />
                            )}
                          </td>
                          <td style={{ padding: '10px', position: 'relative' }}>
                            <input type="text" placeholder="🔍 품명을 입력하여 검색..." value={item.searchKeyword} onChange={e => {
                              const keyword = e.target.value;
                              const updated = [...deliveryItems]; updated[idx].searchKeyword = keyword; updated[idx].showDropdown = true;
                              if (!keyword.trim()) { updated[idx].partId = ''; updated[idx].selectedSn = ''; }
                              setDeliveryItems(updated);
                            }} onFocus={() => {
                              const updated = [...deliveryItems]; updated[idx].showDropdown = true; setDeliveryItems(updated);
                            }} style={{ ...inputStyle, backgroundColor: '#ffffff', border: '2px solid #2563EB', fontWeight: '700', color: '#0F172A', padding: '10px 12px' }} />
                            {item.showDropdown && (
                              <div style={{ position: 'absolute', left: '10px', right: '10px', top: 'calc(100% + 4px)', backgroundColor: '#ffffff', border: '1px solid #CBD5E1', borderRadius: '8px', boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)', maxHeight: '220px', overflowY: 'auto', zIndex: 1500 }}>
                                {matchedParts.length === 0 ? (
                                  <div style={{ padding: '12px', fontSize: '12px', color: '#94A3B8', textAlign: 'center' }}>검색 결과가 없습니다.</div>
                                ) : (
                                  matchedParts.map(p => {
                                    const stockCnt = Number(p.stock) || 0
                                    const sortedSnList = p.is_serial_managed
                                      ? [...parseSerialsArray(p.serials)]
                                          .filter(s => s && s.sn && s.is_shipped !== true && s.status !== '출고됨')
                                          .sort((a, b) =>
                                            String(a?.received_date || '').localeCompare(String(b?.received_date || ''))
                                          )
                                      : []
                                    return (
                                      <div key={p.id} onMouseDown={() => {
                                        const updated = [...deliveryItems];
                                        updated[idx].partId = p.id; updated[idx].searchKeyword = p.name; updated[idx].selectedSn = ''; updated[idx].showDropdown = false;
                                        setDeliveryItems(updated);
                                      }} style={{ padding: '10px 12px', fontSize: '12px', borderBottom: '1px solid #F1F5F9', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                                        <div>
                                          <div style={{ fontWeight: '700', color: '#0F172A' }}>{p.name} <span style={{ fontWeight: 'normal', color: '#64748B' }}>({p.code})</span></div>
                                          {p.is_serial_managed && sortedSnList.length > 0 && (
                                            <div style={{ fontSize: '11px', color: '#475569', marginTop: '4px', lineHeight: 1.4 }}>
                                              {sortedSnList.map((s, sIdx) => (
                                                <div key={sIdx}>
                                                  • S/N: {s.sn} ({s.condition}) · 입고일: {s.received_date || '-'}
                                                </div>
                                              ))}
                                            </div>
                                          )}
                                        </div>
                                        <span style={{ fontSize: '11px', fontWeight: '800', color: p.is_serial_managed ? '#2563EB' : '#059669', whiteSpace: 'nowrap' }}>잔여: {stockCnt}개 {p.is_serial_managed ? '[S/N]' : ''}</span>
                                      </div>
                                    )
                                  })
                                )}
                              </div>
                            )}
                          </td>
                          <td style={{ padding: '10px' }}>
                            {selectedPartObj && selectedPartObj.is_serial_managed ? (
                              <input type="number" value="1" readOnly style={{ ...inputStyle, textAlign: 'center', backgroundColor: '#F1F5F9' }} />
                            ) : (
                              <input type="number" min="1" value={item.quantity} onChange={e => {
                                const updated = [...deliveryItems]; updated[idx].quantity = e.target.value; setDeliveryItems(updated);
                              }} style={{ ...inputStyle, textAlign: 'center' }} required />
                            )}
                          </td>
                          <td style={{ padding: '10px', textAlign: 'center' }}>
                            {deliveryItems.length > 1 && (
                              <button type="button" onClick={() => setDeliveryItems(deliveryItems.filter((_, i) => i !== idx))} style={{ border: 'none', background: '#FEE2E2', color: '#EF4444', width: '28px', height: '28px', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer' }}>✕</button>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              <div>
                <label style={labelStyle}>특이사항 및 작업 내용 (비고)</label>
                <textarea rows="3" placeholder="예: 장비 수리 및 소모품 교체 완료" value={deliveryNoteText} onChange={e => setDeliveryNoteText(e.target.value)} style={{ ...inputStyle, resize: 'vertical' }} />
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid #E2E8F0', paddingTop: '16px' }}>
                <button type="button" onClick={() => window.print()} style={{ padding: '10px 18px', background: '#2563EB', color: 'white', border: 'none', borderRadius: '8px', fontWeight: '700', cursor: 'pointer', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  🖨️ 출고증 인쇄 / PDF 저장
                </button>

                <div style={{ display: 'flex', gap: '10px' }}>
                  <button type="button" onClick={() => setIsInternalIssueModalOpen(false)} style={{ padding: '10px 20px', border: '1px solid #CBD5E1', background: 'white', color: '#64748B', borderRadius: '8px', fontWeight: '600', cursor: 'pointer' }}>취소</button>
                  <button type="submit" style={{ padding: '10px 24px', background: '#059669', color: 'white', border: 'none', borderRadius: '8px', fontWeight: '800', cursor: 'pointer', fontSize: '14px', boxShadow: '0 4px 6px -1px rgba(5,150,105,0.2)' }}>발행 완료 처리 및 저장</button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 이미지 미리보기 팝업 */}
      {previewImage && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.7)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1200 }} onClick={() => setPreviewImage(null)}>
          <img src={previewImage} alt="미리보기" style={{ maxWidth: '80vw', maxHeight: '80vh', borderRadius: '12px', objectFit: 'contain', border: '2px solid #fff' }} />
        </div>
      )}
    </div>
  )
}
