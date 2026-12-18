import React, { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "../supabaseClient";

const CODE_CATEGORIES = [
  "전체",
  "통신·시스템",
  "작업·데이터",
  "잉크·유압·점도",
  "헤드·센서",
  "소모품·TAG",
];

const SYMPTOM_CATEGORIES = [
  "전체",
  "헤드·분사",
  "출력·신호·전원",
  "인쇄품질",
];

const SYMPTOM_CATEGORY_OPTIONS = SYMPTOM_CATEGORIES.filter((c) => c !== "전체");

const SEVERITY_OPTIONS = [
  { value: "lock", label: "정지·잠금 점검" },
  { value: "warn", label: "헤드·위치·점도 점검" },
  { value: "info", label: "일반 확인" },
];

const PHOTO_BUCKET = "ts-photos";
const PAGE_SIZE = 7;

const PHOTO_STAGE_META = {
  before: {
    label: "조치 전",
    bg: "#fef2f2",
    color: "#b91c1c",
    border: "#fecaca",
  },
  after: {
    label: "조치 후",
    bg: "#ecfdf5",
    color: "#047857",
    border: "#a7f3d0",
  },
};

function getSeverityStyle(severity) {
  if (severity === "lock") {
    return {
      backgroundColor: "#fef2f2",
      color: "#b91c1c",
      border: "1px solid #fecaca",
    };
  }
  if (severity === "warn") {
    return {
      backgroundColor: "#fffbeb",
      color: "#b45309",
      border: "1px solid #fde68a",
    };
  }
  return {
    backgroundColor: "#ecfdf5",
    color: "#047857",
    border: "1px solid #a7f3d0",
  };
}

function getDefaultSeverityLabel(severity, entries = []) {
  const matchedEntry = entries.find(
    (e) => e.entry_type === "symptom" && e.severity === severity && e.severity_label
  );
  if (matchedEntry) return matchedEntry.severity_label;
  return (
    SEVERITY_OPTIONS.find((opt) => opt.value === severity)?.label || "헤드·위치·점도 점검"
  );
}

function normalizePhotoStage(stage) {
  return stage === "after" ? "after" : "before";
}

function buildPageNumbers(currentPage, totalPages) {
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const start = Math.max(1, Math.min(currentPage - 2, totalPages - 4));
  const end = Math.min(totalPages, start + 4);
  return Array.from({ length: end - start + 1 }, (_, i) => start + i);
}

export default function TroubleShooting({ isMobileView = false }) {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [statusMsg, setStatusMsg] = useState("");

  const [isCompact, setIsCompact] = useState(
    isMobileView || (typeof window !== "undefined" && window.innerWidth <= 768)
  );

  // 1. 현상별 점검을 메인으로 설정
  const [mode, setMode] = useState("symptom"); // "symptom" | "code"
  const [category, setCategory] = useState("전체");
  const [onlyNeedsReview, setOnlyNeedsReview] = useState(false);
  const [query, setQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedId, setSelectedId] = useState("");
  const [checkedMap, setCheckedMap] = useState({});
  const [modalPhoto, setModalPhoto] = useState(null);

  // 현상 항목 추가 모달 상태
  const [showAddModal, setShowAddModal] = useState(false);
  const [creatingEntry, setCreatingEntry] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newCategory, setNewCategory] = useState(SYMPTOM_CATEGORY_OPTIONS[0]);
  const [newSeverity, setNewSeverity] = useState("warn");
  const [newSeverityLabel, setNewSeverityLabel] = useState("헤드·위치·점도 점검");
  const [newManualRaw, setNewManualRaw] = useState("");
  const [newFieldNote, setNewFieldNote] = useState("");
  const [newNeedsReview, setNewNeedsReview] = useState(false);
  const [allowDuplicateTitle, setAllowDuplicateTitle] = useState(false);

  // 사진 전/후 필터
  const [photoStageFilter, setPhotoStageFilter] = useState("all"); // "all" | "before" | "after"

  // 편집 모드 상태
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  // 현장 메모 & 보완 여부
  const [fieldNoteDraft, setFieldNoteDraft] = useState("");
  const [needsReviewDraft, setNeedsReviewDraft] = useState(false);

  // 원인 & 조치 초안
  const [causesDraft, setCausesDraft] = useState([]);
  const [actionsDraft, setActionsDraft] = useState([]);
  const [newCauseText, setNewCauseText] = useState("");
  const [newActionText, setNewActionText] = useState("");

  // 사진 추가 폼
  const [photoStage, setPhotoStage] = useState("before"); // "before" | "after"
  const [photoTitle, setPhotoTitle] = useState("");
  const [photoCaption, setPhotoCaption] = useState("");
  const [photoUrlInput, setPhotoUrlInput] = useState("");
  const [photoFile, setPhotoFile] = useState(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  useEffect(() => {
    const updateSize = () => {
      setIsCompact(
        isMobileView || (typeof window !== "undefined" && window.innerWidth <= 768)
      );
    };
    updateSize();
    window.addEventListener("resize", updateSize);
    return () => window.removeEventListener("resize", updateSize);
  }, [isMobileView]);

  const showToast = useCallback((msg) => {
    setStatusMsg(msg);
    setTimeout(() => {
      setStatusMsg((prev) => (prev === msg ? "" : prev));
    }, 3000);
  }, []);

  const fetchAll = useCallback(async (preferredId = "") => {
    setLoading(true);
    setErrorMsg("");

    try {
      const [
        { data: entryRows, error: entryErr },
        { data: causeRows, error: causeErr },
        { data: actionRows, error: actionErr },
        { data: photoRows, error: photoErr },
        { data: relRows, error: relErr },
      ] = await Promise.all([
        supabase
          .from("ts_entries")
          .select("*")
          .eq("is_active", true)
          .order("code_sort_num", { ascending: true, nullsFirst: false })
          .order("created_at", { ascending: true }),
        supabase
          .from("ts_causes")
          .select("*")
          .order("sort_order", { ascending: true })
          .order("created_at", { ascending: true }),
        supabase
          .from("ts_actions")
          .select("*")
          .order("sort_order", { ascending: true })
          .order("created_at", { ascending: true }),
        supabase
          .from("ts_photos")
          .select("*")
          .order("sort_order", { ascending: true })
          .order("created_at", { ascending: true }),
        supabase
          .from("ts_related_codes")
          .select("*")
          .order("id", { ascending: true }),
      ]);

      if (entryErr) throw entryErr;
      if (causeErr) throw causeErr;
      if (actionErr) throw actionErr;
      if (photoErr) throw photoErr;
      if (relErr) throw relErr;

      const causeMap = new Map();
      (causeRows || []).forEach((c) => {
        const list = causeMap.get(c.entry_id) || [];
        list.push(c);
        causeMap.set(c.entry_id, list);
      });

      const actionMap = new Map();
      (actionRows || []).forEach((a) => {
        const list = actionMap.get(a.entry_id) || [];
        list.push(a);
        actionMap.set(a.entry_id, list);
      });

      const photoMap = new Map();
      (photoRows || []).forEach((p) => {
        const list = photoMap.get(p.entry_id) || [];
        list.push({
          ...p,
          photo_stage: normalizePhotoStage(p.photo_stage),
        });
        photoMap.set(p.entry_id, list);
      });

      const relMap = new Map();
      (relRows || []).forEach((r) => {
        const list = relMap.get(r.symptom_entry_id) || [];
        list.push(r);
        relMap.set(r.symptom_entry_id, list);
      });

      const merged = (entryRows || []).map((e) => ({
        ...e,
        causes: causeMap.get(e.id) || [],
        actions: actionMap.get(e.id) || [],
        photos: photoMap.get(e.id) || [],
        relatedCodes: relMap.get(e.id) || [],
      }));

      setEntries(merged);
      setSelectedId((prev) => {
        if (preferredId && merged.some((x) => x.id === preferredId)) {
          return preferredId;
        }
        if (prev && merged.some((x) => x.id === prev)) {
          return prev;
        }
        const firstSymptom = merged.find((x) => x.entry_type === "symptom");
        return firstSymptom?.id || merged[0]?.id || "";
      });
    } catch (err) {
      setErrorMsg(
        err?.message || "DB에서 트러블슈팅 데이터를 불러오지 못했습니다."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setModalPhoto(null);
        setShowAddModal(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const modeEntries = useMemo(() => {
    const targetType = mode === "code" ? "error_code" : "symptom";
    return entries.filter((e) => e.entry_type === targetType);
  }, [entries, mode]);

  const categories = mode === "code" ? CODE_CATEGORIES : SYMPTOM_CATEGORIES;

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();

    return modeEntries.filter((item) => {
      const matchCat = category === "전체" || item.category === category;
      if (!matchCat) return false;
      if (onlyNeedsReview && !item.needs_review) return false;
      if (!q) return true;

      const searchable = [
        item.code_display,
        item.title,
        item.manual_raw,
        item.field_note,
        item.category,
        ...(item.relatedCodes || []).map(
          (r) => `${r.error_code_text} ${r.note || ""}`
        ),
        ...(item.causes || []).map((c) => c.cause_text),
        ...(item.actions || []).map((a) => a.action_text),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return searchable.includes(q);
    });
  }, [modeEntries, category, onlyNeedsReview, query]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);

  useEffect(() => {
    if (currentPage !== safePage) {
      setCurrentPage(safePage);
    }
  }, [currentPage, safePage]);

  const pagedItems = useMemo(() => {
    const startIdx = (safePage - 1) * PAGE_SIZE;
    return filteredItems.slice(startIdx, startIdx + PAGE_SIZE);
  }, [filteredItems, safePage]);

  const pageNumbers = useMemo(
    () => buildPageNumbers(safePage, totalPages),
    [safePage, totalPages]
  );

  const selectedItem = useMemo(() => {
    if (!filteredItems.length) return null;
    return (
      filteredItems.find((x) => x.id === selectedId) ||
      modeEntries.find((x) => x.id === selectedId) ||
      filteredItems[0]
    );
  }, [filteredItems, modeEntries, selectedId]);

  useEffect(() => {
    if (!selectedItem) return;
    setFieldNoteDraft(selectedItem.field_note || "");
    setNeedsReviewDraft(!!selectedItem.needs_review);
    setCausesDraft(
      (selectedItem.causes || []).map((c, idx) => ({
        id: c.id,
        sort_order: c.sort_order ?? idx + 1,
        cause_text: c.cause_text,
        origin: c.origin || "field",
      }))
    );
    setActionsDraft(
      (selectedItem.actions || []).map((a, idx) => ({
        id: a.id,
        sort_order: a.sort_order ?? idx + 1,
        action_text: a.action_text,
        origin: a.origin || "field",
      }))
    );
    setNewCauseText("");
    setNewActionText("");
    setPhotoStageFilter("all");
    setPhotoStage("before");
    setPhotoTitle("");
    setPhotoCaption("");
    setPhotoUrlInput("");
    setPhotoFile(null);
  }, [selectedItem]);

  const duplicateSymptom = useMemo(() => {
    const normalized = newTitle.trim().toLowerCase();
    if (!normalized) return null;
    return (
      entries.find(
        (e) =>
          e.entry_type === "symptom" &&
          String(e.title || "").trim().toLowerCase() === normalized
      ) || null
    );
  }, [entries, newTitle]);

  const openAddSymptomModal = () => {
    const defaultCat =
      category !== "전체" && SYMPTOM_CATEGORY_OPTIONS.includes(category)
        ? category
        : SYMPTOM_CATEGORY_OPTIONS[0];
    setNewTitle("");
    setNewCategory(defaultCat);
    setNewSeverity("warn");
    setNewSeverityLabel(getDefaultSeverityLabel("warn", entries));
    setNewManualRaw("");
    setNewFieldNote("");
    setNewNeedsReview(false);
    setAllowDuplicateTitle(false);
    setErrorMsg("");
    setShowAddModal(true);
  };

  const handleCreateSymptom = async (e) => {
    e.preventDefault();
    const trimmedTitle = newTitle.trim();
    if (!trimmedTitle) {
      setErrorMsg("현상 제목을 입력해 주세요.");
      return;
    }
    if (duplicateSymptom && !allowDuplicateTitle) {
      setErrorMsg(
        `이미 동일한 현상 제목("${duplicateSymptom.title}")이 있습니다. 중복 등록하려면 아래 확인 체크박스를 켜 주세요.`
      );
      return;
    }

    setCreatingEntry(true);
    setErrorMsg("");

    try {
      const cleanCategory = SYMPTOM_CATEGORY_OPTIONS.includes(newCategory)
        ? newCategory
        : SYMPTOM_CATEGORY_OPTIONS[0];
      const cleanSeverity = SEVERITY_OPTIONS.some((o) => o.value === newSeverity)
        ? newSeverity
        : "warn";
      const cleanSeverityLabel =
        newSeverityLabel.trim() || getDefaultSeverityLabel(cleanSeverity, entries);

      const { data: inserted, error: insErr } = await supabase
        .from("ts_entries")
        .insert({
          entry_type: "symptom",
          category: cleanCategory,
          title: trimmedTitle,
          severity: cleanSeverity,
          severity_label: cleanSeverityLabel,
          manual_raw: newManualRaw.trim() || null,
          field_note: newFieldNote.trim() || null,
          needs_review: !!newNeedsReview,
          is_active: true,
          updated_at: new Date().toISOString(),
        })
        .select("*")
        .single();

      if (insErr) throw insErr;

      setShowAddModal(false);
      setMode("symptom");
      setCategory("전체");
      setOnlyNeedsReview(false);
      setQuery("");
      setCurrentPage(1);
      setIsEditing(false);

      await fetchAll(inserted.id);
      setSelectedId(inserted.id);
      showToast(`현상 항목 "${trimmedTitle}"이 등록되었습니다.`);
    } catch (err) {
      setErrorMsg(err?.message || "현상 항목 추가 중 오류가 발생했습니다.");
    } finally {
      setCreatingEntry(false);
    }
  };

  const photoCounts = useMemo(() => {
    const list = selectedItem?.photos || [];
    return {
      total: list.length,
      before: list.filter((p) => normalizePhotoStage(p.photo_stage) === "before").length,
      after: list.filter((p) => normalizePhotoStage(p.photo_stage) === "after").length,
    };
  }, [selectedItem]);

  const visiblePhotos = useMemo(() => {
    const list = selectedItem?.photos || [];
    if (photoStageFilter === "all") return list;
    return list.filter(
      (p) => normalizePhotoStage(p.photo_stage) === photoStageFilter
    );
  }, [selectedItem, photoStageFilter]);

  const handleModeChange = (nextMode) => {
    setMode(nextMode);
    setCategory("전체");
    setCurrentPage(1);
    setIsEditing(false);
    const targetType = nextMode === "code" ? "error_code" : "symptom";
    const firstOfMode = entries.find((e) => e.entry_type === targetType);
    if (firstOfMode) setSelectedId(firstOfMode.id);
  };

  const toggleCheck = (checkKey) => {
    setCheckedMap((prev) => ({
      ...prev,
      [checkKey]: !prev[checkKey],
    }));
  };

  const clearCurrentChecks = () => {
    if (!selectedItem) return;
    const prefix = `${selectedItem.id}:`;
    setCheckedMap((prev) => {
      const next = { ...prev };
      Object.keys(next).forEach((k) => {
        if (k.startsWith(prefix)) delete next[k];
      });
      return next;
    });
  };

  const handleJumpCode = (codeText) => {
    const normalized = String(codeText || "").trim();
    if (!normalized) return;

    const codeEntries = entries.filter((e) => e.entry_type === "error_code");
    const exact = codeEntries.find(
      (e) => String(e.code_display || "").trim() === normalized
    );
    const partial =
      exact ||
      codeEntries.find((e) =>
        String(e.code_display || "").includes(normalized)
      );

    setMode("code");
    setCategory("전체");
    setOnlyNeedsReview(false);
    setQuery("");
    setIsEditing(false);

    if (partial) {
      setSelectedId(partial.id);
      const idx = codeEntries.findIndex((e) => e.id === partial.id);
      setCurrentPage(idx >= 0 ? Math.floor(idx / PAGE_SIZE) + 1 : 1);
    } else {
      setCurrentPage(1);
    }
  };

  const handleAddCauseToDraft = () => {
    const trimmed = newCauseText.trim();
    if (!trimmed) return;
    setCausesDraft((prev) => [
      ...prev,
      {
        id: null,
        sort_order: prev.length + 1,
        cause_text: trimmed,
        origin: "field",
      },
    ]);
    setNewCauseText("");
  };

  const handleUpdateCauseDraft = (index, text) => {
    setCausesDraft((prev) =>
      prev.map((item, idx) =>
        idx === index ? { ...item, cause_text: text } : item
      )
    );
  };

  const handleRemoveCauseDraft = (index) => {
    setCausesDraft((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleAddActionToDraft = () => {
    const trimmed = newActionText.trim();
    if (!trimmed) return;
    setActionsDraft((prev) => [
      ...prev,
      {
        id: null,
        sort_order: prev.length + 1,
        action_text: trimmed,
        origin: "field",
      },
    ]);
    setNewActionText("");
  };

  const handleUpdateActionDraft = (index, text) => {
    setActionsDraft((prev) =>
      prev.map((item, idx) =>
        idx === index ? { ...item, action_text: text } : item
      )
    );
  };

  const handleRemoveActionDraft = (index) => {
    setActionsDraft((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSaveDetails = async () => {
    if (!selectedItem) return;
    setSaving(true);
    setErrorMsg("");

    try {
      const { error: entryUpdateErr } = await supabase
        .from("ts_entries")
        .update({
          field_note: fieldNoteDraft.trim() || null,
          needs_review: !!needsReviewDraft,
          updated_at: new Date().toISOString(),
        })
        .eq("id", selectedItem.id);
      if (entryUpdateErr) throw entryUpdateErr;

      const cleanCauses = causesDraft
        .map((c, idx) => ({
          entry_id: selectedItem.id,
          sort_order: idx + 1,
          cause_text: String(c.cause_text || "").trim(),
          origin: c.origin || "field",
        }))
        .filter((c) => c.cause_text.length > 0);

      const { error: delCauseErr } = await supabase
        .from("ts_causes")
        .delete()
        .eq("entry_id", selectedItem.id);
      if (delCauseErr) throw delCauseErr;

      if (cleanCauses.length > 0) {
        const { error: insCauseErr } = await supabase
          .from("ts_causes")
          .insert(cleanCauses);
        if (insCauseErr) throw insCauseErr;
      }

      const cleanActions = actionsDraft
        .map((a, idx) => ({
          entry_id: selectedItem.id,
          sort_order: idx + 1,
          action_text: String(a.action_text || "").trim(),
          origin: a.origin || "field",
        }))
        .filter((a) => a.action_text.length > 0);

      const { error: delActionErr } = await supabase
        .from("ts_actions")
        .delete()
        .eq("entry_id", selectedItem.id);
      if (delActionErr) throw delActionErr;

      if (cleanActions.length > 0) {
        const { error: insActionErr } = await supabase
          .from("ts_actions")
          .insert(cleanActions);
        if (insActionErr) throw insActionErr;
      }

      await fetchAll(selectedItem.id);
      setIsEditing(false);
      showToast("현장 메모·원인·해결방안이 DB에 저장되었습니다.");
    } catch (err) {
      setErrorMsg(err?.message || "저장 중 오류가 발생했습니다.");
    } finally {
      setSaving(false);
    }
  };

  const handleAddPhoto = async (e) => {
    e.preventDefault();
    if (!selectedItem) return;

    const title = photoTitle.trim();
    if (!title) {
      setErrorMsg("사진 제목을 입력해 주세요.");
      return;
    }

    const stage = normalizePhotoStage(photoStage);
    setUploadingPhoto(true);
    setErrorMsg("");

    try {
      let finalUrl = photoUrlInput.trim();
      let storagePath = null;

      if (photoFile) {
        const ext = photoFile.name.split(".").pop() || "jpg";
        const fileName = `${selectedItem.id}/${stage}-${Date.now()}-${Math.random()
          .toString(36)
          .slice(2, 8)}.${ext}`;

        const { error: uploadErr } = await supabase.storage
          .from(PHOTO_BUCKET)
          .upload(fileName, photoFile, { upsert: false });

        if (uploadErr) {
          throw new Error(
            `스토리지 업로드 실패(${PHOTO_BUCKET}): ${uploadErr.message}. URL 직접 입력을 이용하거나 버킷을 확인해 주세요.`
          );
        }

        storagePath = fileName;
        const { data: pubData } = supabase.storage
          .from(PHOTO_BUCKET)
          .getPublicUrl(fileName);
        finalUrl = pubData?.publicUrl || "";
      }

      if (!finalUrl) {
        throw new Error("사진 파일을 선택하거나 이미지 URL을 입력해 주세요.");
      }

      const nextOrder = (selectedItem.photos?.length || 0) + 1;
      const { error: insertPhotoErr } = await supabase.from("ts_photos").insert({
        entry_id: selectedItem.id,
        sort_order: nextOrder,
        photo_stage: stage,
        title,
        caption: photoCaption.trim() || null,
        image_url: finalUrl,
        storage_path: storagePath,
      });

      if (insertPhotoErr) {
        if (storagePath) {
          await supabase.storage.from(PHOTO_BUCKET).remove([storagePath]);
        }
        throw insertPhotoErr;
      }

      setPhotoStage("before");
      setPhotoTitle("");
      setPhotoCaption("");
      setPhotoUrlInput("");
      setPhotoFile(null);

      await fetchAll(selectedItem.id);
      showToast(
        `현장 참고 사진(${PHOTO_STAGE_META[stage].label})이 등록되었습니다.`
      );
    } catch (err) {
      setErrorMsg(err?.message || "사진 추가 중 오류가 발생했습니다.");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleDeletePhoto = async (photo) => {
    if (!selectedItem || !photo?.id) return;
    setErrorMsg("");

    try {
      if (photo.storage_path) {
        const { error: rmErr } = await supabase.storage
          .from(PHOTO_BUCKET)
          .remove([photo.storage_path]);
        if (rmErr) throw rmErr;
      }

      const { error: delErr } = await supabase
        .from("ts_photos")
        .delete()
        .eq("id", photo.id);
      if (delErr) throw delErr;

      if (modalPhoto?.id === photo.id) setModalPhoto(null);

      await fetchAll(selectedItem.id);
      showToast("현장 참고 사진이 삭제되었습니다.");
    } catch (err) {
      setErrorMsg(err?.message || "사진 삭제 중 오류가 발생했습니다.");
    }
  };

  const styles = {
    page: {
      minHeight: "100%",
      width: "100%",
      maxWidth: "100%",
      backgroundColor: "#f3f6fa",
      color: "#182230",
      borderRadius: isCompact ? "10px" : "14px",
      border: "1px solid #d6dfe9",
      overflowX: "hidden",
      display: "flex",
      flexDirection: "column",
      boxSizing: "border-box",
    },
    header: {
      backgroundColor: "#ffffff",
      borderBottom: "1px solid #d6dfe9",
      padding: isCompact ? "12px" : "14px 20px",
      display: "flex",
      flexDirection: isCompact ? "column" : "row",
      flexWrap: "wrap",
      alignItems: isCompact ? "stretch" : "center",
      justifyContent: "space-between",
      gap: "10px",
      boxSizing: "border-box",
    },
    brandBadge: {
      backgroundColor: "#1d5fa7",
      color: "#ffffff",
      fontWeight: 800,
      fontSize: "12px",
      padding: "5px 10px",
      borderRadius: "8px",
      letterSpacing: "0.03em",
      flexShrink: 0,
    },
    modeBox: {
      display: "flex",
      gap: "4px",
      backgroundColor: "#eef2f7",
      padding: "4px",
      borderRadius: "10px",
      border: "1px solid #d6dfe9",
      width: isCompact ? "100%" : "auto",
      boxSizing: "border-box",
    },
    modeBtn: (active) => ({
      flex: isCompact ? 1 : "unset",
      padding: isCompact ? "8px 10px" : "8px 18px",
      borderRadius: "8px",
      border: "none",
      fontSize: isCompact ? "13px" : "14px",
      fontWeight: 700,
      cursor: "pointer",
      backgroundColor: active ? "#ffffff" : "transparent",
      color: active ? "#1d5fa7" : "#55657a",
      boxShadow: active ? "0 1px 3px rgba(15, 23, 42, 0.08)" : "none",
    }),
    pill: {
      backgroundColor: "#eef2f7",
      border: "1px solid #d6dfe9",
      padding: "5px 10px",
      borderRadius: "999px",
      fontSize: "12px",
      fontWeight: 600,
      color: "#182230",
    },
    outlineBtn: {
      backgroundColor: "#ffffff",
      border: "1px solid #b6c4d4",
      padding: "6px 10px",
      borderRadius: "8px",
      fontSize: "12px",
      fontWeight: 600,
      color: "#182230",
      cursor: "pointer",
    },
    primaryBtn: {
      backgroundColor: "#1d5fa7",
      border: "none",
      padding: "7px 12px",
      borderRadius: "8px",
      fontSize: "12px",
      fontWeight: 700,
      color: "#ffffff",
      cursor: "pointer",
    },
    mainGrid: {
      display: "grid",
      gridTemplateColumns: isCompact
        ? "minmax(0, 1fr)"
        : "minmax(340px, 430px) minmax(0, 1fr)",
      gap: isCompact ? "12px" : "16px",
      padding: isCompact ? "10px" : "16px",
      flex: 1,
      alignItems: "start",
      boxSizing: "border-box",
      width: "100%",
    },
    panel: {
      backgroundColor: "#ffffff",
      border: "1px solid #d6dfe9",
      borderRadius: isCompact ? "10px" : "14px",
      boxShadow: "0 1px 4px rgba(15, 23, 42, 0.04)",
      display: "flex",
      flexDirection: "column",
      overflow: "hidden",
      minWidth: 0,
      maxWidth: "100%",
    },
    searchInput: {
      width: "100%",
      height: "42px",
      padding: "0 36px 0 12px",
      borderRadius: "10px",
      backgroundColor: "#eef2f7",
      border: "1.5px solid #d6dfe9",
      fontSize: "13px",
      fontWeight: 500,
      color: "#182230",
      boxSizing: "border-box",
      outline: "none",
    },
    catChip: (active) => ({
      padding: "5px 10px",
      borderRadius: "999px",
      fontSize: "11px",
      fontWeight: 600,
      cursor: "pointer",
      border: active ? "1px solid #1d5fa7" : "1px solid #d6dfe9",
      backgroundColor: active ? "#1d5fa7" : "#eef2f7",
      color: active ? "#ffffff" : "#182230",
    }),
    listItem: (selected) => ({
      width: "100%",
      textAlign: "left",
      padding: "10px 12px",
      borderRadius: "10px",
      border: selected ? "1.5px solid #1d5fa7" : "1px solid #d6dfe9",
      backgroundColor: selected ? "#e8f1fb" : "#ffffff",
      cursor: "pointer",
      display: "flex",
      flexDirection: "column",
      gap: "4px",
      boxSizing: "border-box",
    }),
    subCard: {
      backgroundColor: "#fbfcfe",
      border: "1px solid #d6dfe9",
      borderRadius: "10px",
      padding: isCompact ? "12px" : "16px",
      minWidth: 0,
      boxSizing: "border-box",
    },
  };

  return (
    <div style={styles.page}>
      {/* 상단 바 */}
      <header style={styles.header}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0 }}>
          <span style={styles.brandBadge}>MACE · DB</span>
          <div style={{ minWidth: 0 }}>
            <h1
              style={{
                margin: 0,
                fontSize: isCompact ? "16px" : "19px",
                fontWeight: 800,
              }}
            >
              트러블슈팅 참조 단말기
            </h1>
            <p style={{ margin: 0, fontSize: "11px", color: "#55657a" }}>
              현상별 점검 · 에러 코드 DB 연동
            </p>
          </div>
        </div>

        <div style={styles.modeBox} role="tablist" aria-label="조회 모드">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "symptom"}
            onClick={() => handleModeChange("symptom")}
            style={styles.modeBtn(mode === "symptom")}
          >
            현상별 점검
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "code"}
            onClick={() => handleModeChange("code")}
            style={styles.modeBtn(mode === "code")}
          >
            에러 코드 조회
          </button>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: isCompact ? "space-between" : "flex-end",
            gap: "6px",
            flexWrap: "wrap",
          }}
        >
          <span style={styles.pill}>
            {mode === "symptom"
              ? `현상별 ${modeEntries.length}건`
              : `에러 코드 ${modeEntries.length}건`}
          </span>
          <div style={{ display: "flex", gap: "6px" }}>
            {mode === "symptom" && (
              <button
                type="button"
                onClick={openAddSymptomModal}
                style={styles.primaryBtn}
              >
                + 현상 추가
              </button>
            )}
            <button
              type="button"
              onClick={() => fetchAll(selectedItem?.id || "")}
              style={styles.outlineBtn}
            >
              새로고침
            </button>
            <button
              type="button"
              onClick={clearCurrentChecks}
              style={styles.outlineBtn}
            >
              체크 초기화
            </button>
          </div>
        </div>
      </header>

      {/* 알림 메시지 */}
      {(statusMsg || errorMsg) && (
        <div style={{ padding: isCompact ? "8px 10px 0 10px" : "10px 16px 0 16px" }}>
          {errorMsg && (
            <div
              style={{
                backgroundColor: "#fef2f2",
                border: "1px solid #fecaca",
                color: "#991b1b",
                padding: "9px 12px",
                borderRadius: "10px",
                fontSize: "12px",
                fontWeight: 600,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "8px",
              }}
            >
              <span style={{ wordBreak: "break-word" }}>{errorMsg}</span>
              <button
                type="button"
                onClick={() => setErrorMsg("")}
                style={{
                  background: "none",
                  border: "none",
                  color: "#991b1b",
                  fontWeight: 700,
                  cursor: "pointer",
                  fontSize: "15px",
                  flexShrink: 0,
                }}
              >
                ×
              </button>
            </div>
          )}
          {statusMsg && !errorMsg && (
            <div
              style={{
                backgroundColor: "#ecfdf5",
                border: "1px solid #a7f3d0",
                color: "#065f46",
                padding: "9px 12px",
                borderRadius: "10px",
                fontSize: "12px",
                fontWeight: 600,
              }}
            >
              {statusMsg}
            </div>
          )}
        </div>
      )}

      {/* 메인 영역 */}
      <div style={styles.mainGrid}>
        {/* 좌측: 검색 + 계통 필터 + 7건 페이지네이션 목록 */}
        <section style={styles.panel}>
          <div style={{ padding: isCompact ? "10px" : "14px", borderBottom: "1px solid #d6dfe9" }}>
            <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
              <input
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="현상·코드(1307, 5000)·키워드(노즐, 점도) 검색"
                style={styles.searchInput}
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setCurrentPage(1);
                  }}
                  aria-label="검색어 지우기"
                  style={{
                    position: "absolute",
                    right: "8px",
                    width: "26px",
                    height: "26px",
                    borderRadius: "999px",
                    border: "none",
                    backgroundColor: "#dce4ee",
                    color: "#182230",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  ×
                </button>
              )}
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", gap: "5px", marginTop: "8px" }}>
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setCategory(cat);
                    setCurrentPage(1);
                  }}
                  style={styles.catChip(category === cat)}
                >
                  {cat}
                </button>
              ))}

              <button
                type="button"
                onClick={() => {
                  setOnlyNeedsReview((v) => !v);
                  setCurrentPage(1);
                }}
                style={{
                  padding: "5px 10px",
                  borderRadius: "999px",
                  fontSize: "11px",
                  fontWeight: 700,
                  cursor: "pointer",
                  border: onlyNeedsReview
                    ? "1px solid #d97706"
                    : "1px solid #fde68a",
                  backgroundColor: onlyNeedsReview ? "#d97706" : "#fffbeb",
                  color: onlyNeedsReview ? "#ffffff" : "#b45309",
                }}
              >
                보완 필요만
              </button>
            </div>
          </div>

          <div
            style={{
              padding: "7px 12px",
              backgroundColor: "#f8fafc",
              borderBottom: "1px solid #d6dfe9",
              display: "flex",
              justifyContent: "space-between",
              fontSize: "11px",
              color: "#55657a",
            }}
          >
            <span>
              표시 {filteredItems.length}건 ({safePage}/{totalPages}p · {PAGE_SIZE}건씩)
            </span>
            <span>항목 선택 시 상세 표시</span>
          </div>

          <div
            style={{
              padding: "8px",
              display: "flex",
              flexDirection: "column",
              gap: "7px",
            }}
          >
            {loading ? (
              <div style={{ textAlign: "center", padding: "32px 12px", color: "#55657a", fontSize: "13px" }}>
                DB에서 데이터를 불러오는 중입니다...
              </div>
            ) : pagedItems.length === 0 ? (
              <div style={{ textAlign: "center", padding: "32px 12px", color: "#55657a", fontSize: "12px" }}>
                검색 조건에 맞는 항목이 없습니다.
                <br />
                검색어나 필터를 초기화해 보세요.
              </div>
            ) : (
              pagedItems.map((item) => {
                const isSelected = selectedItem?.id === item.id;
                const badgeText =
                  mode === "code" ? `CODE ${item.code_display}` : item.category;
                const previewLine =
                  item.actions?.[0]?.action_text ||
                  item.causes?.[0]?.cause_text ||
                  "";

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(item.id);
                      setIsEditing(false);
                    }}
                    style={styles.listItem(isSelected)}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "6px",
                        flexWrap: "wrap",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: "5px", flexWrap: "wrap" }}>
                        <span
                          style={{
                            fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                            fontSize: "12px",
                            fontWeight: 700,
                            color: "#1d5fa7",
                            backgroundColor: "#e6f0fa",
                            padding: "2px 7px",
                            borderRadius: "6px",
                          }}
                        >
                          {badgeText}
                        </span>
                        {item.needs_review && (
                          <span
                            style={{
                              fontSize: "10px",
                              fontWeight: 700,
                              backgroundColor: "#fef3c7",
                              color: "#92400e",
                              padding: "2px 6px",
                              borderRadius: "999px",
                            }}
                          >
                            보완필요
                          </span>
                        )}
                      </div>

                      <span
                        style={{
                          ...getSeverityStyle(item.severity),
                          fontSize: "10px",
                          fontWeight: 700,
                          padding: "2px 7px",
                          borderRadius: "999px",
                        }}
                      >
                        {item.severity_label}
                      </span>
                    </div>

                    <div style={{ fontSize: "14px", fontWeight: 700, color: "#182230", wordBreak: "break-word" }}>
                      {item.title}
                    </div>

                    {previewLine && (
                      <div
                        style={{
                          fontSize: "12px",
                          color: "#55657a",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {previewLine}
                      </div>
                    )}
                  </button>
                );
              })
            )}
          </div>

          {/* 페이지네이션 컨트롤 */}
          {!loading && filteredItems.length > 0 && (
            <div
              style={{
                padding: "10px 12px",
                borderTop: "1px solid #d6dfe9",
                backgroundColor: "#f8fafc",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "6px",
                flexWrap: "wrap",
              }}
            >
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                style={{
                  ...styles.outlineBtn,
                  opacity: safePage <= 1 ? 0.45 : 1,
                  cursor: safePage <= 1 ? "not-allowed" : "pointer",
                }}
              >
                이전
              </button>

              <div style={{ display: "flex", alignItems: "center", gap: "4px", flexWrap: "wrap" }}>
                {pageNumbers.map((num) => {
                  const active = num === safePage;
                  return (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setCurrentPage(num)}
                      style={{
                        minWidth: "30px",
                        height: "30px",
                        padding: "0 7px",
                        borderRadius: "7px",
                        fontSize: "12px",
                        fontWeight: 700,
                        cursor: "pointer",
                        border: active ? "1px solid #1d5fa7" : "1px solid #cbd5e1",
                        backgroundColor: active ? "#1d5fa7" : "#ffffff",
                        color: active ? "#ffffff" : "#182230",
                      }}
                    >
                      {num}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                style={{
                  ...styles.outlineBtn,
                  opacity: safePage >= totalPages ? 0.45 : 1,
                  cursor: safePage >= totalPages ? "not-allowed" : "pointer",
                }}
              >
                다음
              </button>
            </div>
          )}
        </section>

        {/* 우측: 상세 조치 체크리스트 + 편집 폼 + 현장 참고 사진 */}
        <section
          style={{
            ...styles.panel,
            padding: isCompact ? "12px" : "20px",
          }}
        >
          {loading ? (
            <div style={{ textAlign: "center", padding: "48px 12px", color: "#55657a", fontSize: "13px" }}>
              상세 정보를 불러오는 중입니다...
            </div>
          ) : !selectedItem ? (
            <div style={{ textAlign: "center", padding: "48px 12px", color: "#55657a", fontSize: "13px" }}>
              표시할 항목이 없습니다. DB 데이터나 필터를 확인해 주세요.
            </div>
          ) : (
            <div style={{ minWidth: 0 }}>
              {/* 상세 헤더 */}
              <div
                style={{
                  paddingBottom: "14px",
                  borderBottom: "1px solid #d6dfe9",
                  display: "flex",
                  flexDirection: isCompact ? "column" : "row",
                  flexWrap: "wrap",
                  justifyContent: "space-between",
                  alignItems: isCompact ? "stretch" : "flex-start",
                  gap: "10px",
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px", marginBottom: "8px" }}>
                    <span
                      style={{
                        fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                        fontSize: "13px",
                        fontWeight: 800,
                        backgroundColor: "#1d5fa7",
                        color: "#ffffff",
                        padding: "4px 10px",
                        borderRadius: "8px",
                      }}
                    >
                      {mode === "code"
                        ? `CODE ${selectedItem.code_display}`
                        : selectedItem.category}
                    </span>
                    <span
                      style={{
                        ...getSeverityStyle(selectedItem.severity),
                        fontSize: "11px",
                        fontWeight: 700,
                        padding: "3px 9px",
                        borderRadius: "999px",
                      }}
                    >
                      {selectedItem.severity_label}
                    </span>
                    <span style={{ fontSize: "12px", color: "#55657a", fontWeight: 600 }}>
                      {selectedItem.category}
                    </span>
                  </div>

                  <h2
                    style={{
                      margin: 0,
                      fontSize: isCompact ? "18px" : "22px",
                      fontWeight: 800,
                      color: "#182230",
                      wordBreak: "break-word",
                    }}
                  >
                    {selectedItem.title}
                  </h2>

                  {selectedItem.manual_raw && (
                    <div
                      style={{
                        marginTop: "8px",
                        display: "block",
                        fontSize: "12px",
                        color: "#55657a",
                        backgroundColor: "#eef2f7",
                        padding: "6px 10px",
                        borderRadius: "8px",
                        wordBreak: "break-word",
                      }}
                    >
                      {selectedItem.manual_raw}
                    </div>
                  )}
                </div>

                <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                  {!isEditing ? (
                    <button
                      type="button"
                      onClick={() => setIsEditing(true)}
                      style={{ ...styles.primaryBtn, width: isCompact ? "100%" : "auto" }}
                    >
                      원인·조치·메모 수정
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={handleSaveDetails}
                        disabled={saving}
                        style={{
                          ...styles.primaryBtn,
                          flex: isCompact ? 1 : "unset",
                          backgroundColor: "#059669",
                          opacity: saving ? 0.65 : 1,
                        }}
                      >
                        {saving ? "저장 중..." : "DB 저장"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsEditing(false);
                          setFieldNoteDraft(selectedItem.field_note || "");
                          setNeedsReviewDraft(!!selectedItem.needs_review);
                          setCausesDraft(
                            (selectedItem.causes || []).map((c, idx) => ({
                              id: c.id,
                              sort_order: c.sort_order ?? idx + 1,
                              cause_text: c.cause_text,
                              origin: c.origin || "field",
                            }))
                          );
                          setActionsDraft(
                            (selectedItem.actions || []).map((a, idx) => ({
                              id: a.id,
                              sort_order: a.sort_order ?? idx + 1,
                              action_text: a.action_text,
                              origin: a.origin || "field",
                            }))
                          );
                        }}
                        disabled={saving}
                        style={{ ...styles.outlineBtn, flex: isCompact ? 1 : "unset" }}
                      >
                        취소
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* 상세 콘텐츠 영역 */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: isCompact
                    ? "minmax(0, 1fr)"
                    : "repeat(auto-fit, minmax(320px, 1fr))",
                  gap: isCompact ? "12px" : "18px",
                  marginTop: "14px",
                  alignItems: "start",
                }}
              >
                <div style={{ display: "flex", flexDirection: "column", gap: "12px", minWidth: 0 }}>
                  {/* 가능한 원인 */}
                  <div style={styles.subCard}>
                    <h3 style={{ margin: "0 0 8px 0", fontSize: "14px", fontWeight: 700 }}>
                      가능한 원인
                    </h3>

                    {!isEditing ? (
                      (selectedItem.causes || []).length === 0 ? (
                        <p style={{ margin: 0, fontSize: "13px", color: "#55657a" }}>
                          등록된 원인이 없습니다. 수정 버튼을 눌러 추가해 주세요.
                        </p>
                      ) : (
                        <ul
                          style={{
                            margin: 0,
                            paddingLeft: "18px",
                            display: "flex",
                            flexDirection: "column",
                            gap: "6px",
                            fontSize: "13px",
                          }}
                        >
                          {selectedItem.causes.map((c) => (
                            <li key={c.id} style={{ wordBreak: "break-word" }}>
                              <span>{c.cause_text}</span>
                              {c.origin === "field" && (
                                <span
                                  style={{
                                    marginLeft: "6px",
                                    fontSize: "10px",
                                    fontWeight: 700,
                                    color: "#1d5fa7",
                                    backgroundColor: "#e6f0fa",
                                    padding: "1px 6px",
                                    borderRadius: "999px",
                                  }}
                                >
                                  현장
                                </span>
                              )}
                            </li>
                          ))}
                        </ul>
                      )
                    ) : (
                      <div style={{ display: "flex", flexDirection: "column", gap: "7px" }}>
                        {causesDraft.map((c, idx) => (
                          <div key={idx} style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                            <span style={{ fontSize: "12px", fontWeight: 700, color: "#55657a", width: "16px", flexShrink: 0 }}>
                              {idx + 1}.
                            </span>
                            <input
                              type="text"
                              value={c.cause_text}
                              onChange={(e) => handleUpdateCauseDraft(idx, e.target.value)}
                              style={{
                                flex: 1,
                                minWidth: 0,
                                height: "36px",
                                padding: "0 8px",
                                borderRadius: "8px",
                                border: "1px solid #b6c4d4",
                                fontSize: "13px",
                                boxSizing: "border-box",
                              }}
                            />
                            <button
                              type="button"
                              onClick={() => handleRemoveCauseDraft(idx)}
                              style={{
                                height: "36px",
                                padding: "0 8px",
                                borderRadius: "8px",
                                border: "1px solid #fecaca",
                                backgroundColor: "#fef2f2",
                                color: "#b91c1c",
                                fontSize: "11px",
                                fontWeight: 700,
                                cursor: "pointer",
                                flexShrink: 0,
                              }}
                            >
                              삭제
                            </button>
                          </div>
                        ))}
                        <div style={{ display: "flex", gap: "6px", marginTop: "2px" }}>
                          <input
                            type="text"
                            value={newCauseText}
                            onChange={(e) => setNewCauseText(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                handleAddCauseToDraft();
                              }
                            }}
                            placeholder="새 원인 입력..."
                            style={{
                              flex: 1,
                              minWidth: 0,
                              height: "36px",
                              padding: "0 8px",
                              borderRadius: "8px",
                              border: "1px solid #d6dfe9",
                              fontSize: "13px",
                              boxSizing: "border-box",
                            }}
                          />
                          <button
                            type="button"
                            onClick={handleAddCauseToDraft}
                            style={{ ...styles.primaryBtn, flexShrink: 0 }}
                          >
                            + 추가
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* 해결방안 체크리스트 / 수정 */}
                  <div style={styles.subCard}>
                    <h3 style={{ margin: "0 0 8px 0", fontSize: "14px", fontWeight: 700 }}>
                      해결방안 · 현장 조치 체크리스트
                    </h3>

                    {!isEditing ? (
                      (selectedItem.actions || []).length === 0 ? (
                        <p style={{ margin: 0, fontSize: "13px", color: "#55657a" }}>
                          등록된 해결방안이 없습니다. 수정 버튼을 눌러 현장 조치를 입력해 주세요.
                        </p>
                      ) : (
                        <div style={{ display: "flex", flexDirection: "column", gap: "7px" }}>
                          {selectedItem.actions.map((a, idx) => {
                            const checkKey = `${selectedItem.id}:${a.id || idx}`;
                            const checked = !!checkedMap[checkKey];
                            return (
                              <label
                                key={checkKey}
                                style={{
                                  display: "flex",
                                  alignItems: "flex-start",
                                  gap: "8px",
                                  padding: "9px 10px",
                                  borderRadius: "9px",
                                  border: checked
                                    ? "1.5px solid #a7f3d0"
                                    : "1.5px solid #d6dfe9",
                                  backgroundColor: checked ? "#ecfdf5" : "#ffffff",
                                  cursor: "pointer",
                                }}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleCheck(checkKey)}
                                  style={{ width: "17px", height: "17px", marginTop: "2px", cursor: "pointer", flexShrink: 0 }}
                                />
                                <span
                                  style={{
                                    flex: 1,
                                    minWidth: 0,
                                    fontSize: "13px",
                                    fontWeight: 500,
                                    textDecoration: checked ? "line-through" : "none",
                                    color: checked ? "#065f46" : "#182230",
                                    wordBreak: "break-word",
                                  }}
                                >
                                  {a.action_text}
                                </span>
                                {a.origin === "field" && (
                                  <span
                                    style={{
                                      fontSize: "10px",
                                      fontWeight: 700,
                                      color: "#1d5fa7",
                                      backgroundColor: "#e6f0fa",
                                      padding: "2px 6px",
                                      borderRadius: "999px",
                                      flexShrink: 0,
                                    }}
                                  >
                                    현장
                                  </span>
                                )}
                              </label>
                            );
                          })}
                        </div>
                      )
                    ) : (
                      <div style={{ display: "flex", flexDirection: "column", gap: "7px" }}>
                        {actionsDraft.map((a, idx) => (
                          <div key={idx} style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                            <span style={{ fontSize: "12px", fontWeight: 700, color: "#55657a", width: "16px", flexShrink: 0 }}>
                              {idx + 1}.
                            </span>
                            <input
                              type="text"
                              value={a.action_text}
                              onChange={(e) => handleUpdateActionDraft(idx, e.target.value)}
                              style={{
                                flex: 1,
                                minWidth: 0,
                                height: "36px",
                                padding: "0 8px",
                                borderRadius: "8px",
                                border: "1px solid #b6c4d4",
                                fontSize: "13px",
                                boxSizing: "border-box",
                              }}
                            />
                            <button
                              type="button"
                              onClick={() => handleRemoveActionDraft(idx)}
                              style={{
                                height: "36px",
                                padding: "0 8px",
                                borderRadius: "8px",
                                border: "1px solid #fecaca",
                                backgroundColor: "#fef2f2",
                                color: "#b91c1c",
                                fontSize: "11px",
                                fontWeight: 700,
                                cursor: "pointer",
                                flexShrink: 0,
                              }}
                            >
                              삭제
                            </button>
                          </div>
                        ))}
                        <div style={{ display: "flex", gap: "6px", marginTop: "2px" }}>
                          <input
                            type="text"
                            value={newActionText}
                            onChange={(e) => setNewActionText(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                handleAddActionToDraft();
                              }
                            }}
                            placeholder="새 해결방안 / 조치 입력..."
                            style={{
                              flex: 1,
                              minWidth: 0,
                              height: "36px",
                              padding: "0 8px",
                              borderRadius: "8px",
                              border: "1px solid #d6dfe9",
                              fontSize: "13px",
                              boxSizing: "border-box",
                            }}
                          />
                          <button
                            type="button"
                            onClick={handleAddActionToDraft}
                            style={{ ...styles.primaryBtn, flexShrink: 0 }}
                          >
                            + 추가
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* 현장 메모 & 보완 필요 여부 */}
                  <div style={styles.subCard}>
                    <h3 style={{ margin: "0 0 8px 0", fontSize: "14px", fontWeight: 700 }}>
                      현장 메모 · 주의사항
                    </h3>

                    {!isEditing ? (
                      selectedItem.field_note ? (
                        <div
                          style={{
                            padding: "10px 12px",
                            borderRadius: "8px",
                            backgroundColor: "#fffbeb",
                            border: "1px solid #fde68a",
                            color: "#78350f",
                            fontSize: "13px",
                            fontWeight: 600,
                            whiteSpace: "pre-line",
                            wordBreak: "break-word",
                          }}
                        >
                          {selectedItem.field_note}
                        </div>
                      ) : (
                        <p style={{ margin: 0, fontSize: "13px", color: "#55657a" }}>
                          등록된 현장 메모가 없습니다.
                        </p>
                      )
                    ) : (
                      <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                        <textarea
                          rows={3}
                          value={fieldNoteDraft}
                          onChange={(e) => setFieldNoteDraft(e.target.value)}
                          placeholder="현장 점검 팁, 주의사항, 보완 메모를 입력하세요..."
                          style={{
                            width: "100%",
                            padding: "9px",
                            borderRadius: "8px",
                            border: "1px solid #b6c4d4",
                            fontSize: "13px",
                            boxSizing: "border-box",
                          }}
                        />
                        <label
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "7px",
                            fontSize: "12px",
                            fontWeight: 600,
                            cursor: "pointer",
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={needsReviewDraft}
                            onChange={(e) => setNeedsReviewDraft(e.target.checked)}
                          />
                          조치 누락 / 보완 필요 항목으로 표시
                        </label>
                      </div>
                    )}
                  </div>

                  {/* 현상 ↔ 연관 에러 코드 */}
                  {Array.isArray(selectedItem.relatedCodes) &&
                    selectedItem.relatedCodes.length > 0 && (
                      <div style={styles.subCard}>
                        <h3 style={{ margin: "0 0 8px 0", fontSize: "14px", fontWeight: 700 }}>
                          연관 에러 코드 바로 이동
                        </h3>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                          {selectedItem.relatedCodes.map((rc) => (
                            <button
                              key={rc.id}
                              type="button"
                              onClick={() => handleJumpCode(rc.error_code_text)}
                              style={{
                                padding: "5px 10px",
                                borderRadius: "999px",
                                fontSize: "11px",
                                fontWeight: 700,
                                backgroundColor: "#e6f0fa",
                                color: "#1d5fa7",
                                border: "1px solid #1d5fa7",
                                cursor: "pointer",
                              }}
                            >
                              CODE {rc.error_code_text}
                              {rc.note ? ` · ${rc.note}` : ""}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                </div>

                {/* 현장 참고 사진 + 전/후 필터 + 추가/삭제 */}
                <div
                  style={{
                    ...styles.subCard,
                    display: "flex",
                    flexDirection: "column",
                    gap: "12px",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                    <h3 style={{ margin: 0, fontSize: "14px", fontWeight: 700 }}>
                      현장 참고 사진 ({photoCounts.total}장)
                    </h3>
                    <span style={{ fontSize: "11px", color: "#55657a" }}>터치 시 확대</span>
                  </div>

                  {/* 조치 전 / 후 필터 탭 */}
                  <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                    {[
                      { key: "all", label: `전체 ${photoCounts.total}` },
                      { key: "before", label: `조치 전 ${photoCounts.before}` },
                      { key: "after", label: `조치 후 ${photoCounts.after}` },
                    ].map((tab) => {
                      const active = photoStageFilter === tab.key;
                      return (
                        <button
                          key={tab.key}
                          type="button"
                          onClick={() => setPhotoStageFilter(tab.key)}
                          style={{
                            padding: "4px 10px",
                            borderRadius: "999px",
                            fontSize: "11px",
                            fontWeight: 700,
                            cursor: "pointer",
                            border: active ? "1px solid #1d5fa7" : "1px solid #d6dfe9",
                            backgroundColor: active ? "#1d5fa7" : "#ffffff",
                            color: active ? "#ffffff" : "#55657a",
                          }}
                        >
                          {tab.label}
                        </button>
                      );
                    })}
                  </div>

                  {visiblePhotos.length === 0 ? (
                    <div
                      style={{
                        backgroundColor: "#ffffff",
                        border: "1px dashed #c5d2e0",
                        borderRadius: "10px",
                        padding: "20px 10px",
                        textAlign: "center",
                        fontSize: "12px",
                        color: "#55657a",
                      }}
                    >
                      {photoStageFilter === "all"
                        ? "등록된 현장 참고 사진이 없습니다."
                        : `${PHOTO_STAGE_META[photoStageFilter].label} 사진이 없습니다.`}
                    </div>
                  ) : (
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: isCompact
                          ? "minmax(0, 1fr)"
                          : "repeat(auto-fill, minmax(170px, 1fr))",
                        gap: "10px",
                      }}
                    >
                      {visiblePhotos.map((photo) => {
                        const stage = normalizePhotoStage(photo.photo_stage);
                        const stageMeta = PHOTO_STAGE_META[stage];

                        return (
                          <div
                            key={photo.id}
                            style={{
                              backgroundColor: "#ffffff",
                              border: "1.5px solid #d6dfe9",
                              borderRadius: "10px",
                              overflow: "hidden",
                              display: "flex",
                              flexDirection: "column",
                              justifyContent: "space-between",
                              minWidth: 0,
                            }}
                          >
                            <button
                              type="button"
                              onClick={() =>
                                setModalPhoto({
                                  ...photo,
                                  photo_stage: stage,
                                  itemTitle: selectedItem.title,
                                })
                              }
                              style={{
                                background: "none",
                                border: "none",
                                padding: 0,
                                textAlign: "left",
                                cursor: "pointer",
                              }}
                            >
                              <div
                                style={{
                                  position: "relative",
                                  height: isCompact ? "150px" : "120px",
                                  backgroundColor: "#eef3f9",
                                  borderBottom: "1px solid #d6dfe9",
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  overflow: "hidden",
                                }}
                              >
                                <span
                                  style={{
                                    position: "absolute",
                                    top: "7px",
                                    left: "7px",
                                    fontSize: "10px",
                                    fontWeight: 800,
                                    padding: "2px 7px",
                                    borderRadius: "999px",
                                    backgroundColor: stageMeta.bg,
                                    color: stageMeta.color,
                                    border: `1px solid ${stageMeta.border}`,
                                    zIndex: 1,
                                  }}
                                >
                                  {stageMeta.label}
                                </span>
                                {photo.image_url ? (
                                  <img
                                    src={photo.image_url}
                                    alt={photo.title}
                                    style={{ width: "100%", height: "100%", objectFit: "cover" }}
                                  />
                                ) : (
                                  <span style={{ fontSize: "12px", color: "#55657a" }}>
                                    이미지 없음
                                  </span>
                                )}
                              </div>
                              <div style={{ padding: "9px 10px" }}>
                                <div style={{ fontSize: "13px", fontWeight: 700, color: "#182230", wordBreak: "break-word" }}>
                                  {photo.title}
                                </div>
                                {photo.caption && (
                                  <div style={{ fontSize: "11px", color: "#55657a", marginTop: "3px", wordBreak: "break-word" }}>
                                    {photo.caption}
                                  </div>
                                )}
                              </div>
                            </button>

                            <div style={{ padding: "0 10px 8px 10px", textAlign: "right" }}>
                              <button
                                type="button"
                                onClick={() => handleDeletePhoto(photo)}
                                style={{
                                  background: "none",
                                  border: "none",
                                  color: "#b91c1c",
                                  fontSize: "12px",
                                  fontWeight: 600,
                                  cursor: "pointer",
                                }}
                              >
                                삭제
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* 현장 사진 추가 폼 */}
                  <form
                    onSubmit={handleAddPhoto}
                    style={{
                      backgroundColor: "#ffffff",
                      border: "1px solid #d6dfe9",
                      borderRadius: "10px",
                      padding: "10px",
                      display: "flex",
                      flexDirection: "column",
                      gap: "7px",
                      minWidth: 0,
                      boxSizing: "border-box",
                    }}
                  >
                    <div style={{ fontSize: "13px", fontWeight: 700 }}>
                      현장 참고 사진 추가
                    </div>

                    {/* 조치 전 / 조치 후 선택 */}
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "6px" }}>
                      {[
                        { value: "before", label: "조치 전 (Before)" },
                        { value: "after", label: "조치 후 (After)" },
                      ].map((opt) => {
                        const active = photoStage === opt.value;
                        const meta = PHOTO_STAGE_META[opt.value];
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => setPhotoStage(opt.value)}
                            style={{
                              height: "34px",
                              borderRadius: "8px",
                              fontSize: "12px",
                              fontWeight: 700,
                              cursor: "pointer",
                              border: active ? `1.5px solid ${meta.color}` : "1px solid #d6dfe9",
                              backgroundColor: active ? meta.bg : "#f8fafc",
                              color: active ? meta.color : "#55657a",
                            }}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>

                    <input
                      type="text"
                      value={photoTitle}
                      onChange={(e) => setPhotoTitle(e.target.value)}
                      placeholder="사진 제목 (예: 대전판 오염 상태)"
                      style={{
                        width: "100%",
                        height: "36px",
                        padding: "0 9px",
                        borderRadius: "8px",
                        border: "1px solid #d6dfe9",
                        fontSize: "12px",
                        boxSizing: "border-box",
                      }}
                    />

                    <input
                      type="text"
                      value={photoCaption}
                      onChange={(e) => setPhotoCaption(e.target.value)}
                      placeholder="촬영 부위·설명 (선택)"
                      style={{
                        width: "100%",
                        height: "36px",
                        padding: "0 9px",
                        borderRadius: "8px",
                        border: "1px solid #d6dfe9",
                        fontSize: "12px",
                        boxSizing: "border-box",
                      }}
                    />

                    <div style={{ fontSize: "11px", color: "#55657a", fontWeight: 600 }}>
                      파일 업로드 ({PHOTO_BUCKET} 버킷) 또는 이미지 URL
                    </div>

                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => setPhotoFile(e.target.files?.[0] || null)}
                      style={{ width: "100%", fontSize: "11px", color: "#55657a" }}
                    />

                    <input
                      type="url"
                      value={photoUrlInput}
                      onChange={(e) => setPhotoUrlInput(e.target.value)}
                      placeholder="https://... (파일 미선택 시 URL 사용)"
                      style={{
                        width: "100%",
                        height: "36px",
                        padding: "0 9px",
                        borderRadius: "8px",
                        border: "1px solid #d6dfe9",
                        fontSize: "12px",
                        boxSizing: "border-box",
                      }}
                    />

                    <button
                      type="submit"
                      disabled={uploadingPhoto}
                      style={{
                        ...styles.primaryBtn,
                        width: "100%",
                        height: "36px",
                        opacity: uploadingPhoto ? 0.65 : 1,
                      }}
                    >
                      {uploadingPhoto ? "등록 중..." : "현장 사진 등록"}
                    </button>
                  </form>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* 현상 항목 추가 모달 */}
      {showAddModal && (
        <div
          onClick={() => !creatingEntry && setShowAddModal(false)}
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(15, 23, 42, 0.68)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: isCompact ? "10px" : "20px",
            zIndex: 9998,
            boxSizing: "border-box",
          }}
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleCreateSymptom}
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: "#ffffff",
              borderRadius: "14px",
              width: "100%",
              maxWidth: "520px",
              border: "1px solid #d6dfe9",
              boxShadow: "0 20px 40px rgba(0, 0, 0, 0.22)",
              overflow: "hidden",
              display: "flex",
              flexDirection: "column",
              boxSizing: "border-box",
            }}
          >
            <div
              style={{
                padding: "13px 16px",
                borderBottom: "1px solid #d6dfe9",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <div>
                <h3 style={{ margin: 0, fontSize: "15px", fontWeight: 800 }}>
                  새 현상 항목 추가
                </h3>
                <p style={{ margin: "2px 0 0 0", fontSize: "11px", color: "#55657a" }}>
                  기존 현상별 점검 규칙(계통·심각도·요약)에 맞춰 DB에 저장합니다.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                disabled={creatingEntry}
                style={styles.outlineBtn}
              >
                닫기
              </button>
            </div>

            <div style={{ padding: "16px", display: "flex", flexDirection: "column", gap: "11px" }}>
              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: 700, marginBottom: "5px" }}>
                  현상 제목 *
                </label>
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => {
                    setNewTitle(e.target.value);
                    setAllowDuplicateTitle(false);
                  }}
                  placeholder="예: 구터 내부 잉크 잔류 및 역류"
                  style={{
                    width: "100%",
                    height: "38px",
                    padding: "0 10px",
                    borderRadius: "8px",
                    border: "1px solid #b6c4d4",
                    fontSize: "13px",
                    boxSizing: "border-box",
                  }}
                />
                {duplicateSymptom && (
                  <div
                    style={{
                      marginTop: "6px",
                      padding: "8px 10px",
                      borderRadius: "8px",
                      backgroundColor: "#fffbeb",
                      border: "1px solid #fde68a",
                      fontSize: "11px",
                      color: "#92400e",
                      display: "flex",
                      flexDirection: "column",
                      gap: "5px",
                    }}
                  >
                    <span>
                      유사/동일 항목 존재: <strong>{duplicateSymptom.title}</strong> ({duplicateSymptom.category})
                    </span>
                    <label style={{ display: "inline-flex", alignItems: "center", gap: "6px", cursor: "pointer" }}>
                      <input
                        type="checkbox"
                        checked={allowDuplicateTitle}
                        onChange={(e) => setAllowDuplicateTitle(e.target.checked)}
                      />
                      별도 사례로 중복 등록 확인
                    </label>
                  </div>
                )}
              </div>

              <div style={{ display: "grid", gridTemplateColumns: isCompact ? "1fr" : "1fr 1fr", gap: "10px" }}>
                <div>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: 700, marginBottom: "5px" }}>
                    계통 (category) *
                  </label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    style={{
                      width: "100%",
                      height: "38px",
                      padding: "0 8px",
                      borderRadius: "8px",
                      border: "1px solid #b6c4d4",
                      fontSize: "13px",
                      backgroundColor: "#ffffff",
                      boxSizing: "border-box",
                    }}
                  >
                    {SYMPTOM_CATEGORY_OPTIONS.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: 700, marginBottom: "5px" }}>
                    심각도 (severity) *
                  </label>
                  <select
                    value={newSeverity}
                    onChange={(e) => {
                      const nextSev = e.target.value;
                      setNewSeverity(nextSev);
                      setNewSeverityLabel(getDefaultSeverityLabel(nextSev, entries));
                    }}
                    style={{
                      width: "100%",
                      height: "38px",
                      padding: "0 8px",
                      borderRadius: "8px",
                      border: "1px solid #b6c4d4",
                      fontSize: "13px",
                      backgroundColor: "#ffffff",
                      boxSizing: "border-box",
                    }}
                  >
                    {SEVERITY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label} ({opt.value})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: 700, marginBottom: "5px" }}>
                  배지 표기 문구 (severity_label)
                </label>
                <input
                  type="text"
                  value={newSeverityLabel}
                  onChange={(e) => setNewSeverityLabel(e.target.value)}
                  placeholder="예: 헤드·위치·점도 점검"
                  style={{
                    width: "100%",
                    height: "38px",
                    padding: "0 10px",
                    borderRadius: "8px",
                    border: "1px solid #b6c4d4",
                    fontSize: "13px",
                    boxSizing: "border-box",
                  }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: 700, marginBottom: "5px" }}>
                  한 줄 요약 (manual_raw)
                </label>
                <input
                  type="text"
                  value={newManualRaw}
                  onChange={(e) => setNewManualRaw(e.target.value)}
                  placeholder="예: 회수관 잉크 축적 | 세척·점도·분사위치 확인 필요"
                  style={{
                    width: "100%",
                    height: "38px",
                    padding: "0 10px",
                    borderRadius: "8px",
                    border: "1px solid #b6c4d4",
                    fontSize: "13px",
                    boxSizing: "border-box",
                  }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: 700, marginBottom: "5px" }}>
                  초기 현장 메모 (선택)
                </label>
                <textarea
                  rows={2}
                  value={newFieldNote}
                  onChange={(e) => setNewFieldNote(e.target.value)}
                  placeholder="원인·조치·사진은 등록 후 상세 화면에서 이어서 입력할 수 있습니다."
                  style={{
                    width: "100%",
                    padding: "8px 10px",
                    borderRadius: "8px",
                    border: "1px solid #b6c4d4",
                    fontSize: "13px",
                    boxSizing: "border-box",
                  }}
                />
              </div>

              <label
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "7px",
                  fontSize: "12px",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                <input
                  type="checkbox"
                  checked={newNeedsReview}
                  onChange={(e) => setNewNeedsReview(e.target.checked)}
                />
                등록 직후 보완 필요 항목으로 표시
              </label>
            </div>

            <div
              style={{
                padding: "12px 16px",
                borderTop: "1px solid #d6dfe9",
                backgroundColor: "#f8fafc",
                display: "flex",
                justifyContent: "flex-end",
                gap: "8px",
              }}
            >
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                disabled={creatingEntry}
                style={styles.outlineBtn}
              >
                취소
              </button>
              <button
                type="submit"
                disabled={creatingEntry}
                style={{
                  ...styles.primaryBtn,
                  backgroundColor: "#059669",
                  opacity: creatingEntry ? 0.65 : 1,
                }}
              >
                {creatingEntry ? "등록 중..." : "현상 등록"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 사진 확대 모달 */}
      {modalPhoto && (
        <div
          onClick={() => setModalPhoto(null)}
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(15, 23, 42, 0.72)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: isCompact ? "10px" : "20px",
            zIndex: 9999,
            boxSizing: "border-box",
          }}
          role="dialog"
          aria-modal="true"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: "#ffffff",
              borderRadius: "14px",
              maxWidth: isCompact ? "420px" : "860px",
              width: "100%",
              maxHeight: "90vh",
              overflow: "hidden",
              display: "flex",
              flexDirection: "column",
              boxShadow: "0 20px 40px rgba(0, 0, 0, 0.25)",
              boxSizing: "border-box",
            }}
          >
            <div
              style={{
                padding: "12px 14px",
                borderBottom: "1px solid #d6dfe9",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "8px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "8px", minWidth: 0, flexWrap: "wrap" }}>
                <span
                  style={{
                    fontSize: "11px",
                    fontWeight: 800,
                    padding: "2px 8px",
                    borderRadius: "999px",
                    backgroundColor: PHOTO_STAGE_META[normalizePhotoStage(modalPhoto.photo_stage)].bg,
                    color: PHOTO_STAGE_META[normalizePhotoStage(modalPhoto.photo_stage)].color,
                    border: `1px solid ${PHOTO_STAGE_META[normalizePhotoStage(modalPhoto.photo_stage)].border}`,
                  }}
                >
                  {PHOTO_STAGE_META[normalizePhotoStage(modalPhoto.photo_stage)].label}
                </span>
                <h3 style={{ margin: 0, fontSize: "14px", fontWeight: 700, wordBreak: "break-word" }}>
                  {modalPhoto.title} ({modalPhoto.itemTitle})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalPhoto(null)}
                style={{ ...styles.outlineBtn, flexShrink: 0 }}
              >
                닫기
              </button>
            </div>
            <div style={{ padding: "12px", overflowY: "auto" }}>
              <div
                style={{
                  minHeight: isCompact ? "180px" : "280px",
                  backgroundColor: "#eef3f9",
                  border: "1px solid #d6dfe9",
                  borderRadius: "10px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  padding: "10px",
                  marginBottom: "10px",
                }}
              >
                {modalPhoto.image_url ? (
                  <img
                    src={modalPhoto.image_url}
                    alt={modalPhoto.title}
                    style={{ maxWidth: "100%", maxHeight: "55vh", objectFit: "contain", borderRadius: "8px" }}
                  />
                ) : (
                  <span style={{ fontSize: "12px", color: "#55657a" }}>
                    이미지를 불러올 수 없습니다.
                  </span>
                )}
              </div>
              {modalPhoto.caption && (
                <p style={{ margin: 0, fontSize: "13px", color: "#182230", wordBreak: "break-word" }}>
                  {modalPhoto.caption}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}