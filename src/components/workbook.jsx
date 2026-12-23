import React, { useState, useEffect, useMemo, useCallback } from 'react'
import { createPortal } from 'react-dom'
import {
  CreditCard,
  CalendarOff,
  Receipt,
  Printer,
  Plus,
  Trash2,
  RotateCcw,
  Eye,
  X,
  AlertCircle
} from 'lucide-react'

// 선택적 Supabase 클라이언트 로더 (번들러 환경에 따라 모듈이 없어도 안전하게 동작)
async function getSupabaseClientSafe() {
  try {
    const mod = await import('../supabaseClient')
    return mod?.supabase || null
  } catch {
    return null
  }
}

// 서식 화면 및 A4 인쇄(@media print) 스타일 정의
const WORKBOOK_STYLES = `
  .wb-root {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Malgun Gothic", sans-serif;
    color: #1e293b;
  }

  .wb-num {
    font-variant-numeric: tabular-nums;
  }

  /* 화면용 카드/패널/버튼/그리드 스타일 (Tailwind 미적용 환경 대응) */
  .wb-panel {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 14px;
    padding: 18px 20px;
    box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
    box-sizing: border-box;
  }

  .wb-stack {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .wb-row-between {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }

  .wb-flex-gap {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
  }

  .wb-tab-btn {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 9px 15px;
    border-radius: 10px;
    border: 1px solid #e2e8f0;
    background: #f1f5f9;
    color: #334155;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
    transition: all 0.15s ease;
  }

  .wb-tab-btn:hover {
    background: #e2e8f0;
  }

  .wb-tab-btn.is-active {
    background: #4f46e5;
    border-color: #4f46e5;
    color: #ffffff;
    box-shadow: 0 2px 6px rgba(79, 70, 229, 0.25);
  }

  .wb-badge {
    display: inline-flex;
    align-items: center;
    padding: 4px 10px;
    border-radius: 999px;
    background: #f1f5f9;
    color: #334155;
    font-size: 12px;
    font-weight: 600;
    white-space: nowrap;
  }

  .wb-badge-accent {
    background: #eef2ff;
    color: #4338ca;
    font-weight: 700;
  }

  .wb-title {
    margin: 0;
    font-size: 17px;
    font-weight: 700;
    color: #0f172a;
  }

  .wb-subtitle {
    margin: 3px 0 0;
    font-size: 12px;
    color: #64748b;
  }

  .wb-btn {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 7px 12px;
    border-radius: 9px;
    border: 1px solid #cbd5e1;
    background: #ffffff;
    color: #334155;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;
  }

  .wb-btn:hover {
    background: #f8fafc;
  }

  .wb-btn-primary {
    background: #0f172a;
    border-color: #0f172a;
    color: #ffffff;
    font-weight: 700;
  }

  .wb-btn-primary:hover {
    background: #1e293b;
  }

  .wb-btn-soft {
    background: #eef2ff;
    border-color: #c7d2fe;
    color: #4338ca;
    font-weight: 700;
  }

  .wb-btn-soft:hover {
    background: #e0e7ff;
  }

  .wb-check-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 6px 10px;
    border-radius: 9px;
    border: 1px solid #e2e8f0;
    background: #f8fafc;
    color: #334155;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    user-select: none;
  }

  .wb-select {
    padding: 6px 10px;
    border-radius: 9px;
    border: 1px solid #cbd5e1;
    background: #ffffff;
    color: #1e293b;
    font-size: 12px;
    font-weight: 600;
  }

  .wb-input {
    width: 100%;
    padding: 7px 10px;
    border-radius: 8px;
    border: 1px solid #cbd5e1;
    background: #ffffff;
    color: #0f172a;
    font-size: 12px;
    box-sizing: border-box;
  }

  .wb-input:focus,
  .wb-select:focus {
    outline: none;
    border-color: #6366f1;
    box-shadow: 0 0 0 2px rgba(99, 102, 241, 0.15);
  }

  .wb-field-label {
    display: block;
    font-size: 11px;
    font-weight: 700;
    color: #475569;
    margin-bottom: 4px;
  }

  .wb-summary-box {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 12px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    padding: 12px 14px;
  }

  .wb-summary-value {
    padding: 7px 10px;
    border-radius: 8px;
    border: 1px solid #e2e8f0;
    background: #ffffff;
    font-size: 12px;
    font-weight: 600;
    color: #1e293b;
    min-height: 31px;
    display: flex;
    align-items: center;
    box-sizing: border-box;
  }

  .wb-summary-value.is-total {
    border-color: #c7d2fe;
    background: #eef2ff;
    color: #3730a3;
    font-weight: 800;
  }

  .wb-cat-grid {
    display: grid;
    grid-template-columns: repeat(7, minmax(0, 1fr));
    gap: 8px;
  }

  .wb-cat-card {
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    background: #ffffff;
    padding: 8px 10px;
  }

  .wb-cat-name {
    font-size: 11px;
    font-weight: 600;
    color: #64748b;
  }

  .wb-cat-amt {
    font-size: 12px;
    font-weight: 700;
    color: #0f172a;
    margin-top: 3px;
  }

  .wb-alert-warn {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 10px 12px;
    border-radius: 10px;
    background: #fffbeb;
    border: 1px solid #fde68a;
    color: #92400e;
    font-size: 12px;
  }

  .wb-item-card {
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    background: #f8fafc;
    padding: 10px 12px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .wb-card-item-grid {
    display: grid;
    grid-template-columns: 125px 120px 1fr 1.2fr 115px 1.4fr 34px;
    gap: 8px;
    align-items: end;
  }

  .wb-chip {
    padding: 3px 9px;
    border-radius: 999px;
    border: 1px solid #cbd5e1;
    background: #ffffff;
    color: #475569;
    font-size: 11px;
    font-weight: 500;
    cursor: pointer;
  }

  .wb-chip.is-active {
    background: #4f46e5;
    border-color: #4f46e5;
    color: #ffffff;
    font-weight: 600;
  }

  .wb-chip-veh {
    padding: 3px 9px;
    border-radius: 999px;
    border: 1px solid #a7f3d0;
    background: #ecfdf5;
    color: #047857;
    font-size: 11px;
    font-weight: 600;
    cursor: pointer;
  }

  .wb-add-btn {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 8px 14px;
    border-radius: 10px;
    border: 1px dashed #cbd5e1;
    background: #ffffff;
    color: #334155;
    font-size: 12px;
    font-weight: 700;
    cursor: pointer;
  }

  .wb-add-btn:hover {
    background: #f8fafc;
  }

  .wb-leave-split {
    display: grid;
    grid-template-columns: 420px minmax(0, 1fr);
    gap: 16px;
    align-items: start;
  }

  .wb-leave-type-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px;
  }

  .wb-leave-type-btn {
    padding: 7px 10px;
    border-radius: 8px;
    border: 1px solid #e2e8f0;
    background: #f8fafc;
    color: #334155;
    font-size: 12px;
    font-weight: 600;
    text-align: left;
    cursor: pointer;
  }

  .wb-leave-type-btn.is-active {
    background: #fef08a;
    border-color: #eab308;
    color: #0f172a;
  }

  .wb-leave-preview-box {
    background: #e2e8f0;
    border: 1px solid #cbd5e1;
    border-radius: 14px;
    padding: 14px;
    overflow: auto;
  }

  .wb-expense-row-grid {
    display: grid;
    grid-template-columns: 42px 1.6fr 74px 105px 115px 1.1fr 34px;
    gap: 8px;
    align-items: center;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    background: #f8fafc;
    padding: 8px 10px;
  }

  .wb-expense-meta-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 10px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    padding: 12px 14px;
  }

  @media (max-width: 1100px) {
    .wb-card-item-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .wb-cat-grid {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
    .wb-leave-split {
      grid-template-columns: 1fr;
    }
  }

  @media (max-width: 768px) {
    .wb-summary-box,
    .wb-expense-meta-grid,
    .wb-expense-row-grid {
      grid-template-columns: 1fr;
    }
    .wb-cat-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  /* A4 출력 시트 스타일 */
  .wb-a4-sheet {
    width: 100%;
    max-width: 210mm;
    min-height: 296mm;
    background: #ffffff;
    color: #0f172a;
    padding: 12mm 14mm;
    margin: 0 auto;
    box-sizing: border-box;
    position: relative;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }

  .wb-sheet-body {
    flex: 1;
    display: flex;
    flex-direction: column;
  }

  .wb-page-break {
    page-break-before: always;
    break-before: page;
  }

  .wb-text-center {
    text-align: center;
  }

  .wb-text-right {
    text-align: right;
  }

  .wb-font-bold {
    font-weight: 700;
  }

  .wb-font-semibold {
    font-weight: 600;
  }

  /* 공용 로고 마크 */
  .wb-logo-box {
    display: inline-flex;
    flex-direction: column;
    align-items: flex-start;
    user-select: none;
    line-height: 1;
  }
  .wb-logo-word {
    display: flex;
    align-items: center;
    font-weight: 900;
    letter-spacing: -0.02em;
    font-size: 24px;
  }
  .wb-logo-m { color: #0ea5e9; }
  .wb-logo-a { color: #ec4899; }
  .wb-logo-c { color: #facc15; }
  .wb-logo-e { color: #1e293b; }
  .wb-logo-sub {
    font-size: 8px;
    font-weight: 600;
    margin-top: 2px;
    white-space: nowrap;
  }
  .wb-logo-kr {
    font-size: 11px;
    font-weight: 700;
    color: #1e293b;
    letter-spacing: 0.35em;
    margin-top: 2px;
  }

  /* 영수증 첨부 뒷장 레이아웃 */
  .wb-receipt-page {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .wb-receipt-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    border-bottom: 1px solid #cbd5e1;
    padding-bottom: 8px;
    margin-bottom: 12px;
    font-size: 11px;
    color: #475569;
    gap: 8px;
  }
  .wb-receipt-dropzone {
    height: 242mm;
    border: 2px dashed #cbd5e1;
    border-radius: 10px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    color: #94a3b8;
    font-size: 12px;
    gap: 4px;
    user-select: none;
  }
  .wb-receipt-footer {
    text-align: right;
    font-size: 10px;
    color: #94a3b8;
    padding-top: 6px;
  }

  /* 법인카드 사용내역서 표 스타일 */
  .wb-card-title {
    text-align: center;
    font-size: 22px;
    font-weight: 700;
    letter-spacing: 0.25em;
    padding-bottom: 8px;
    border-bottom: 2px solid #0f172a;
  }
  .wb-card-meta {
    margin-top: 10px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 11px;
    font-weight: 600;
    color: #0f172a;
    gap: 8px;
  }
  .wb-card-table {
    width: 100%;
    border-collapse: collapse;
    table-layout: fixed;
    margin-top: 10px;
  }
  .wb-card-table th,
  .wb-card-table td {
    border: 1px solid #1e293b;
    padding: 4px 6px;
    font-size: 11px;
    line-height: 1.25;
    word-break: break-all;
  }
  .wb-card-summary-th {
    background-color: #dbeafe !important;
    font-weight: 700;
    text-align: center;
  }
  .wb-card-summary-label {
    text-align: center;
    font-weight: 600;
    background-color: #f8fafc !important;
  }
  .wb-card-detail-th {
    background-color: #f1f5f9 !important;
    font-weight: 700;
    text-align: center;
  }
  /* 우측 원본 HTML 양식용 헤더/결재란/요약표 스타일 */
  .wb-card-top-row {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    margin-bottom: 10px;
    gap: 12px;
  }
  .wb-card-title-wrap {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 62px;
    border-bottom: 2px solid #0f172a;
  }
  .wb-card-title-classic {
    text-align: center;
    font-size: 22px;
    font-weight: 700;
    letter-spacing: 0.22em;
    color: #0f172a;
  }
  .wb-card-sign-table {
    border-collapse: collapse;
    text-align: center;
    font-size: 11px;
    width: 192px;
    flex-shrink: 0;
  }
  .wb-card-sign-table th,
  .wb-card-sign-table td {
    border: 1px solid #1e293b;
    color: #0f172a;
  }
  .wb-card-matrix-table {
    width: 100%;
    border-collapse: collapse;
    table-layout: fixed;
    margin-top: 8px;
  }
  .wb-card-matrix-table th,
  .wb-card-matrix-table td {
    border: 1px solid #1e293b;
    padding: 4px 6px;
    font-size: 10.5px;
    line-height: 1.25;
    color: #0f172a;
    word-break: break-word;
  }
  .wb-card-matrix-th {
    background-color: #dbeafe !important;
    font-weight: 700;
    text-align: center;
  }
  .wb-card-matrix-total td {
    font-weight: 700;
    background-color: #f8fafc !important;
  }
  .wb-card-dotted-row td {
    border-top: 1px dotted #64748b;
    border-bottom: 1px dotted #64748b;
    border-left: 1px solid #1e293b;
    border-right: 1px solid #1e293b;
    height: 19px;
    padding: 2px 6px;
    font-size: 11px;
  }
  .wb-card-total-row td {
    font-weight: 700;
    background-color: #f8fafc !important;
  }
  .wb-card-footer-logo {
    margin-top: auto;
    padding-top: 12px;
    display: flex;
    justify-content: flex-end;
    padding-right: 12px;
    user-select: none;
    font-weight: 800;
    font-size: 22px;
    line-height: 1;
    letter-spacing: 0.12em;
  }

  /* 휴가원 표 스타일 */
  .wb-leave-top {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    margin-bottom: 10px;
    gap: 12px;
  }
  .wb-leave-sign-table {
    border-collapse: collapse;
    text-align: center;
    font-size: 11px;
    width: 225px;
    flex-shrink: 0;
  }
  .wb-leave-sign-table th,
  .wb-leave-sign-table td {
    border: 1px solid #0f172a;
    color: #0f172a;
  }
  .wb-leave-outer {
    border: 2px solid #0f172a;
    padding: 14px 16px 18px;
    background: #ffffff;
  }
  .wb-leave-title {
    text-align: center;
    font-size: 24px;
    font-weight: 700;
    letter-spacing: 0.45em;
    padding: 10px 0 14px;
  }
  .wb-leave-table {
    width: 100%;
    border-collapse: collapse;
    table-layout: fixed;
  }
  .wb-leave-table th,
  .wb-leave-table td {
    border: 1px solid #0f172a;
    font-size: 12.5px;
    color: #0f172a;
    box-sizing: border-box;
  }
  .wb-leave-period-cell {
    padding: 14px 22px;
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .wb-leave-period-dates {
    display: flex;
    flex-direction: column;
    gap: 8px;
    font-size: 13px;
  }
  .wb-leave-period-days {
    font-size: 13px;
    padding-right: 20px;
  }
  .wb-leave-type-table-grid {
    padding: 14px 22px;
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 12px;
    font-size: 12.5px;
  }
  .wb-leave-sign-cell {
    padding: 28px 22px;
  }
  .wb-leave-sign-lead {
    text-align: center;
    font-size: 13px;
    letter-spacing: 0.04em;
    margin-bottom: 28px;
  }
  .wb-leave-sign-date {
    text-align: center;
    font-size: 13px;
    margin-bottom: 28px;
  }
  .wb-leave-sign-person {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 36px;
    font-size: 13px;
  }
  .wb-leave-notice-cell {
    padding: 10px 14px;
    font-size: 11px;
    line-height: 1.55;
  }
  .wb-leave-company-footer {
    text-align: center;
    font-size: 12px;
    font-weight: 500;
    color: #1e293b;
    margin-top: 14px;
  }

  /* 지출결의서 스타일 */
  .wb-expense-top {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    margin-bottom: 12px;
    gap: 12px;
  }
  .wb-expense-sign-table {
    border-collapse: collapse;
    text-align: center;
    font-size: 11px;
    width: 225px;
  }
  .wb-expense-sign-table th,
  .wb-expense-sign-table td {
    border: 1px solid #0f172a;
  }
  .wb-expense-box {
    border: 2.5px solid #0f172a;
    padding: 14px 16px 18px;
    background: #ffffff;
  }
  .wb-expense-title {
    text-align: center;
    font-size: 24px;
    font-weight: 700;
    letter-spacing: 0.2em;
    padding: 8px 0;
  }
  .wb-expense-amount-line {
    margin-top: 12px;
    padding-bottom: 4px;
    border-bottom: 1px solid #0f172a;
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 13px;
  }
  .wb-expense-month-line {
    margin: 14px 0 10px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    font-size: 13px;
    font-weight: 500;
  }
  .wb-expense-purchase-info {
    width: 100%;
    border-collapse: collapse;
    table-layout: fixed;
    margin-bottom: 10px;
  }
  .wb-expense-purchase-info th,
  .wb-expense-purchase-info td {
    border: 1px solid #0f172a;
    padding: 5px 8px;
    font-size: 11.5px;
    color: #0f172a;
  }
  .wb-expense-purchase-info th {
    background-color: #f8fafc;
    font-weight: 600;
    text-align: center;
  }
  .wb-expense-table {
    width: 100%;
    border-collapse: collapse;
    table-layout: fixed;
  }
  .wb-expense-table th,
  .wb-expense-table td {
    border: 1px solid #0f172a;
    padding: 6px 8px;
    font-size: 12px;
    color: #0f172a;
  }
  .wb-expense-date {
    margin: 36px 0 14px;
    text-align: center;
    font-size: 13px;
  }
  .wb-expense-author {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 32px;
    font-size: 13px;
    margin-bottom: 6px;
  }
  .wb-expense-bottom-mark {
    margin-top: 10px;
    display: flex;
    justify-content: flex-end;
    padding-right: 8px;
    user-select: none;
    font-weight: 700;
    letter-spacing: 0.14em;
    font-size: 13px;
    color: #1e293b;
  }

  /* 휴가원 화면 미리보기 축소 래퍼 */
  .wb-leave-preview-wrap {
    width: calc(210mm * 0.68);
    height: calc(286mm * 0.68);
    overflow: hidden;
    margin: 0 auto;
  }
  .wb-leave-preview-inner {
    transform: scale(0.68);
    transform-origin: top left;
    width: 210mm;
  }

  /* 인쇄 전용 루트 */
  #wb-print-root {
    display: none;
  }

  @media print {
    @page {
      size: A4 portrait;
      margin: 0;
    }

    html,
    body {
      height: auto !important;
      min-height: auto !important;
      overflow: visible !important;
      background: #ffffff !important;
      margin: 0 !important;
      padding: 0 !important;
    }

    #root,
    .wb-no-print {
      display: none !important;
    }

    #wb-print-root {
      display: block !important;
      position: static !important;
      width: 210mm !important;
      max-width: 100% !important;
      margin: 0 auto !important;
      padding: 0 !important;
      background: #ffffff !important;
      box-sizing: border-box !important;
    }

    .wb-a4-sheet {
      width: 100% !important;
      max-width: 100% !important;
      height: 296mm !important;
      min-height: 296mm !important;
      max-height: 296mm !important;
      padding: 12mm 14mm !important;
      margin: 0 !important;
      border: none !important;
      box-shadow: none !important;
      overflow: hidden !important;
      transform: none !important;
      box-sizing: border-box !important;
      page-break-inside: avoid !important;
      break-inside: avoid !important;
    }

    .wb-page-break {
      page-break-before: always !important;
      break-before: page !important;
    }

    .wb-leave-table,
    .wb-expense-table,
    .wb-expense-purchase-info,
    .wb-card-table,
    .wb-card-matrix-table {
      width: 100% !important;
      max-width: 100% !important;
    }

    .wb-card-summary-th {
      background-color: #dbeafe !important;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .wb-card-summary-label,
    .wb-card-total-row td {
      background-color: #f8fafc !important;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .wb-card-detail-th {
      background-color: #f1f5f9 !important;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .wb-leave-highlight {
      background-color: #fef08a !important;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
  }
`

