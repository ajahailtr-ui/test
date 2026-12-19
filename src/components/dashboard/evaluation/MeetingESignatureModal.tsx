import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Eraser,
  FileSignature,
  Lock,
  PenTool,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Type,
  X
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import {
  ArchivedMeetingRecord,
  EvaluationMeeting,
  MeetingSignature,
  SignatureMethod,
  User
} from '../../../types';

interface MeetingESignatureModalProps {
  meeting: EvaluationMeeting | ArchivedMeetingRecord;
  initialSignatureId?: string;
  onClose: () => void;
  onSaved?: (nextSignatures: MeetingSignature[], updatedSlot: MeetingSignature) => void;
}

function normalizeSignerName(name: string): string {
  return (name || '')
    .trim()
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

export function canUserSignMeetingSlot(
  user: User,
  slot: MeetingSignature,
  meeting: EvaluationMeeting
): boolean {
  if (user.role === 'admin') return true;
  if (slot.userId && slot.userId === user.id) return true;
  if (normalizeSignerName(slot.name) === normalizeSignerName(user.name)) return true;

  // Evaluation Team Chair on this meeting can also administer sign-offs
  const isChair = (meeting.teamMembers || []).some(m => {
    const chairRole = m.role.includes('رئيس') || m.role.includes('المشرف');
    if (!chairRole) return false;
    return m.userId === user.id || normalizeSignerName(m.name) === normalizeSignerName(user.name);
  });
  return isChair;
}

export function generateDigitalSignatureCode(meetingId: string, signerName: string): string {
  const seed = `${meetingId}:${signerName}:${Date.now()}`;
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const hex = (hash >>> 0).toString(16).toUpperCase().padStart(8, '0');
  const datePart = new Date().toISOString().slice(2, 10).replace(/-/g, '');
  return `ESIG-${hex.slice(0, 4)}-${datePart}`;
}

type StrokeSegment = {
  color: string;
  width: number;
  points: Array<{ x: number; y: number }>;
};

const INK_COLORS = [
  { label: 'أسود كربوني', value: '#1E130B' },
  { label: 'أزرق رسمي', value: '#1D3E6E' },
  { label: 'أخضر اعتماد', value: '#2F5238' }
];

const TYPED_STYLES: Array<{
  id: 'classic' | 'modern' | 'formal';
  label: string;
  className: string;
}> = [
  {
    id: 'classic',
    label: 'توقيع خطي كلاسيكي',
    className: 'font-serif italic text-2xl tracking-wide'
  },
  {
    id: 'modern',
    label: 'توقيع رقمي حديث',
    className: 'font-black text-xl tracking-tight'
  },
  {
    id: 'formal',
    label: 'ختم اعتماد رسمي',
    className: 'font-bold text-lg border-2 border-dashed px-4 py-1.5 rounded-xl'
  }
];

export const MeetingESignatureModal: React.FC<MeetingESignatureModalProps> = ({
  meeting,
  initialSignatureId,
  onClose,
  onSaved
}) => {
  const { currentUser, saveMeetingSignatures } = useApp();

  const [slots, setSlots] = useState<MeetingSignature[]>(() => [...(meeting.signatures || [])]);

  const defaultSelectedId = useMemo(() => {
    if (initialSignatureId && slots.some(s => s.id === initialSignatureId)) {
      return initialSignatureId;
    }
    const matchingUserSlot = slots.find(
      s => s.userId === currentUser.id || normalizeSignerName(s.name) === normalizeSignerName(currentUser.name)
    );
    if (matchingUserSlot) return matchingUserSlot.id;
    const firstUnsigned = slots.find(s => !s.signed);
    return firstUnsigned?.id || slots[0]?.id || '';
  }, [initialSignatureId, slots, currentUser]);

  const [selectedSlotId, setSelectedSlotId] = useState<string>(defaultSelectedId);
  const selectedSlot = useMemo(
    () => slots.find(s => s.id === selectedSlotId) || null,
    [slots, selectedSlotId]
  );

  const canSignSelected = useMemo(() => {
    if (!selectedSlot) return false;
    return canUserSignMeetingSlot(currentUser, selectedSlot, meeting);
  }, [currentUser, selectedSlot, meeting]);

  const [method, setMethod] = useState<SignatureMethod>(() =>
    selectedSlot?.signatureMethod === 'typed' ? 'typed' : 'drawn'
  );
  const [typedText, setTypedText] = useState<string>(
    () => selectedSlot?.typedSignatureText || selectedSlot?.name || currentUser.name
  );
  const [typedStyle, setTypedStyle] = useState<'classic' | 'modern' | 'formal'>(
    () => selectedSlot?.typedFontStyle || 'classic'
  );
  const [note, setNote] = useState<string>(() => selectedSlot?.note || '');
  const [agreedToDecisions, setAgreedToDecisions] = useState<boolean>(
    () => Boolean(selectedSlot?.signed)
  );
  const [errorMsg, setErrorMsg] = useState('');

  // Canvas drawing state
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const strokesRef = useRef<StrokeSegment[]>([]);
  const activeStrokeRef = useRef<StrokeSegment | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasDrawnStrokes, setHasDrawnStrokes] = useState(false);
  const [inkColor, setInkColor] = useState('#1D3E6E');
  const [strokeWidth, setStrokeWidth] = useState(2.6);

  // Redraw canvas helper
  const redrawCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Subtle baseline guide
    ctx.save();
    ctx.strokeStyle = '#E6DACD';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(20, canvas.height - 28);
    ctx.lineTo(canvas.width - 20, canvas.height - 28);
    ctx.stroke();
    ctx.restore();

    const drawSegment = (seg: StrokeSegment) => {
      if (seg.points.length === 0) return;
      ctx.save();
      ctx.strokeStyle = seg.color;
      ctx.fillStyle = seg.color;
      ctx.lineWidth = seg.width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (seg.points.length === 1) {
        ctx.beginPath();
        ctx.arc(seg.points[0].x, seg.points[0].y, seg.width / 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(seg.points[0].x, seg.points[0].y);
        for (let i = 1; i < seg.points.length; i += 1) {
          const prev = seg.points[i - 1];
          const curr = seg.points[i];
          const midX = (prev.x + curr.x) / 2;
          const midY = (prev.y + curr.y) / 2;
          ctx.quadraticCurveTo(prev.x, prev.y, midX, midY);
        }
        const last = seg.points[seg.points.length - 1];
        ctx.lineTo(last.x, last.y);
        ctx.stroke();
      }
      ctx.restore();
    };

    strokesRef.current.forEach(drawSegment);
    if (activeStrokeRef.current) {
      drawSegment(activeStrokeRef.current);
    }
  };

  useEffect(() => {
    if (method === 'drawn') {
      redrawCanvas();
    }
  }, [method, selectedSlotId]);

  const handleSelectSlot = (slot: MeetingSignature) => {
    setSelectedSlotId(slot.id);
    setMethod(slot.signatureMethod === 'typed' ? 'typed' : 'drawn');
    setTypedText(slot.typedSignatureText || slot.name);
    setTypedStyle(slot.typedFontStyle || 'classic');
    setNote(slot.note || '');
    setAgreedToDecisions(Boolean(slot.signed));
    setErrorMsg('');
    strokesRef.current = [];
    activeStrokeRef.current = null;
    setHasDrawnStrokes(false);
    setTimeout(redrawCanvas, 10);
  };

  const handleAddSelfAsSigner = () => {
    const existing = slots.find(
      s => s.userId === currentUser.id || normalizeSignerName(s.name) === normalizeSignerName(currentUser.name)
    );
    if (existing) {
      handleSelectSlot(existing);
      return;
    }

    const memberRecord = (meeting.teamMembers || []).find(
      m => m.userId === currentUser.id || normalizeSignerName(m.name) === normalizeSignerName(currentUser.name)
    );
    const newSlot: MeetingSignature = {
      id: `sig-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      userId: currentUser.id,
      name: currentUser.name,
      title:
        memberRecord?.role ||
        (currentUser.role === 'admin'
          ? 'إدارة المعهد'
          : currentUser.specialization || 'عضو فريق التقويم'),
      signed: false
    };
    const nextSlots = [...slots, newSlot];
    setSlots(nextSlots);
    handleSelectSlot(newSlot);
  };

  const getPointerCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!canSignSelected) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getPointerCoords(e);
    activeStrokeRef.current = {
      color: inkColor,
      width: strokeWidth,
      points: [pt]
    };
    setIsDrawing(true);
    setErrorMsg('');
    redrawCanvas();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing || !activeStrokeRef.current) return;
    const pt = getPointerCoords(e);
    activeStrokeRef.current.points.push(pt);
    redrawCanvas();
  };

  const finishStroke = () => {
    if (!isDrawing || !activeStrokeRef.current) return;
    strokesRef.current = [...strokesRef.current, activeStrokeRef.current];
    activeStrokeRef.current = null;
    setIsDrawing(false);
    setHasDrawnStrokes(strokesRef.current.length > 0);
    redrawCanvas();
  };

  const handleClearCanvas = () => {
    strokesRef.current = [];
    activeStrokeRef.current = null;
    setHasDrawnStrokes(false);
    redrawCanvas();
  };

  const handleUndoStroke = () => {
    if (strokesRef.current.length === 0) return;
    strokesRef.current = strokesRef.current.slice(0, -1);
    setHasDrawnStrokes(strokesRef.current.length > 0);
    redrawCanvas();
  };

  const handleCommitSignature = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSlot || !canSignSelected) return;
    setErrorMsg('');

    if (!agreedToDecisions) {
      setErrorMsg('يرجى تأكيد الإقرار بمراجعة محضر الاجتماع والقرارات الصادرة قبل اعتماد التوقيع.');
      return;
    }

    let signatureDataUrl = selectedSlot.signatureDataUrl;
    let typedSignatureText = selectedSlot.typedSignatureText;

    if (method === 'drawn') {
      if (!hasDrawnStrokes && !selectedSlot.signatureDataUrl) {
        setErrorMsg('يرجى رسم التوقيع الإلكتروني داخل لوحة التوقيع أولاً أو التبديل إلى التوقيع النصي.');
        return;
      }
      if (hasDrawnStrokes && canvasRef.current) {
        // Export crisp compact transparent PNG without guide line
        const exportCanvas = document.createElement('canvas');
        exportCanvas.width = canvasRef.current.width;
        exportCanvas.height = canvasRef.current.height;
        const ectx = exportCanvas.getContext('2d');
        if (ectx) {
          strokesRef.current.forEach(seg => {
            if (seg.points.length === 0) return;
            ectx.save();
            ectx.strokeStyle = seg.color;
            ectx.fillStyle = seg.color;
            ectx.lineWidth = seg.width;
            ectx.lineCap = 'round';
            ectx.lineJoin = 'round';
            if (seg.points.length === 1) {
              ectx.beginPath();
              ectx.arc(seg.points[0].x, seg.points[0].y, seg.width / 2, 0, Math.PI * 2);
              ectx.fill();
            } else {
              ectx.beginPath();
              ectx.moveTo(seg.points[0].x, seg.points[0].y);
              for (let i = 1; i < seg.points.length; i += 1) {
                const prev = seg.points[i - 1];
                const curr = seg.points[i];
                ectx.quadraticCurveTo(
                  prev.x,
                  prev.y,
                  (prev.x + curr.x) / 2,
                  (prev.y + curr.y) / 2
                );
              }
              const last = seg.points[seg.points.length - 1];
              ectx.lineTo(last.x, last.y);
              ectx.stroke();
            }
            ectx.restore();
          });
          signatureDataUrl = exportCanvas.toDataURL('image/png');
        }
      }
      typedSignatureText = undefined;
    } else {
      if (!typedText.trim()) {
        setErrorMsg('يرجى إدخال الاسم أو النص المعتمد للتوقيع الإلكتروني.');
        return;
      }
      typedSignatureText = typedText.trim().slice(0, 120);
      signatureDataUrl = undefined;
    }

    const nowIso = new Date().toISOString();
    const verificationCode =
      selectedSlot.verificationCode ||
      generateDigitalSignatureCode(meeting.id, selectedSlot.name);

    const updatedSlot: MeetingSignature = {
      ...selectedSlot,
      userId: selectedSlot.userId || (normalizeSignerName(selectedSlot.name) === normalizeSignerName(currentUser.name) ? currentUser.id : undefined),
      signed: true,
      signedAt: nowIso.slice(0, 10),
      signedTimestamp: nowIso,
      signatureMethod: method,
      ...(signatureDataUrl ? { signatureDataUrl } : {}),
      ...(typedSignatureText ? { typedSignatureText, typedFontStyle: typedStyle } : {}),
      verificationCode,
      signedByUserId: currentUser.id,
      signedByUserName: currentUser.name,
      acknowledgedDecisionsCount: (meeting.decisions || []).length,
      ...(note.trim() ? { note: note.trim().slice(0, 400) } : {})
    };

    if (method === 'drawn') {
      delete updatedSlot.typedSignatureText;
      delete updatedSlot.typedFontStyle;
    } else {
      delete updatedSlot.signatureDataUrl;
    }

    const nextSignatures = slots.map(s => (s.id === updatedSlot.id ? updatedSlot : s));
    saveMeetingSignatures(meeting.id, nextSignatures);
    onSaved?.(nextSignatures, updatedSlot);
    onClose();
  };

  const handleRevokeSignature = () => {
    if (!selectedSlot || !canSignSelected) return;
    const revokedSlot: MeetingSignature = {
      id: selectedSlot.id,
      ...(selectedSlot.userId ? { userId: selectedSlot.userId } : {}),
      name: selectedSlot.name,
      title: selectedSlot.title,
      signed: false
    };
    const nextSignatures = slots.map(s => (s.id === revokedSlot.id ? revokedSlot : s));
    saveMeetingSignatures(meeting.id, nextSignatures);
    onSaved?.(nextSignatures, revokedSlot);
    onClose();
  };

  const signedCount = slots.filter(s => s.signed).length;
  const currentUserHasSlot = slots.some(
    s => s.userId === currentUser.id || normalizeSignerName(s.name) === normalizeSignerName(currentUser.name)
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-[#2B180D]/80 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      dir="rtl"
    >
      <div className="bg-[#FAF7F2] border border-[#DDD0C0] rounded-3xl max-w-4xl w-full p-6 shadow-2xl space-y-5 my-6 max-h-[93vh] overflow-y-auto text-xs">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 pb-3 border-b border-[#E6DACD]">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[#8A5832] font-black">
              <FileSignature className="w-4 h-4 shrink-0" />
              <span>التوقيع الإلكتروني الموثّق على محضر الاجتماع والقرارات (E-Signature)</span>
            </div>
            <h4 className="font-black text-base text-[#2B180D] leading-snug">{meeting.title}</h4>
            <p className="text-[11px] text-[#6B5344] tabular-nums">
              {meeting.committeeName} · {meeting.date} · التوقيعات المنجزة: {signedCount} من{' '}
              {slots.length} · القرارات المعتمدة: {(meeting.decisions || []).length}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[#7A6354] hover:text-[#2B180D] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Signer Slot Selection Strip */}
        <div className="bg-white border border-[#DDD0C0] rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-black text-[#2B180D]">
              اختر العضو الموقّع ({slots.length}):
            </span>
            {!currentUserHasSlot && (
              <button
                type="button"
                onClick={handleAddSelfAsSigner}
                className="px-3 py-1.5 rounded-xl bg-[#EBF3EC] hover:bg-[#DCEBDD] border border-[#C5DEC9] text-[#3A5A40] font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>إضافة اسمي ({currentUser.name}) لقائمة الموقّعين</span>
              </button>
            )}
          </div>

          {slots.length === 0 ? (
            <div className="p-4 rounded-xl bg-[#FAF7F2] border border-dashed border-[#D8C7B5] text-center text-[#7A6354]">
              لا توجد خانات توقيع مضافة في هذا المحضر بعد. اضغط «إضافة اسمي» أعلاه للبدء بالتوقيع الإلكتروني.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {slots.map(slot => {
                const isSelected = slot.id === selectedSlotId;
                return (
                  <button
                    key={slot.id}
                    type="button"
                    onClick={() => handleSelectSlot(slot)}
                    className={`p-3 rounded-xl border text-right transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                      isSelected
                        ? 'bg-[#3E2718] border-[#3E2718] text-[#FAF7F2]'
                        : slot.signed
                        ? 'bg-[#EBF3EC]/60 border-[#C5DEC9] hover:border-[#3A5A40] text-[#2B180D]'
                        : 'bg-[#FAF7F2] border-[#E0D5C7] hover:border-[#8A5832] text-[#2B180D]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-black truncate">{slot.name}</div>
                      <div
                        className={`text-[10px] truncate ${
                          isSelected ? 'text-[#E2B77D]' : 'text-[#6B5344]'
                        }`}
                      >
                        {slot.title}
                      </div>
                    </div>
                    <span
                      className={`shrink-0 px-2 py-0.5 rounded text-[10px] font-black ${
                        slot.signed
                          ? isSelected
                            ? 'bg-[#3A5A40] text-white'
                            : 'bg-[#EBF3EC] text-[#3A5A40]'
                          : isSelected
                          ? 'bg-[#8A5832] text-white'
                          : 'bg-white border border-[#D8C7B5] text-[#6B5344]'
                      }`}
                    >
                      {slot.signed ? 'موقّع ✓' : 'قيد الانتظار'}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Selected Signer Workspace */}
        {selectedSlot && (
          <form onSubmit={handleCommitSignature} className="space-y-4">
            {/* Permission Notice */}
            {!canSignSelected && (
              <div className="p-3 rounded-2xl bg-[#FAF0E4] border border-[#D4B596] text-[#8A5832] flex items-center gap-2 font-bold">
                <Lock className="w-4 h-4 shrink-0" />
                <span>
                  هذا التوقيع مخصص للعضو «{selectedSlot.name}». يمكنك التوقيع على اسمك الخاص أو التوقيع بصلاحية رئيس اللجنة / الإدارة.
                </span>
              </div>
            )}

            {/* Existing Verified Digital Signature Preview */}
            {selectedSlot.signed && (
              <div className="p-4 rounded-2xl bg-[#EBF3EC]/70 border border-[#C5DEC9] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 font-black text-[#3A5A40]">
                    <ShieldCheck className="w-4 h-4" />
                    <span>توقيع إلكتروني معتمد وموثّق</span>
                  </div>
                  <div className="text-[11px] text-[#2B180D] tabular-nums">
                    التاريخ: <strong>{selectedSlot.signedAt || '—'}</strong> · رمز التحقق الرقمي:{' '}
                    <span className="font-mono font-black text-[#3A5A40]">
                      {selectedSlot.verificationCode || 'VERIFIED-RECORD'}
                    </span>
                  </div>
                  {selectedSlot.signedByUserName && (
                    <div className="text-[10px] text-[#6B5344]">
                      وثّقه المستخدم: {selectedSlot.signedByUserName}
                    </div>
                  )}
                </div>

                <div className="bg-white border border-[#C5DEC9] rounded-xl px-4 py-2 flex items-center justify-center min-w-[160px] min-h-[64px]">
                  {selectedSlot.signatureDataUrl ? (
                    <img
                      src={selectedSlot.signatureDataUrl}
                      alt={`توقيع ${selectedSlot.name}`}
                      className="max-h-14 object-contain"
                    />
                  ) : selectedSlot.typedSignatureText ? (
                    <span
                      className={`text-[#1D3E6E] ${
                        TYPED_STYLES.find(s => s.id === selectedSlot.typedFontStyle)?.className ||
                        'font-serif italic text-lg'
                      }`}
                    >
                      {selectedSlot.typedSignatureText}
                    </span>
                  ) : (
                    <span className="text-xs font-black text-[#3A5A40]">
                      ✓ معتمد إلكترونياً — {selectedSlot.name}
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Meeting Decisions Acknowledgment */}
            <div className="bg-white border border-[#DDD0C0] rounded-2xl p-4 space-y-2.5">
              <div className="font-black text-[#2B180D]">
                ملخص القرارات المشمولة بالتوقيع ({(meeting.decisions || []).length}):
              </div>
              {(meeting.decisions || []).length === 0 ? (
                <p className="text-[11px] text-[#6B5344]">
                  يشمل التوقيع التصديق على محضر الاجتماع وأهدافه وضوابطه المدونة.
                </p>
              ) : (
                <ol className="space-y-1 list-decimal pr-5 text-[11px] text-[#3E2718] max-h-28 overflow-y-auto">
                  {meeting.decisions.map((dec, idx) => (
                    <li key={idx} className="leading-relaxed">
                      {dec}
                    </li>
                  ))}
                </ol>
              )}

              <label className="pt-2 border-t border-[#EFE6DC] flex items-center gap-2 cursor-pointer font-bold text-[#2B180D]">
                <input
                  type="checkbox"
                  disabled={!canSignSelected}
                  checked={agreedToDecisions}
                  onChange={e => {
                    setAgreedToDecisions(e.target.checked);
                    setErrorMsg('');
                  }}
                  className="rounded border-[#D8C7B5]"
                />
                <span>
                  أقرّ بمراجعة محضر الاجتماع وكافة القرارات الصادرة والموافقة على اعتمادها بتوقيعي الإلكتروني.
                </span>
              </label>
            </div>

            {/* E-Signature Input Canvas / Typed Mode */}
            {canSignSelected && (
              <div className="bg-white border border-[#DDD0C0] rounded-2xl p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-[#EFE6DC]">
                  <span className="font-black text-[#2B180D]">طريقة التوقيع الإلكتروني:</span>
                  <div className="inline-flex items-center gap-1 p-1 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl">
                    <button
                      type="button"
                      onClick={() => setMethod('drawn')}
                      className={`px-3 py-1.5 rounded-lg font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                        method === 'drawn'
                          ? 'bg-[#3E2718] text-[#FAF7F2]'
                          : 'text-[#4B3425] hover:bg-white'
                      }`}
                    >
                      <PenTool className="w-3.5 h-3.5" />
                      <span>رسم التوقيع باليد</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setMethod('typed')}
                      className={`px-3 py-1.5 rounded-lg font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                        method === 'typed'
                          ? 'bg-[#3E2718] text-[#FAF7F2]'
                          : 'text-[#4B3425] hover:bg-white'
                      }`}
                    >
                      <Type className="w-3.5 h-3.5" />
                      <span>توقيع نصي رسمي</span>
                    </button>
                  </div>
                </div>

                {method === 'drawn' ? (
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-[#6B5344]">لون الحبر:</span>
                        {INK_COLORS.map(c => (
                          <button
                            key={c.value}
                            type="button"
                            onClick={() => setInkColor(c.value)}
                            className={`px-2 py-1 rounded-lg border font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                              inkColor === c.value
                                ? 'border-[#3E2718] bg-[#FAF0E4] text-[#2B180D]'
                                : 'border-[#E0D5C7] bg-white text-[#6B5344]'
                            }`}
                          >
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: c.value }}
                            />
                            <span>{c.label}</span>
                          </button>
                        ))}
                      </div>

                      <div className="flex items-center gap-2">
                        <label className="inline-flex items-center gap-1.5 text-[#6B5344] font-bold">
                          <span>سُمك القلم:</span>
                          <select
                            value={strokeWidth}
                            onChange={e => setStrokeWidth(Number(e.target.value))}
                            className="px-2 py-1 rounded-lg bg-[#FAF7F2] border border-[#D8C7B5] text-[#2B180D] font-bold"
                          >
                            <option value={1.8}>رفيع</option>
                            <option value={2.6}>متوسط</option>
                            <option value={3.8}>عريض</option>
                          </select>
                        </label>

                        <button
                          type="button"
                          onClick={handleUndoStroke}
                          disabled={!hasDrawnStrokes}
                          className="px-2.5 py-1 rounded-lg bg-[#FAF7F2] border border-[#D8C7B5] disabled:opacity-45 text-[#3E2718] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>تراجع</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleClearCanvas}
                          className="px-2.5 py-1 rounded-lg bg-[#FDF0EE] border border-[#F2C4BE] text-[#A24838] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Eraser className="w-3 h-3" />
                          <span>مسح اللوحة</span>
                        </button>
                      </div>
                    </div>

                    <div className="relative rounded-2xl border-2 border-dashed border-[#CBB8A3] bg-[#FFFDFA] overflow-hidden">
                      <canvas
                        ref={canvasRef}
                        width={640}
                        height={180}
                        onPointerDown={handlePointerDown}
                        onPointerMove={handlePointerMove}
                        onPointerUp={finishStroke}
                        onPointerCancel={finishStroke}
                        className="w-full h-[170px] touch-none cursor-crosshair block"
                      />
                      {!hasDrawnStrokes && (
                        <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-[#9C8A7C] text-xs font-bold">
                          ارسم توقيعك هنا باستخدام الفأرة أو اللمس أو القلم الرقمي
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-bold text-[#4B3425] mb-1">
                          النص المعتمد للتوقيع الإلكتروني *
                        </label>
                        <input
                          type="text"
                          maxLength={120}
                          value={typedText}
                          onChange={e => setTypedText(e.target.value)}
                          placeholder="اكتب الاسم الرسمي للتوقيع..."
                          className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-xs font-bold text-[#2B180D]"
                        />
                      </div>

                      <div>
                        <label className="block font-bold text-[#4B3425] mb-1">نمط التوقيع</label>
                        <div className="grid grid-cols-3 gap-1.5">
                          {TYPED_STYLES.map(styleOpt => (
                            <button
                              key={styleOpt.id}
                              type="button"
                              onClick={() => setTypedStyle(styleOpt.id)}
                              className={`px-2 py-2 rounded-xl border text-[11px] font-bold cursor-pointer ${
                                typedStyle === styleOpt.id
                                  ? 'bg-[#3E2718] border-[#3E2718] text-[#FAF7F2]'
                                  : 'bg-[#FAF7F2] border-[#D8C7B5] text-[#4B3425]'
                              }`}
                            >
                              {styleOpt.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="p-5 rounded-2xl bg-[#FFFDFA] border border-[#D8C7B5] flex flex-col items-center justify-center gap-1.5 text-center">
                      <span
                        className={`text-[#1D3E6E] ${
                          TYPED_STYLES.find(s => s.id === typedStyle)?.className || ''
                        }`}
                      >
                        {typedText.trim() || selectedSlot.name}
                      </span>
                      <span className="text-[10px] text-[#6B5344]">
                        {selectedSlot.title} · ختم إلكتروني موثّق بالمنصة
                      </span>
                    </div>
                  </div>
                )}

                <div>
                  <label className="block font-bold text-[#4B3425] mb-1">
                    ملاحظة الموقّع (اختياري)
                  </label>
                  <input
                    type="text"
                    maxLength={400}
                    value={note}
                    onChange={e => setNote(e.target.value)}
                    placeholder="مثال: موافق على كافة القرارات والتوصيات التنفيذية الواردة بالمحضر..."
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D]"
                  />
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="p-3 rounded-xl bg-[#FDF0EE] border border-[#F2C4BE] text-[#A24838] font-bold">
                {errorMsg}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E6DACD]">
              <div>
                {selectedSlot.signed && canSignSelected && (
                  <button
                    type="button"
                    onClick={handleRevokeSignature}
                    className="px-3.5 py-2 rounded-xl bg-[#FDF0EE] hover:bg-[#FADBD6] border border-[#F2C4BE] text-[#A24838] font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>إلغاء التوقيع</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl bg-[#EDE3D6] hover:bg-[#E2D4C3] text-[#4B3425] font-bold text-xs cursor-pointer"
                >
                  إغلاق
                </button>
                {canSignSelected && (
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] text-[#FAF7F2] font-black text-xs inline-flex items-center gap-2 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4 text-[#E2B77D]" />
                    <span>
                      {selectedSlot.signed
                        ? 'تحديث واعتماد التوقيع الإلكتروني'
                        : 'اعتماد التوقيع الإلكتروني الآن'}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