// 사내 계정과목별 기본 적요, 추천 칩, 비고 기재 안내 정의
const ACCOUNT_PRESETS = {
  복리후생비: {
    defaultSummary: '식비(점심)',
    suggestions: ['식비(점심)', '식비(석식)', '간식비', '음료비'],
    notePlaceholder: '동석자가 있는 경우만 기입 (예: 김OO 외 1명)',
    requiresNote: false,
    noteHint: '혼자 식사 시 비고 생략 가능 · 함께 식사한 인원이 있을 때만 적어주세요.'
  },
  차량유지비: {
    defaultSummary: '유류비',
    suggestions: ['유류비', '주차비', '차량소모품'],
    notePlaceholder: '차량번호 차종 (예: 220호4161 쏘렌토)',
    requiresNote: true,
    noteHint: '비고란에 차량번호와 차종을 기입하세요.'
  },
  여비교통비: {
    defaultSummary: '숙박비',
    suggestions: ['숙박비', '통행료', '대중교통', '택시비'],
    notePlaceholder: '방문 업체명 기입',
    requiresNote: true,
    noteHint: '지방 출장·방문 시 어느 업체를 방문했는지 비고란에 적어주세요.'
  },
  통신비: {
    defaultSummary: '우편요금',
    suggestions: ['우편요금', '등기발송', '택배접수'],
    notePlaceholder: '발송 대상 업체명 기입',
    requiresNote: true,
    noteHint: '우체국 우편/접수 결제 시 어느 업체에 보냈는지 비고란에 적어주세요.'
  },
  운반비: {
    defaultSummary: '화물택배',
    suggestions: ['화물택배', '버스화물', '퀵서비스'],
    notePlaceholder: '발송 대상 업체명 기입',
    requiresNote: true,
    noteHint: '화물택배·버스화물 결제 시 어느 업체에 보냈는지 비고란에 적어주세요.'
  },
  소모품비: {
    defaultSummary: '현장소모품',
    suggestions: ['현장소모품', '공구류', '방진복', '장갑', '사무용품'],
    notePlaceholder: '품목 상세 메모 (선택)',
    requiresNote: false,
    noteHint: '기술부 공구류, 방진복, 장갑 외 소모품 구입 시 사용합니다.'
  },
  접대비: {
    defaultSummary: '업체식대',
    suggestions: ['업체식대', '선물/경조사'],
    notePlaceholder: '접대 업체명 기입',
    requiresNote: true,
    noteHint: '출장 시 외부 업체 인원 식사/접대 결제 시 업체명을 비고란에 적어주세요.'
  }
}

const SUMMARY_ACCOUNTS = [
  '여비교통비',
  '복리후생비',
  '차량유지비',
  '소모품비',
  '운반비',
  '통신비',
  '접대비'
]

// 차량유지비 선택 시 비고란에 빠르게 입력할 법인 차량 프리셋 목록
const VEHICLE_PRESETS = ['220호4161 쏘렌토', '238서3944 K7', '242로9187 싼타페']

const LEAVE_TYPES = [
  { id: 1, label: '1)연차휴가' },
  { id: 2, label: '2)월차휴가' },
  { id: 3, label: '3)보건 휴가' },
  { id: 4, label: '4)경조휴가' },
  { id: 5, label: '5)반  차' },
  { id: 6, label: '6)반반차' },
  { id: 7, label: '7)기  타(민방위)' }
]

// 한국 표준시(KST) 기준 오늘 날짜(YYYY-MM-DD) 반환
function getTodayIso() {
  const now = new Date()
  const kst = new Date(now.getTime() + 9 * 3600 * 1000)
  return kst.toISOString().slice(0, 10)
}

function formatNumber(num) {
  const n = Number(num) || 0
  return n.toLocaleString('ko-KR')
}

function formatShortDate(isoDate) {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return ''
  const [, m, d] = isoDate.split('-')
  return `${Number(m)}/${Number(d)}`
}

function formatKoreanDate(isoDate) {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    return '        년     월     일'
  }
  const [y, m, d] = isoDate.split('-')
  return `${y}년   ${Number(m)}월   ${Number(d)}일`
}

function calcInclusiveDays(startDate, endDate) {
  if (!startDate || !endDate) return 1
  const s = new Date(`${startDate}T00:00:00`)
  const e = new Date(`${endDate}T00:00:00`)
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return 1
  const diff = Math.round((e - s) / (1000 * 60 * 60 * 24)) + 1
  return diff > 0 ? diff : 1
}

// 숫자를 한글 금액 표기(예: 274978 -> 이십칠만사천구백칠십팔)로 변환
function numberToKoreanWon(amount) {
  const num = Math.floor(Number(amount) || 0)
  if (num === 0) return '영'

  const digits = ['', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구']
  const units = ['', '십', '백', '천']
  const bigUnits = ['', '만', '억', '조']

  let str = String(num)
  let result = ''
  let groupIdx = 0

  while (str.length > 0) {
    const part = str.slice(-4)
    str = str.slice(0, -4)

    let partStr = ''
    const len = part.length
    for (let i = 0; i < len; i++) {
      const d = Number(part[i])
      if (d > 0) {
        const unitPos = len - 1 - i
        partStr += `${digits[d]}${units[unitPos]}`
      }
    }

    if (partStr) {
      result = `${partStr}${bigUnits[groupIdx]}${result}`
    }
    groupIdx++
  }

  return result
}

function createCardRow(overrides = {}) {
  const account = overrides.account || '복리후생비'
  const preset = ACCOUNT_PRESETS[account] || ACCOUNT_PRESETS['복리후생비']
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    date: overrides.date || getTodayIso(),
    account,
    summary: overrides.summary !== undefined ? overrides.summary : preset.defaultSummary,
    isSummaryManual: Boolean(overrides.isSummaryManual),
    merchant: overrides.merchant || '',
    amount: overrides.amount ?? '',
    note: overrides.note || ''
  }
}

function createExpenseRow(overrides = {}) {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    summary: overrides.summary || '',
    qty: overrides.qty ?? '',
    unitPrice: overrides.unitPrice ?? '',
    amount: overrides.amount ?? '',
    note: overrides.note || ''
  }
}

function BrandLogoMark() {
  return (
    <div className="wb-logo-box">
      <div className="wb-logo-word">
        <span className="wb-logo-m">M</span>
        <span className="wb-logo-a">A</span>
        <span className="wb-logo-c">C</span>
        <span className="wb-logo-e">E</span>
      </div>
      <div className="wb-logo-sub">
        <span style={{ color: '#0284c7' }}>Mark</span>{' '}
        <span style={{ color: '#f43f5e' }}>And</span>{' '}
        <span style={{ color: '#f59e0b' }}>Coding</span>{' '}
        <span style={{ color: '#334155' }}>Equipment CO ., LTD</span>
      </div>
      <div className="wb-logo-kr">
        ㈜ 메 이 쓰
      </div>
    </div>
  )
}

export default function Workbook({ user }) {
  const [activeTab, setActiveTab] = useState('card') // 'card' | 'leave' | 'expense'
  const [profileExtra, setProfileExtra] = useState({
    department: '',
    position: '',
    corporate_card_no: ''
  })

  // 헤더 표시 기준과 동일한 로그인 사용자 이름 추출
  const userName = useMemo(() => {
    return String(
      user?.full_name || user?.name || user?.author || user?.username || ''
    ).trim()
  }, [user])

  // 로그인 사용자 객체 또는 profiles 테이블에서 소속·직위·법인카드번호 불러오기
  useEffect(() => {
    let cancelled = false
    const directDept = user?.department || user?.dept || ''
    const directPos = user?.position || user?.job_title || user?.title || ''
    const directCard = user?.corporate_card_no || user?.card_no || user?.cardNumber || ''

    setProfileExtra({
      department: directDept,
      position: directPos,
      corporate_card_no: directCard
    })

    if (!user?.id && !user?.username) return

    ;(async () => {
      try {
        const supabaseClient = await getSupabaseClientSafe()
        if (!supabaseClient || cancelled) return

        let query = supabaseClient
          .from('profiles')
          .select('department, position, corporate_card_no')
        if (user?.id) query = query.eq('id', user.id)
        else query = query.eq('username', user.username)

        const { data, error } = await query.maybeSingle()
        if (!error && data && !cancelled) {
          setProfileExtra((prev) => ({
            department: prev.department || data.department || '',
            position: prev.position || data.position || '',
            corporate_card_no: prev.corporate_card_no || data.corporate_card_no || ''
          }))
        }
      } catch (err) {
        console.error('프로필 추가정보 조회 오류:', err)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [user])

  // -------------------------------------------------------------------------
  // 1. 법인카드 사용내역서 상태
  // -------------------------------------------------------------------------
  const [cardSpender, setCardSpender] = useState('')
  const [cardNumber, setCardNumber] = useState('')
  const [cardRows, setCardRows] = useState(() => [createCardRow()])
  const [includeCardReceiptPage, setIncludeCardReceiptPage] = useState(true)
  const [cardReceiptStyle, setCardReceiptStyle] = useState('guide') // 'guide' | 'blank'
  const [showCardPreviewModal, setShowCardPreviewModal] = useState(false)

  useEffect(() => {
    if (userName) setCardSpender(userName)
  }, [userName])

  useEffect(() => {
    setCardNumber(profileExtra.corporate_card_no || '')
  }, [profileExtra.corporate_card_no])

  const cardAggregates = useMemo(() => {
    const totals = {}
    SUMMARY_ACCOUNTS.forEach((acc) => {
      totals[acc] = 0
    })

    let grandTotal = 0
    const validDates = []

    cardRows.forEach((row) => {
      const amt = Number(row.amount) || 0
      grandTotal += amt
      if (row.account && Object.prototype.hasOwnProperty.call(totals, row.account)) {
        totals[row.account] += amt
      }
      if (row.date && /^\d{4}-\d{2}-\d{2}$/.test(row.date)) {
        validDates.push(row.date)
      }
    })

    validDates.sort()
    const minDate = validDates[0] || ''
    const maxDate = validDates[validDates.length - 1] || ''
    const periodText =
      minDate && maxDate ? `${minDate.replaceAll('-', '.')} ~ ${maxDate.replaceAll('-', '.')}` : ''

    return { totals, grandTotal, minDate, maxDate, periodText }
  }, [cardRows])

  const missingNoteRows = useMemo(() => {
    return cardRows.filter((row) => {
      const preset = ACCOUNT_PRESETS[row.account]
      if (!preset?.requiresNote) return false
      const hasAmountOrMerchant = Boolean(row.merchant.trim() || (Number(row.amount) || 0) > 0)
      return hasAmountOrMerchant && !row.note.trim()
    })
  }, [cardRows])

  const handleCardRowChange = useCallback((rowId, field, value) => {
    setCardRows((prev) =>
      prev.map((row) => {
        if (row.id !== rowId) return row

        if (field === 'account') {
          const preset = ACCOUNT_PRESETS[value]
          return {
            ...row,
            account: value,
            summary: row.isSummaryManual ? row.summary : (preset?.defaultSummary ?? row.summary)
          }
        }

        if (field === 'summary') {
          return {
            ...row,
            summary: value,
            isSummaryManual: true
          }
        }

        return {
          ...row,
          [field]: value
        }
      })
    )
  }, [])

  const applySummaryChip = useCallback((rowId, chipText) => {
    setCardRows((prev) =>
      prev.map((row) =>
        row.id === rowId ? { ...row, summary: chipText, isSummaryManual: true } : row
      )
    )
  }, [])

  const addCardRow = useCallback(() => {
    setCardRows((prev) => {
      const lastRow = prev[prev.length - 1]
      return [...prev, createCardRow({ date: lastRow?.date || getTodayIso() })]
    })
  }, [])

  const removeCardRow = useCallback((rowId) => {
    setCardRows((prev) => {
      if (prev.length <= 1) return [createCardRow()]
      return prev.filter((r) => r.id !== rowId)
    })
  }, [])

  const resetCardForm = useCallback(() => {
    setCardSpender(userName)
    setCardNumber(profileExtra.corporate_card_no || '')
    setCardRows([createCardRow()])
  }, [userName, profileExtra.corporate_card_no])

  // -------------------------------------------------------------------------
  // 2. 휴가원 상태
  // -------------------------------------------------------------------------
  const [leaveDept, setLeaveDept] = useState('')
  const [leavePosition, setLeavePosition] = useState('')
  const [leaveName, setLeaveName] = useState('')
  const [leaveStartDate, setLeaveStartDate] = useState(getTodayIso())
  const [leaveEndDate, setLeaveEndDate] = useState(getTodayIso())
  const [leaveTypeId, setLeaveTypeId] = useState(1)
  const [leaveReason, setLeaveReason] = useState('')
  const [leaveAttachment, setLeaveAttachment] = useState('')
  const [leaveSubmitDate, setLeaveSubmitDate] = useState(getTodayIso())

  useEffect(() => {
    if (userName) setLeaveName(userName)
  }, [userName])

  useEffect(() => {
    if (profileExtra.department) setLeaveDept(profileExtra.department)
    if (profileExtra.position) setLeavePosition(profileExtra.position)
  }, [profileExtra.department, profileExtra.position])

  const leaveDays = useMemo(() => {
    if (leaveTypeId === 5) return 0.5
    if (leaveTypeId === 6) return 0.25
    return calcInclusiveDays(leaveStartDate, leaveEndDate)
  }, [leaveTypeId, leaveStartDate, leaveEndDate])

  // -------------------------------------------------------------------------
  // 3. 지출결의서 상태 (영수증 첨부 뒷장 기본 미포함)
  // -------------------------------------------------------------------------
  const [expenseMonth, setExpenseMonth] = useState(() => String(new Date().getMonth() + 1))
  const [expenseDept, setExpenseDept] = useState('')
  const [expensePosition, setExpensePosition] = useState('')
  const [expenseAuthor, setExpenseAuthor] = useState('')
  const [expenseDate, setExpenseDate] = useState(getTodayIso())
  const [expensePayMethod, setExpensePayMethod] = useState('법인카드')
  const [expenseVendor, setExpenseVendor] = useState('')
  const [expensePurpose, setExpensePurpose] = useState('')
  const [expenseVatMode, setExpenseVatMode] = useState('VAT 포함')
  const [expenseRows, setExpenseRows] = useState(() => [createExpenseRow()])
  const [includeExpenseBackPage, setIncludeExpenseBackPage] = useState(false)
  const [expenseBackStyle, setExpenseBackStyle] = useState('guide') // 'guide' | 'blank'
  const [showExpensePreviewModal, setShowExpensePreviewModal] = useState(false)

  useEffect(() => {
    if (userName) setExpenseAuthor(userName)
  }, [userName])

  useEffect(() => {
    if (profileExtra.department) setExpenseDept(profileExtra.department)
    if (profileExtra.position) setExpensePosition(profileExtra.position)
  }, [profileExtra.department, profileExtra.position])

  const expenseTotal = useMemo(() => {
    return expenseRows.reduce((sum, row) => sum + (Number(row.amount) || 0), 0)
  }, [expenseRows])

  const handleExpenseRowChange = useCallback((rowId, field, value) => {
    setExpenseRows((prev) =>
      prev.map((row) => {
        if (row.id !== rowId) return row
        const updated = { ...row, [field]: value }
        if (field === 'qty' || field === 'unitPrice') {
          const q = Number(field === 'qty' ? value : updated.qty)
          const u = Number(field === 'unitPrice' ? value : updated.unitPrice)
          if (q > 0 && u > 0) {
            updated.amount = String(Math.round(q * u))
          } else if (!value && (field === 'qty' ? !updated.unitPrice : !updated.qty)) {
            updated.amount = ''
          }
        }
        return updated
      })
    )
  }, [])

  const addExpenseRow = useCallback(() => {
    setExpenseRows((prev) => {
      if (prev.length >= 9) return prev
      return [...prev, createExpenseRow()]
    })
  }, [])

  const removeExpenseRow = useCallback((rowId) => {
    setExpenseRows((prev) => {
      if (prev.length <= 1) return [createExpenseRow()]
      return prev.filter((r) => r.id !== rowId)
    })
  }, [])

  const triggerPrint = useCallback(() => {
    window.setTimeout(() => {
      window.print()
    }, 60)
  }, [])

  // -------------------------------------------------------------------------
  // 양식 렌더러 (화면 미리보기 및 인쇄 루트 공용)
  // -------------------------------------------------------------------------
  const renderCardSheet = (keyPrefix = 'card') => {
    const dottedCount = Math.max(0, 4 - cardRows.length)
    const yearMonthLabel = cardAggregates.minDate
      ? `${cardAggregates.minDate.split('-')[0]}년 ${Number(cardAggregates.minDate.split('-')[1])}월`
      : `${new Date().getFullYear()}년 ${new Date().getMonth() + 1}월`

    const totalMatrixRows = SUMMARY_ACCOUNTS.length + 1

    return (
      <>
        <div key={`${keyPrefix}-p1`} className="wb-a4-sheet">
          <div className="wb-sheet-body">
            {/* 상단 제목 + 우측 결재란 (담당 / 팀장 / 대표) */}
            <div className="wb-card-top-row">
              <div className="wb-card-title-wrap">
                <div className="wb-card-title-classic">법인카드사용내역</div>
              </div>

              <table className="wb-card-sign-table">
                <thead>
                  <tr>
                    <th rowSpan={2} style={{ width: '24px', backgroundColor: '#f8fafc' }}>
                      결<br />재
                    </th>
                    <th style={{ height: '20px', backgroundColor: '#f8fafc', fontWeight: 600 }}>담당</th>
                    <th style={{ height: '20px', backgroundColor: '#f8fafc', fontWeight: 600 }}>팀장</th>
                    <th style={{ height: '20px', backgroundColor: '#f8fafc', fontWeight: 600 }}>대표</th>
                  </tr>
                  <tr>
                    <td style={{ height: '42px' }} />
                    <td style={{ height: '42px' }} />
                    <td style={{ height: '42px' }} />
                  </tr>
                </thead>
              </table>
            </div>

            {/* 상단 요약 매트릭스 (카드번호 / 지출기간 / 지출인 + 7개 계정과목 + 합계) */}
            <table className="wb-card-matrix-table">
              <thead>
                <tr>
                  <th className="wb-card-matrix-th" style={{ width: '24%' }}>카드번호</th>
                  <th className="wb-card-matrix-th" style={{ width: '22%' }}>계정과목</th>
                  <th className="wb-card-matrix-th" style={{ width: '16%' }}>금액</th>
                  <th className="wb-card-matrix-th" style={{ width: '38%' }}>비고</th>
                </tr>
              </thead>
              <tbody>
                {SUMMARY_ACCOUNTS.map((acc, idx) => {
                  const amt = cardAggregates.totals[acc] || 0
                  return (
                    <tr key={acc}>
                      {idx === 0 && (
                        <td
                          rowSpan={totalMatrixRows}
                          className="wb-text-center wb-num"
                          style={{ verticalAlign: 'middle', fontWeight: 600 }}
                        >
                          {cardNumber || '-'}
                        </td>
                      )}
                      <td className="wb-text-center">{acc}</td>
                      <td className="wb-text-right wb-num">
                        {amt > 0 ? formatNumber(amt) : '-'}
                      </td>
                      {idx === 0 && (
                        <td
                          rowSpan={totalMatrixRows}
                          style={{ verticalAlign: 'top', padding: '6px 8px' }}
                        >
                          {cardAggregates.periodText ? `기간: ${cardAggregates.periodText}` : ''}
                        </td>
                      )}
                    </tr>
                  )
                })}
                <tr className="wb-card-matrix-total">
                  <td className="wb-text-center">합계</td>
                  <td className="wb-text-right wb-num">
                    {cardAggregates.grandTotal > 0 ? formatNumber(cardAggregates.grandTotal) : '-'}
                  </td>
                </tr>
              </tbody>
            </table>

            {/* 지출기간 / 지출인 메타 바 */}
            <div className="wb-card-meta">
              <span>지출기간 : {yearMonthLabel}{cardAggregates.periodText ? ` (${cardAggregates.periodText})` : ''}</span>
              <span>지출인 : {cardSpender || ''}</span>
            </div>

            {/* 상세 내역 테이블 */}
            <table className="wb-card-table">
              <thead>
                <tr>
                  <th className="wb-card-detail-th" style={{ width: '11%' }}>날짜</th>
                  <th className="wb-card-detail-th" style={{ width: '15%' }}>계정과목</th>
                  <th className="wb-card-detail-th" style={{ width: '19%' }}>적요</th>
                  <th className="wb-card-detail-th" style={{ width: '21%' }}>지출처</th>
                  <th className="wb-card-detail-th" style={{ width: '14%' }}>금액</th>
                  <th className="wb-card-detail-th" style={{ width: '20%' }}>비고</th>
                </tr>
              </thead>
              <tbody>
                {cardRows.map((row) => {
                  const amt = Number(row.amount) || 0
                  return (
                    <tr key={row.id}>
                      <td className="wb-text-center wb-num">{formatShortDate(row.date)}</td>
                      <td className="wb-text-center">{row.account}</td>
                      <td>{row.summary}</td>
                      <td>{row.merchant}</td>
                      <td className="wb-text-right wb-num">
                        {amt > 0 ? formatNumber(amt) : ''}
                      </td>
                      <td>{row.note}</td>
                    </tr>
                  )
                })}
                {Array.from({ length: dottedCount }).map((_, idx) => (
                  <tr key={`card-dot-${idx}`} className="wb-card-dotted-row">
                    <td />
                    <td />
                    <td />
                    <td />
                    <td />
                    <td />
                  </tr>
                ))}
                <tr className="wb-card-total-row">
                  <td colSpan={4} className="wb-text-center">
                    합 계
                  </td>
                  <td className="wb-text-right wb-num">
                    {cardAggregates.grandTotal > 0 ? formatNumber(cardAggregates.grandTotal) : ''}
                  </td>
                  <td />
                </tr>
              </tbody>
            </table>
          </div>

          {/* 하단 고정 MACE 로고 */}
          <div className="wb-card-footer-logo">
            <span className="wb-logo-m">M</span>
            <span className="wb-logo-a">A</span>
            <span className="wb-logo-c">C</span>
            <span className="wb-logo-e">E</span>
          </div>
        </div>

        {/* 법인카드 영수증 첨부용 2페이지(뒷장) */}
        {includeCardReceiptPage && (
          <div
            key={`${keyPrefix}-p2`}
            className="wb-a4-sheet wb-page-break wb-receipt-page"
          >
            {cardReceiptStyle === 'blank' ? (
              <div style={{ flex: 1 }} />
            ) : (
              <>
                <div>
                  <div className="wb-receipt-header">
                    <span className="wb-font-bold" style={{ color: '#1e293b' }}>[법인카드 영수증(전표) 첨부란]</span>
                    <span className="wb-num">
                      지출인: {cardSpender || '-'} &nbsp;|&nbsp; 카드번호: {cardNumber || '-'} &nbsp;|&nbsp; 기간: {cardAggregates.periodText || '-'} &nbsp;|&nbsp; 합계: ₩{formatNumber(cardAggregates.grandTotal)}
                    </span>
                  </div>
                  <div className="wb-receipt-dropzone">
                    <span className="wb-font-semibold" style={{ color: '#64748b' }}>
                      법인카드 영수증 및 매출전표를 이곳에 부착하여 제출해 주십시오.
                    </span>
                    <span>(가맹점 영수증 · 간이영수증 · 세금계산서/거래명세서 등)</span>
                  </div>
                </div>
                <div className="wb-receipt-footer">
                  ㈜ 메 이 쓰 · 법인카드사용내역 영수증 첨부용 뒷장 (2 / 2)
                </div>
              </>
            )}
          </div>
        )}
      </>
    )
  }

  const renderLeaveSheet = (keyPrefix = 'leave') => {
    const startParts = leaveStartDate && /^\d{4}-\d{2}-\d{2}$/.test(leaveStartDate)
      ? leaveStartDate.split('-')
      : ['', '', '']
    const endParts = leaveEndDate && /^\d{4}-\d{2}-\d{2}$/.test(leaveEndDate)
      ? leaveEndDate.split('-')
      : ['', '', '']

    return (
      <div key={keyPrefix} className="wb-a4-sheet">
        <div className="wb-sheet-body">
          <div className="wb-leave-top">
            <BrandLogoMark />

            {/* 결재란 (담당 / 부서장 / 대표이사) */}
            <table className="wb-leave-sign-table">
              <thead>
                <tr>
                  <th rowSpan={2} style={{ width: '24px', backgroundColor: '#f8fafc' }}>
                    결<br />재
                  </th>
                  <th style={{ height: '22px', backgroundColor: '#f8fafc', fontWeight: 600 }}>담당</th>
                  <th style={{ height: '22px', backgroundColor: '#f8fafc', fontWeight: 600 }}>부서장</th>
                  <th style={{ height: '22px', backgroundColor: '#f8fafc', fontWeight: 600 }}>대표이사</th>
                </tr>
                <tr>
                  <td style={{ height: '48px' }} />
                  <td style={{ height: '48px' }} />
                  <td style={{ height: '48px' }} />
                </tr>
              </thead>
            </table>
          </div>

          <div className="wb-leave-outer">
            <div className="wb-leave-title">휴 가 원</div>

            <table className="wb-leave-table">
              <tbody>
                <tr>
                  <th style={{ width: '16%', height: '38px', backgroundColor: '#f8fafc' }}>소 속</th>
                  <td style={{ width: '17%', padding: '4px 8px', textAlign: 'center' }}>{leaveDept}</td>
                  <th style={{ width: '16%', backgroundColor: '#f8fafc' }}>직 위</th>
                  <td style={{ width: '17%', padding: '4px 8px', textAlign: 'center' }}>{leavePosition}</td>
                  <th style={{ width: '16%', backgroundColor: '#f8fafc' }}>성 명</th>
                  <td style={{ width: '18%', padding: '4px 8px', textAlign: 'center', fontWeight: 600 }}>
                    {leaveName}
                  </td>
                </tr>

                <tr>
                  <th style={{ height: '78px', backgroundColor: '#f8fafc' }}>기 간</th>
                  <td colSpan={5}>
                    <div className="wb-leave-period-cell">
                      <div className="wb-leave-period-dates wb-num">
                        <div>
                          {startParts[0] ? `${startParts[0]}년 ${Number(startParts[1])}월 ${Number(startParts[2])}일` : '     년   월   일'} 부터
                        </div>
                        <div>
                          {endParts[0] ? `${endParts[0]}년 ${Number(endParts[1])}월 ${Number(endParts[2])}일` : '     년   월   일'} 까지
                        </div>
                      </div>
                      <div className="wb-leave-period-days wb-num">
                        ( <strong>{leaveDays}</strong> 일간 )
                      </div>
                    </div>
                  </td>
                </tr>

                <tr>
                  <th style={{ height: '82px', backgroundColor: '#f8fafc' }}>휴가 구분</th>
                  <td colSpan={5}>
                    <div className="wb-leave-type-table-grid">
                      {LEAVE_TYPES.map((item) => {
                        const isSelected = leaveTypeId === item.id
                        return (
                          <div
                            key={item.id}
                            className={isSelected ? 'wb-leave-highlight' : ''}
                            style={{
                              padding: '3px 6px',
                              borderRadius: '4px',
                              fontWeight: isSelected ? 700 : 400
                            }}
                          >
                            {item.label}
                          </div>
                        )
                      })}
                    </div>
                  </td>
                </tr>

                <tr>
                  <th style={{ height: '54px', backgroundColor: '#f8fafc' }}>사 유</th>
                  <td colSpan={5} style={{ padding: '6px 12px' }}>
                    {leaveReason}
                  </td>
                </tr>

                <tr>
                  <th style={{ height: '42px', backgroundColor: '#f8fafc' }}>첨 부</th>
                  <td colSpan={5} style={{ padding: '6px 12px' }}>
                    {leaveAttachment}
                  </td>
                </tr>

                <tr>
                  <td colSpan={6} className="wb-leave-sign-cell">
                    <div className="wb-leave-sign-lead">
                      상기와 같은 사유로 휴가원을 제출하오니 허가하여 주시기 바랍니다.
                    </div>
                    <div className="wb-leave-sign-date wb-num">
                      {formatKoreanDate(leaveSubmitDate)}
                    </div>
                    <div className="wb-leave-sign-person">
                      <span>신청인 :</span>
                      <span style={{ minWidth: '100px', textAlign: 'center', fontWeight: 600 }}>
                        {leaveName}
                      </span>
                      <span>(인)</span>
                    </div>
                  </td>
                </tr>

                <tr>
                  <td colSpan={6} className="wb-leave-notice-cell">
                    <div>※ 휴가원 제출 시 유의사항</div>
                    <div>1. 연차/월차/반차/경조사 등 휴가 사용 전 결재 완료 후 사용함을 원칙으로 합니다.</div>
                    <div>2. 경조사 및 공가 등 증빙서류가 필요한 경우 관련 증빙을 첨부하여 제출해 주십시오.</div>
                  </td>
                </tr>
              </tbody>
            </table>

            <div className="wb-leave-company-footer">
              ㈜ 메 이 쓰
            </div>
          </div>
        </div>
      </div>
    )
  }

  const renderExpenseSheet = (keyPrefix = 'expense') => {
    const targetExpenseRows = Math.max(3, expenseRows.length)
    const emptyRowsCount = Math.max(0, targetExpenseRows - expenseRows.length)
    const koreanAmountText = expenseTotal > 0 ? numberToKoreanWon(expenseTotal) : ''
    const hasPurchaseMeta = Boolean(
      expenseDept.trim() ||
      expensePosition.trim() ||
      expensePayMethod.trim() ||
      expenseVendor.trim() ||
      expensePurpose.trim()
    )

    return (
      <>
        <div key={`${keyPrefix}-p1`} className="wb-a4-sheet">
          <div className="wb-sheet-body">
            <div className="wb-expense-top">
              <BrandLogoMark />

              {/* 결재란: 보고자 칸은 서명용 빈칸으로 유지 */}
              <table className="wb-expense-sign-table">
                <thead>
                  <tr>
                    <th rowSpan={2} style={{ width: '24px', backgroundColor: '#f8fafc' }}>
                      결<br />재
                    </th>
                    <th style={{ height: '22px', backgroundColor: '#f8fafc', fontWeight: 600 }}>보고자</th>
                    <th style={{ height: '22px', backgroundColor: '#f8fafc', fontWeight: 600 }}>부서장</th>
                    <th style={{ height: '22px', backgroundColor: '#f8fafc', fontWeight: 600 }}>대표이사</th>
                  </tr>
                  <tr>
                    <td style={{ height: '48px' }} />
                    <td style={{ height: '48px' }} />
                    <td style={{ height: '48px' }} />
                  </tr>
                </thead>
              </table>
            </div>

            <div className="wb-expense-box">
              <div className="wb-expense-title">
                지 출 결 의 서
              </div>

              <div className="wb-expense-amount-line">
                <div style={{ display: 'flex', alignItems: 'center', gap: '24px' }}>
                  <span className="wb-font-semibold">일금</span>
                  <span className="wb-font-semibold" style={{ color: '#0f172a' }}>
                    {koreanAmountText || ''}
                  </span>
                </div>
                <span className="wb-font-semibold" style={{ paddingRight: '24px' }}>
                  원정 {expenseTotal > 0 && expenseVatMode ? `(${expenseVatMode})` : ''}
                </span>
              </div>

              <div className="wb-expense-month-line">
                <div style={{ display: 'flex', alignItems: 'center', gap: '36px' }}>
                  <span>지출</span>
                  <span className="wb-num">{expenseMonth ? `${expenseMonth} 월` : '    월'}</span>
                </div>
                {(expenseDept || expensePosition) && (
                  <span style={{ fontSize: '12px', color: '#334155' }}>
                    소속/직위 : {[expenseDept, expensePosition].filter(Boolean).join(' / ')}
                  </span>
                )}
              </div>

              {hasPurchaseMeta && (
                <table className="wb-expense-purchase-info">
                  <tbody>
                    <tr>
                      <th style={{ width: '16%' }}>결제구분</th>
                      <td style={{ width: '34%' }}>{expensePayMethod || '-'}</td>
                      <th style={{ width: '16%' }}>구매처(공급처)</th>
                      <td style={{ width: '34%' }}>{expenseVendor || '-'}</td>
                    </tr>
                    <tr>
                      <th>구입 목적(용도)</th>
                      <td colSpan={3}>{expensePurpose || '-'}</td>
                    </tr>
                  </tbody>
                </table>
              )}

              <table className="wb-expense-table">
                <thead>
                  <tr>
                    <th colSpan={4} style={{ letterSpacing: '1.5em', fontWeight: 700, backgroundColor: '#f8fafc' }}>
                      내 역
                    </th>
                  </tr>
                  <tr>
                    <th style={{ width: '10%' }} />
                    <th style={{ width: '38%', fontWeight: 600 }}>적 &nbsp;&nbsp;&nbsp;&nbsp; 요</th>
                    <th style={{ width: '24%', fontWeight: 600 }}>금 &nbsp;&nbsp;&nbsp;&nbsp; 액</th>
                    <th style={{ width: '28%', fontWeight: 600 }}>비 &nbsp;&nbsp;&nbsp;&nbsp; 고</th>
                  </tr>
                </thead>
                <tbody>
                  {expenseRows.map((row, idx) => {
                    const q = Number(row.qty) || 0
                    const u = Number(row.unitPrice) || 0
                    const qtyPriceText = q > 0 && u > 0 ? ` (${formatNumber(u)}원×${q})` : ''
                    return (
                      <tr key={row.id} style={{ height: '26px' }}>
                        {idx === 0 && (
                          <td rowSpan={targetExpenseRows} className="wb-text-center" />
                        )}
                        <td style={{ height: '26px' }}>
                          {row.summary}
                          {qtyPriceText && (
                            <span className="wb-num" style={{ fontSize: '10.5px', color: '#475569' }}>
                              {qtyPriceText}
                            </span>
                          )}
                        </td>
                        <td className="wb-text-right wb-num" style={{ height: '26px' }}>
                          {(Number(row.amount) || 0) > 0 ? `₩${formatNumber(row.amount)}` : ''}
                        </td>
                        <td style={{ height: '26px' }}>{row.note}</td>
                      </tr>
                    )
                  })}
                  {Array.from({ length: emptyRowsCount }).map((_, idx) => {
                    const rowIndex = expenseRows.length + idx
                    return (
                      <tr key={`exp-empty-${idx}`} style={{ height: '26px' }}>
                        {rowIndex === 0 && (
                          <td rowSpan={targetExpenseRows} className="wb-text-center" />
                        )}
                        <td style={{ height: '26px' }} />
                        <td style={{ height: '26px' }} />
                        <td style={{ height: '26px' }} />
                      </tr>
                    )
                  })}
                  <tr className="wb-font-semibold" style={{ height: '28px' }}>
                    <td className="wb-text-center">계</td>
                    <td />
                    <td className="wb-text-right wb-num">
                      {expenseTotal > 0 ? `₩${formatNumber(expenseTotal)}` : ''}
                    </td>
                    <td />
                  </tr>
                </tbody>
              </table>

              <div className="wb-expense-date wb-num">
                {formatKoreanDate(expenseDate)}
              </div>

              <div className="wb-expense-author">
                <span>작성자 :</span>
                <span style={{ minWidth: '110px', textAlign: 'center', fontWeight: 500, letterSpacing: '0.2em' }}>
                  {expenseAuthor || ''}
                </span>
                <span>(인)</span>
              </div>
            </div>
          </div>

          <div className="wb-expense-bottom-mark">
            (주)메이쓰
          </div>
        </div>

        {/* 지출결의서 2페이지 영수증 첨부 뒷장 (옵션 체크 시에만 출력) */}
        {includeExpenseBackPage && (
          <div
            key={`${keyPrefix}-p2`}
            className="wb-a4-sheet wb-page-break wb-receipt-page"
          >
            {expenseBackStyle === 'blank' ? (
              <div style={{ flex: 1 }} />
            ) : (
              <>
                <div>
                  <div className="wb-receipt-header">
                    <span className="wb-font-bold" style={{ color: '#1e293b' }}>[지출결의서 증빙 첨부란]</span>
                    <span className="wb-num">
                      작성자: {expenseAuthor || '-'} &nbsp;|&nbsp; 작성일: {expenseDate || '-'} &nbsp;|&nbsp; 합계: ₩{formatNumber(expenseTotal)}
                    </span>
                  </div>
                  <div className="wb-receipt-dropzone">
                    <span className="wb-font-semibold" style={{ color: '#64748b' }}>
                      증빙 영수증을 이곳에 부착해 주세요.
                    </span>
                  </div>
                </div>
                <div className="wb-receipt-footer">
                  ㈜ 메 이 쓰 · 증빙 첨부용 뒷장
                </div>
              </>
            )}
          </div>
        )}
      </>
    )
  }

  return (
    <div className="wb-root">
      <style>{WORKBOOK_STYLES}</style>

      {/* 화면용 워크북 영역 */}
      <div className="wb-no-print wb-stack" style={{ maxWidth: '1440px', margin: '0 auto' }}>
        {/* 상단 탭 및 사용자 프로필 요약 바 */}
        <div className="wb-panel wb-row-between">
          <div className="wb-flex-gap">
            <button
              type="button"
              onClick={() => setActiveTab('card')}
              className={`wb-tab-btn ${activeTab === 'card' ? 'is-active' : ''}`}
            >
              <CreditCard size={15} />
              <span>법인카드 사용내역서</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('leave')}
              className={`wb-tab-btn ${activeTab === 'leave' ? 'is-active' : ''}`}
            >
              <CalendarOff size={15} />
              <span>휴가원</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('expense')}
              className={`wb-tab-btn ${activeTab === 'expense' ? 'is-active' : ''}`}
            >
              <Receipt size={15} />
              <span>지출결의서</span>
            </button>
          </div>

          <div className="wb-flex-gap">
            <span className="wb-badge">
              사용자: {userName || '-'}
            </span>
            {profileExtra.department && (
              <span className="wb-badge">
                소속: {profileExtra.department}
              </span>
            )}
            {profileExtra.position && (
              <span className="wb-badge">
                직위: {profileExtra.position}
              </span>
            )}
            {profileExtra.corporate_card_no && (
              <span className="wb-badge wb-badge-accent wb-num">
                카드: {profileExtra.corporate_card_no}
              </span>
            )}
          </div>
        </div>

        {/* 1. 법인카드 사용내역서 탭 */}
        {activeTab === 'card' && (
          <div className="wb-panel wb-stack">
            <div className="wb-row-between" style={{ paddingBottom: '12px', borderBottom: '1px solid #f1f5f9' }}>
              <div>
                <h2 className="wb-title">법인카드 사용내역서 작성</h2>
                <p className="wb-subtitle">
                  계정과목 선택 시 적요가 자동 추천되며, 인쇄 시 2페이지 영수증 첨부 뒷장이 함께 출력됩니다.
                </p>
              </div>

              <div className="wb-flex-gap">
                <label className="wb-check-pill">
                  <input
                    type="checkbox"
                    checked={includeCardReceiptPage}
                    onChange={(e) => setIncludeCardReceiptPage(e.target.checked)}
                    style={{ margin: 0, cursor: 'pointer' }}
                  />
                  <span>영수증 첨부 뒷장</span>
                </label>

                {includeCardReceiptPage && (
                  <select
                    value={cardReceiptStyle}
                    onChange={(e) => setCardReceiptStyle(e.target.value)}
                    className="wb-select"
                  >
                    <option value="guide">첨부란 가이드</option>
                    <option value="blank">완전 백지</option>
                  </select>
                )}

                <button
                  type="button"
                  onClick={resetCardForm}
                  className="wb-btn"
                >
                  <RotateCcw size={13} />
                  <span>초기화</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowCardPreviewModal(true)}
                  className="wb-btn wb-btn-soft"
                >
                  <Eye size={13} />
                  <span>출력 미리보기</span>
                </button>

                <button
                  type="button"
                  onClick={triggerPrint}
                  className="wb-btn wb-btn-primary"
                >
                  <Printer size={13} />
                  <span>인쇄</span>
                </button>
              </div>
            </div>

            {/* 지출인 / 카드번호 / 기간 / 합계 요약 */}
            <div className="wb-summary-box">
              <div>
                <label className="wb-field-label">지출인</label>
                <input
                  type="text"
                  value={cardSpender}
                  onChange={(e) => setCardSpender(e.target.value)}
                  className="wb-input"
                  style={{ fontWeight: 600 }}
                />
              </div>
              <div>
                <label className="wb-field-label">법인카드번호</label>
                <input
                  type="text"
                  value={cardNumber}
                  onChange={(e) => setCardNumber(e.target.value)}
                  placeholder="예: 4518-4445-1911-8928"
                  className="wb-input wb-num"
                  style={{ fontWeight: 600 }}
                />
              </div>
              <div>
                <label className="wb-field-label">지출기간 (자동)</label>
                <div className="wb-summary-value wb-num">
                  {cardAggregates.periodText || '날짜 입력 시 자동 계산'}
                </div>
              </div>
              <div>
                <label className="wb-field-label">총 지출합계</label>
                <div className="wb-summary-value is-total wb-num">
                  ₩ {formatNumber(cardAggregates.grandTotal)}
                </div>
              </div>
            </div>

            {/* 계정과목별 집계 바 */}
            <div className="wb-cat-grid">
              {SUMMARY_ACCOUNTS.map((acc) => (
                <div key={acc} className="wb-cat-card">
                  <div className="wb-cat-name">{acc}</div>
                  <div className="wb-cat-amt wb-num">
                    ₩ {formatNumber(cardAggregates.totals[acc])}
                  </div>
                </div>
              ))}
            </div>

            {missingNoteRows.length > 0 && (
              <div className="wb-alert-warn">
                <AlertCircle size={15} style={{ flexShrink: 0, color: '#d97706' }} />
                <span>
                  계정과목 기준에 따라 비고란 기재가 필요한 항목이 {missingNoteRows.length}건 있습니다. (동석자, 차량번호·차종, 방문/발송/접대 업체명 등)
                </span>
              </div>
            )}

            {/* 상세 내역 입력 리스트 */}
            <div className="wb-stack" style={{ gap: '10px' }}>
              {cardRows.map((row, index) => {
                const preset = ACCOUNT_PRESETS[row.account] || ACCOUNT_PRESETS['복리후생비']
                return (
                  <div key={row.id} className="wb-item-card">
                    <div className="wb-card-item-grid">
                      <div>
                        <label className="wb-field-label">#{index + 1} 날짜</label>
                        <input
                          type="date"
                          value={row.date}
                          onChange={(e) => handleCardRowChange(row.id, 'date', e.target.value)}
                          className="wb-input wb-num"
                        />
                      </div>

                      <div>
                        <label className="wb-field-label">계정과목</label>
                        <select
                          value={row.account}
                          onChange={(e) => handleCardRowChange(row.id, 'account', e.target.value)}
                          className="wb-input"
                          style={{ fontWeight: 600 }}
                        >
                          {SUMMARY_ACCOUNTS.map((acc) => (
                            <option key={acc} value={acc}>
                              {acc}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="wb-field-label">적요</label>
                        <input
                          type="text"
                          value={row.summary}
                          onChange={(e) => handleCardRowChange(row.id, 'summary', e.target.value)}
                          placeholder={preset.defaultSummary}
                          className="wb-input"
                        />
                      </div>

                      <div>
                        <label className="wb-field-label">지출처</label>
                        <input
                          type="text"
                          value={row.merchant}
                          onChange={(e) => handleCardRowChange(row.id, 'merchant', e.target.value)}
                          placeholder="사용처 입력"
                          className="wb-input"
                        />
                      </div>

                      <div>
                        <label className="wb-field-label">금액</label>
                        <input
                          type="number"
                          min="0"
                          step="1"
                          value={row.amount}
                          onChange={(e) => handleCardRowChange(row.id, 'amount', e.target.value)}
                          placeholder="0"
                          className="wb-input wb-num"
                          style={{ textAlign: 'right' }}
                        />
                      </div>

                      <div>
                        <label className="wb-field-label">비고</label>
                        <input
                          type="text"
                          value={row.note}
                          onChange={(e) => handleCardRowChange(row.id, 'note', e.target.value)}
                          placeholder={preset.notePlaceholder}
                          className="wb-input"
                        />
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', height: '31px' }}>
                        <button
                          type="button"
                          onClick={() => removeCardRow(row.id)}
                          title="행 삭제"
                          className="wb-btn"
                          style={{ padding: '7px' }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    {/* 추천 적요 칩 & 차량번호/안내 보조 */}
                    <div className="wb-row-between">
                      <div className="wb-flex-gap" style={{ gap: '5px' }}>
                        <span style={{ fontSize: '11px', color: '#94a3b8', marginRight: '2px' }}>
                          적요 추천:
                        </span>
                        {preset.suggestions.map((chip) => (
                          <button
                            key={chip}
                            type="button"
                            onClick={() => applySummaryChip(row.id, chip)}
                            className={`wb-chip ${row.summary === chip ? 'is-active' : ''}`}
                          >
                            {chip}
                          </button>
                        ))}
                        {row.account === '차량유지비' &&
                          VEHICLE_PRESETS.map((veh) => (
                            <button
                              key={veh}
                              type="button"
                              onClick={() => handleCardRowChange(row.id, 'note', veh)}
                              className="wb-chip-veh"
                            >
                              법인차량 목록: {veh}
                            </button>
                          ))}
                      </div>
                      <span style={{ fontSize: '11px', color: '#64748b' }}>{preset.noteHint}</span>
                    </div>
                  </div>
                )
              })}
            </div>

            <div>
              <button
                type="button"
                onClick={addCardRow}
                className="wb-add-btn"
              >
                <Plus size={14} />
                <span>내역 행 추가</span>
              </button>
            </div>
          </div>
        )}

        {/* 2. 휴가원 탭 (미리보기 축소 적용) */}
        {activeTab === 'leave' && (
          <div className="wb-leave-split">
            <div className="wb-panel wb-stack">
              <div className="wb-row-between" style={{ paddingBottom: '10px', borderBottom: '1px solid #f1f5f9' }}>
                <h2 className="wb-title">휴가원 작성</h2>
                <button
                  type="button"
                  onClick={triggerPrint}
                  className="wb-btn wb-btn-primary"
                >
                  <Printer size={13} />
                  <span>인쇄</span>
                </button>
              </div>

              <div className="wb-flex-gap">
                <div style={{ flex: 1, minWidth: '120px' }}>
                  <label className="wb-field-label">소속</label>
                  <input
                    type="text"
                    value={leaveDept}
                    onChange={(e) => setLeaveDept(e.target.value)}
                    placeholder="예: 기술부"
                    className="wb-input"
                  />
                </div>
                <div style={{ flex: 1, minWidth: '110px' }}>
                  <label className="wb-field-label">직위</label>
                  <input
                    type="text"
                    value={leavePosition}
                    onChange={(e) => setLeavePosition(e.target.value)}
                    placeholder="예: 차장"
                    className="wb-input"
                  />
                </div>
                <div style={{ flex: 1, minWidth: '110px' }}>
                  <label className="wb-field-label">성명</label>
                  <input
                    type="text"
                    value={leaveName}
                    onChange={(e) => setLeaveName(e.target.value)}
                    className="wb-input"
                    style={{ fontWeight: 600 }}
                  />
                </div>
              </div>

              <div className="wb-flex-gap">
                <div style={{ flex: 1, minWidth: '130px' }}>
                  <label className="wb-field-label">시작일</label>
                  <input
                    type="date"
                    value={leaveStartDate}
                    onChange={(e) => setLeaveStartDate(e.target.value)}
                    className="wb-input wb-num"
                  />
                </div>
                <div style={{ flex: 1, minWidth: '130px' }}>
                  <label className="wb-field-label">종료일</label>
                  <input
                    type="date"
                    value={leaveEndDate}
                    onChange={(e) => setLeaveEndDate(e.target.value)}
                    className="wb-input wb-num"
                  />
                </div>
                <div style={{ width: '92px' }}>
                  <label className="wb-field-label">일수</label>
                  <div className="wb-summary-value wb-num" style={{ justifyContent: 'center' }}>
                    {leaveDays}일
                  </div>
                </div>
              </div>

              <div>
                <label className="wb-field-label">휴가 구분</label>
                <div className="wb-leave-type-grid">
                  {LEAVE_TYPES.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setLeaveTypeId(item.id)}
                      className={`wb-leave-type-btn ${leaveTypeId === item.id ? 'is-active' : ''}`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="wb-field-label">사유</label>
                <input
                  type="text"
                  value={leaveReason}
                  onChange={(e) => setLeaveReason(e.target.value)}
                  placeholder="휴가 사유 입력"
                  className="wb-input"
                />
              </div>

              <div className="wb-flex-gap">
                <div style={{ flex: 1, minWidth: '140px' }}>
                  <label className="wb-field-label">첨부</label>
                  <input
                    type="text"
                    value={leaveAttachment}
                    onChange={(e) => setLeaveAttachment(e.target.value)}
                    placeholder="증빙 서류 등 (선택)"
                    className="wb-input"
                  />
                </div>
                <div style={{ flex: 1, minWidth: '130px' }}>
                  <label className="wb-field-label">제출일</label>
                  <input
                    type="date"
                    value={leaveSubmitDate}
                    onChange={(e) => setLeaveSubmitDate(e.target.value)}
                    className="wb-input wb-num"
                  />
                </div>
              </div>
            </div>

            <div className="wb-leave-preview-box">
              <div className="wb-row-between" style={{ marginBottom: '8px', padding: '0 4px' }}>
                <span style={{ fontSize: '12px', fontWeight: 700, color: '#334155' }}>
                  실시간 휴가원 양식 미리보기 (축소 보기)
                </span>
                <span style={{ fontSize: '11px', color: '#64748b' }}>
                  선택된 휴가 구분이 노란색으로 강조됩니다
                </span>
              </div>
              <div className="wb-leave-preview-wrap">
                <div className="wb-leave-preview-inner">
                  {renderLeaveSheet('preview-leave')}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 3. 지출결의서 탭 */}
        {activeTab === 'expense' && (
          <div className="wb-panel wb-stack">
            <div className="wb-row-between" style={{ paddingBottom: '12px', borderBottom: '1px solid #f1f5f9' }}>
              <div>
                <h2 className="wb-title">지출결의서 작성</h2>
                <p className="wb-subtitle">
                  금액 합계가 한글 금액(원정)으로 자동 변환되며, 영수증 첨부 뒷장은 필요할 때만 선택해 출력할 수 있습니다.
                </p>
              </div>

              <div className="wb-flex-gap">
                <label className="wb-check-pill">
                  <input
                    type="checkbox"
                    checked={includeExpenseBackPage}
                    onChange={(e) => setIncludeExpenseBackPage(e.target.checked)}
                    style={{ margin: 0, cursor: 'pointer' }}
                  />
                  <span>영수증 첨부 뒷장 (선택)</span>
                </label>

                {includeExpenseBackPage && (
                  <select
                    value={expenseBackStyle}
                    onChange={(e) => setExpenseBackStyle(e.target.value)}
                    className="wb-select"
                  >
                    <option value="guide">첨부란 가이드</option>
                    <option value="blank">완전 백지</option>
                  </select>
                )}

                <button
                  type="button"
                  onClick={() => setShowExpensePreviewModal(true)}
                  className="wb-btn wb-btn-soft"
                >
                  <Eye size={13} />
                  <span>출력 미리보기</span>
                </button>

                <button
                  type="button"
                  onClick={triggerPrint}
                  className="wb-btn wb-btn-primary"
                >
                  <Printer size={13} />
                  <span>인쇄</span>
                </button>
              </div>
            </div>

            <div className="wb-summary-box">
              <div>
                <label className="wb-field-label">지출 월</label>
                <input
                  type="number"
                  min="1"
                  max="12"
                  value={expenseMonth}
                  onChange={(e) => setExpenseMonth(e.target.value)}
                  className="wb-input wb-num"
                />
              </div>
              <div>
                <label className="wb-field-label">작성자 (소속/직위)</label>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <input
                    type="text"
                    value={expenseDept}
                    onChange={(e) => setExpenseDept(e.target.value)}
                    placeholder="소속"
                    className="wb-input"
                  />
                  <input
                    type="text"
                    value={expensePosition}
                    onChange={(e) => setExpensePosition(e.target.value)}
                    placeholder="직위"
                    className="wb-input"
                  />
                  <input
                    type="text"
                    value={expenseAuthor}
                    onChange={(e) => setExpenseAuthor(e.target.value)}
                    placeholder="성명"
                    className="wb-input"
                    style={{ fontWeight: 600 }}
                  />
                </div>
              </div>
              <div>
                <label className="wb-field-label">작성일자</label>
                <input
                  type="date"
                  value={expenseDate}
                  onChange={(e) => setExpenseDate(e.target.value)}
                  className="wb-input wb-num"
                />
              </div>
              <div>
                <label className="wb-field-label">합계 금액</label>
                <div className="wb-summary-value is-total wb-num">
                  ₩ {formatNumber(expenseTotal)}
                  {expenseTotal > 0 ? ` (${numberToKoreanWon(expenseTotal)} 원정)` : ''}
                </div>
              </div>
            </div>

            {/* 물품 구입 결재용 추가 정보 (결제구분 · 부가세 · 구매처 · 구입 목적) */}
            <div className="wb-expense-meta-grid">
              <div>
                <label className="wb-field-label">결제구분 / 부가세</label>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <select
                    value={expensePayMethod}
                    onChange={(e) => setExpensePayMethod(e.target.value)}
                    className="wb-input"
                    style={{ fontWeight: 600 }}
                  >
                    <option value="법인카드">법인카드</option>
                    <option value="계좌이체(세금계산서)">계좌이체(세금계산서)</option>
                    <option value="현금(개인선지급)">현금(개인선지급)</option>
                  </select>
                  <select
                    value={expenseVatMode}
                    onChange={(e) => setExpenseVatMode(e.target.value)}
                    className="wb-input"
                    style={{ width: '125px', flexShrink: 0 }}
                  >
                    <option value="VAT 포함">VAT 포함</option>
                    <option value="VAT 별도">VAT 별도</option>
                    <option value="">표기 안함</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="wb-field-label">구매처 (공급처)</label>
                <input
                  type="text"
                  value={expenseVendor}
                  onChange={(e) => setExpenseVendor(e.target.value)}
                  placeholder="예: (주)OOO, 쿠팡, 네이버쇼핑 등"
                  className="wb-input"
                />
              </div>
              <div>
                <label className="wb-field-label">구입 목적 (용도)</label>
                <input
                  type="text"
                  value={expensePurpose}
                  onChange={(e) => setExpensePurpose(e.target.value)}
                  placeholder="예: 현장 납품용 설비 자재 구매 / 사무실 비품 교체"
                  className="wb-input"
                />
              </div>
            </div>

            <div className="wb-stack" style={{ gap: '8px' }}>
              {expenseRows.map((row, idx) => (
                <div key={row.id} className="wb-expense-row-grid">
                  <div style={{ fontSize: '12px', fontWeight: 700, color: '#64748b', textAlign: 'center' }}>
                    #{idx + 1}
                  </div>
                  <div>
                    <input
                      type="text"
                      value={row.summary}
                      onChange={(e) => handleExpenseRowChange(row.id, 'summary', e.target.value)}
                      placeholder="적요 (품목/규격)"
                      className="wb-input"
                    />
                  </div>
                  <div>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      value={row.qty}
                      onChange={(e) => handleExpenseRowChange(row.id, 'qty', e.target.value)}
                      placeholder="수량"
                      className="wb-input wb-num"
                      style={{ textAlign: 'right' }}
                    />
                  </div>
                  <div>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={row.unitPrice}
                      onChange={(e) => handleExpenseRowChange(row.id, 'unitPrice', e.target.value)}
                      placeholder="단가"
                      className="wb-input wb-num"
                      style={{ textAlign: 'right' }}
                    />
                  </div>
                  <div>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={row.amount}
                      onChange={(e) => handleExpenseRowChange(row.id, 'amount', e.target.value)}
                      placeholder="금액"
                      className="wb-input wb-num"
                      style={{ textAlign: 'right', fontWeight: 600 }}
                    />
                  </div>
                  <div>
                    <input
                      type="text"
                      value={row.note}
                      onChange={(e) => handleExpenseRowChange(row.id, 'note', e.target.value)}
                      placeholder={
                        expensePayMethod === '현금(개인선지급)'
                          ? '입금받을 계좌번호 입력하세요 (예: 국민 123456-01-123456)'
                          : '비고'
                      }
                      className="wb-input"
                    />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button
                      type="button"
                      onClick={() => removeExpenseRow(row.id)}
                      title="행 삭제"
                      className="wb-btn"
                      style={{ padding: '7px' }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {expenseRows.length < 9 && (
              <div>
                <button
                  type="button"
                  onClick={addExpenseRow}
                  className="wb-add-btn"
                >
                  <Plus size={14} />
                  <span>내역 행 추가 ({expenseRows.length}/9)</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 법인카드 인쇄 미리보기 모달 */}
      {showCardPreviewModal && activeTab === 'card' && (
        <div
          onClick={() => setShowCardPreviewModal(false)}
          className="wb-no-print"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 90,
            background: 'rgba(15, 23, 42, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px'
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: '#f1f5f9',
              borderRadius: '14px',
              border: '1px solid #cbd5e1',
              width: '100%',
              maxWidth: '920px',
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              boxShadow: '0 20px 35px rgba(15, 23, 42, 0.2)'
            }}
          >
            <div
              className="wb-row-between"
              style={{
                padding: '12px 16px',
                background: '#ffffff',
                borderBottom: '1px solid #e2e8f0'
              }}
            >
              <span style={{ fontSize: '14px', fontWeight: 700, color: '#0f172a' }}>
                법인카드 사용내역서 출력 미리보기
              </span>
              <div className="wb-flex-gap">
                <button
                  type="button"
                  onClick={triggerPrint}
                  className="wb-btn wb-btn-primary"
                >
                  <Printer size={13} />
                  <span>바로 인쇄</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowCardPreviewModal(false)}
                  className="wb-btn"
                  style={{ padding: '6px' }}
                >
                  <X size={15} />
                </button>
              </div>
            </div>
            <div style={{ padding: '16px', overflow: 'auto', display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {renderCardSheet('modal-card')}
            </div>
          </div>
        </div>
      )}

      {/* 지출결의서 인쇄 미리보기 모달 */}
      {showExpensePreviewModal && activeTab === 'expense' && (
        <div
          onClick={() => setShowExpensePreviewModal(false)}
          className="wb-no-print"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 90,
            background: 'rgba(15, 23, 42, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px'
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: '#f1f5f9',
              borderRadius: '14px',
              border: '1px solid #cbd5e1',
              width: '100%',
              maxWidth: '920px',
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              boxShadow: '0 20px 35px rgba(15, 23, 42, 0.2)'
            }}
          >
            <div
              className="wb-row-between"
              style={{
                padding: '12px 16px',
                background: '#ffffff',
                borderBottom: '1px solid #e2e8f0'
              }}
            >
              <span style={{ fontSize: '14px', fontWeight: 700, color: '#0f172a' }}>
                지출결의서 출력 미리보기
              </span>
              <div className="wb-flex-gap">
                <button
                  type="button"
                  onClick={triggerPrint}
                  className="wb-btn wb-btn-primary"
                >
                  <Printer size={13} />
                  <span>바로 인쇄</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowExpensePreviewModal(false)}
                  className="wb-btn"
                  style={{ padding: '6px' }}
                >
                  <X size={15} />
                </button>
              </div>
            </div>
            <div style={{ padding: '16px', overflow: 'auto', display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {renderExpenseSheet('modal-expense')}
            </div>
          </div>
        </div>
      )}

      {/* 실제 인쇄(@media print)용 단일 출력 루트 (App.jsx 레이아웃 제약을 받지 않도록 body 직속 포털 렌더링) */}
      {typeof document !== 'undefined' &&
        createPortal(
          <div id="wb-print-root">
            {activeTab === 'card' && renderCardSheet('print-card')}
            {activeTab === 'leave' && renderLeaveSheet('print-leave')}
            {activeTab === 'expense' && renderExpenseSheet('print-expense')}
          </div>,
          document.body
        )}
    </div>
  )
}