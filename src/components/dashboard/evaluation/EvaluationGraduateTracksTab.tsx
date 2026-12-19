import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Briefcase,
  Check,
  Download,
  Edit3,
  ExternalLink,
  FileDown,
  GraduationCap,
  Plus,
  Printer,
  Save,
  Search,
  Sparkles,
  Trash2,
  TrendingUp,
  UserCheck,
  X
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { DRIVE_PACK_FILES, TRACK_METADATA } from '../../../data/evaluationDrivePackData';
import {
  DepartmentId,
  GraduateAlignmentIndicator,
  GraduateTrackKey,
  GraduateTrackRecord
} from '../../../types';
import { generateEvaluationModelBanner } from '../../../utils/evaluationFormBanners';
import { downloadElementAsPdf, triggerCourseReportPrint } from '../../../utils/pdfExport';
import {
  GraduateRecordChart,
  GraduateTracksOverviewChart
} from './EvaluationModelCharts';

const TRACK_KEYS: GraduateTrackKey[] = [
  'bachelor_continuation',
  'employment_job',
  'self_employment',
  'career_improvement'
];

export interface EvaluationGraduateTracksTabProps {
  scopedDepartmentId?: DepartmentId | 'all';
  hideHeaderToolbar?: boolean;
}

export const EvaluationGraduateTracksTab: React.FC<EvaluationGraduateTracksTabProps> = ({
  scopedDepartmentId,
  hideHeaderToolbar = false
}) => {
  const {
    departments,
    graduateTracks,
    addGraduateTrack,
    updateGraduateTrack,
    deleteGraduateTrack
  } = useApp();

  const [trackFilter, setTrackFilter] = useState<GraduateTrackKey | 'all'>('all');
  const [deptFilter, setDeptFilter] = useState<DepartmentId | 'all'>(scopedDepartmentId || 'all');
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'موظف' | 'غير موظف' | 'عمل حر' | 'مستمر بالدراسة'
  >('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [printRecord, setPrintRecord] = useState<GraduateTrackRecord | null>(null);
  const [pdfStagingRecord, setPdfStagingRecord] = useState<GraduateTrackRecord | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const overviewPdfRef = useRef<HTMLDivElement>(null);
  const recordPdfRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scopedDepartmentId !== undefined) {
      setDeptFilter(scopedDepartmentId);
    }
  }, [scopedDepartmentId]);

  const defaultDeptForCreate: DepartmentId =
    scopedDepartmentId && scopedDepartmentId !== 'all' ? scopedDepartmentId : 'surveying';

  // Add / Edit Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [gName, setGName] = useState('');
  const [gDeptId, setGDeptId] = useState<DepartmentId>(defaultDeptForCreate);
  const [gSpec, setGSpec] = useState('دبلوم المساحة');
  const [gEnrollDate, setGEnrollDate] = useState('2024-09-01');
  const [gGradDate, setGGradDate] = useState('2026-06-15');
  const [gGpa, setGGpa] = useState('4.50 / 5.00');
  const [gEmpStatus, setGEmpStatus] = useState<
    'موظف' | 'غير موظف' | 'عمل حر' | 'مستمر بالدراسة'
  >('موظف');
  const [gEmployer, setGEmployer] = useState('');
  const [gJobTitle, setGJobTitle] = useState('');
  const [gTrack, setGTrack] = useState<GraduateTrackKey>('employment_job');
  const [gCompatible, setGCompatible] = useState(true);
  const [gIncompatReason, setGIncompatReason] = useState('');
  const [gBachelorStatus, setGBachelorStatus] = useState<
    'مستوفية للاشتراطات' | 'غير مستوفية' | 'يوجد بعض النواقص'
  >('مستوفية للاشتراطات');
  const [gBachelorDetails, setGBachelorDetails] = useState('');
  const [gIndicators, setGIndicators] = useState<GraduateAlignmentIndicator[]>(
    TRACK_METADATA.employment_job.defaultIndicators
  );
  const [gMissingText, setGMissingText] = useState('');
  const [gSuggestions, setGSuggestions] = useState('');

  const driveFile = useMemo(
    () => DRIVE_PACK_FILES.find(f => f.id === 'dp-graduate-tracks'),
    []
  );

  const scopedTracks = useMemo(() => {
    return graduateTracks.filter(rec => {
      if (deptFilter === 'all') return true;
      if (deptFilter === 'medical') {
        return rec.departmentId === 'medical' || rec.departmentId === 'bridging';
      }
      return rec.departmentId === deptFilter;
    });
  }, [graduateTracks, deptFilter]);

  const filteredTracks = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return scopedTracks.filter(rec => {
      if (trackFilter !== 'all' && rec.selectedTrack !== trackFilter) return false;
      if (statusFilter !== 'all' && rec.employmentStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        rec.graduateName.toLowerCase().includes(q) ||
        rec.specialization.toLowerCase().includes(q) ||
        (rec.employerOrEntity || '').toLowerCase().includes(q) ||
        (rec.jobTitle || '').toLowerCase().includes(q) ||
        (rec.suggestions || '').toLowerCase().includes(q)
      );
    });
  }, [scopedTracks, trackFilter, statusFilter, searchTerm]);

  const trackCounts = useMemo(() => {
    const counts: Record<GraduateTrackKey, number> = {
      bachelor_continuation: 0,
      employment_job: 0,
      self_employment: 0,
      career_improvement: 0
    };
    scopedTracks.forEach(g => {
      counts[g.selectedTrack] = (counts[g.selectedTrack] || 0) + 1;
    });
    const compatibleRate =
      scopedTracks.length > 0
        ? Math.round(
            (scopedTracks.filter(g => g.trackCompatible).length / scopedTracks.length) * 100
          )
        : 0;
    return { counts, compatibleRate };
  }, [scopedTracks]);

  const openCreateModal = (initialTrack: GraduateTrackKey = 'employment_job') => {
    const targetDept: DepartmentId =
      scopedDepartmentId && scopedDepartmentId !== 'all' ? scopedDepartmentId : 'surveying';
    const targetDeptName =
      departments.find(d => d.id === targetDept)?.name || 'دبلوم تخصصي';
    setEditingId(null);
    setGName('');
    setGDeptId(targetDept);
    setGSpec(targetDeptName);
    setGEnrollDate('2024-09-01');
    setGGradDate('2026-06-15');
    setGGpa('4.40 / 5.00');
    setGEmpStatus(
      initialTrack === 'bachelor_continuation'
        ? 'مستمر بالدراسة'
        : initialTrack === 'self_employment'
        ? 'عمل حر'
        : 'موظف'
    );
    setGEmployer('');
    setGJobTitle('');
    setGTrack(initialTrack);
    setGCompatible(true);
    setGIncompatReason('');
    setGBachelorStatus('مستوفية للاشتراطات');
    setGBachelorDetails('');
    setGIndicators(TRACK_METADATA[initialTrack].defaultIndicators.map(i => ({ ...i })));
    setGMissingText('');
    setGSuggestions('');
    setIsModalOpen(true);
  };

  const openEditModal = (rec: GraduateTrackRecord) => {
    setEditingId(rec.id);
    setGName(rec.graduateName);
    setGDeptId(rec.departmentId);
    setGSpec(rec.specialization);
    setGEnrollDate(rec.enrollmentDate);
    setGGradDate(rec.graduationDate);
    setGGpa(rec.gpaOrGrade);
    setGEmpStatus(rec.employmentStatus);
    setGEmployer(rec.employerOrEntity || '');
    setGJobTitle(rec.jobTitle || '');
    setGTrack(rec.selectedTrack);
    setGCompatible(rec.trackCompatible);
    setGIncompatReason(rec.incompatibilityReason || '');
    setGBachelorStatus(rec.bachelorRequirementsStatus || 'مستوفية للاشتراطات');
    setGBachelorDetails(rec.bachelorMissingDetails || '');
    setGIndicators(rec.alignmentIndicators.map(i => ({ ...i })));
    setGMissingText((rec.missingRequirementsTop3 || []).join('\n'));
    setGSuggestions(rec.suggestions || '');
    setIsModalOpen(true);
  };

  const handleTrackSelectionChange = (nextTrack: GraduateTrackKey) => {
    setGTrack(nextTrack);
    if (!editingId) {
      setGIndicators(TRACK_METADATA[nextTrack].defaultIndicators.map(i => ({ ...i })));
    }
  };

  const handleSaveGraduateTrack = (e: React.FormEvent) => {
    e.preventDefault();
    const missingList = gMissingText
      .split('\n')
      .map(s => s.trim())
      .filter(Boolean)
      .slice(0, 10);

    const payload: Omit<GraduateTrackRecord, 'id' | 'recordedAt' | 'updatedAt'> = {
      graduateName: gName.trim() || 'خريج المعهد',
      departmentId: gDeptId,
      specialization: gSpec.trim() || 'دبلوم تخصصي',
      enrollmentDate: gEnrollDate.trim() || '2024-09-01',
      graduationDate: gGradDate.trim() || '2026-06-15',
      gpaOrGrade: gGpa.trim() || '4.00 / 5.00',
      employmentStatus: gEmpStatus,
      ...(gEmployer.trim() ? { employerOrEntity: gEmployer.trim() } : {}),
      ...(gJobTitle.trim() ? { jobTitle: gJobTitle.trim() } : {}),
      selectedTrack: gTrack,
      trackCompatible: gCompatible,
      ...(!gCompatible && gIncompatReason.trim()
        ? { incompatibilityReason: gIncompatReason.trim() }
        : {}),
      ...(gTrack === 'bachelor_continuation'
        ? {
            bachelorRequirementsStatus: gBachelorStatus,
            ...(gBachelorDetails.trim() ? { bachelorMissingDetails: gBachelorDetails.trim() } : {})
          }
        : {}),
      alignmentIndicators: gIndicators,
      ...(missingList.length > 0 ? { missingRequirementsTop3: missingList } : {}),
      ...(gSuggestions.trim() ? { suggestions: gSuggestions.trim() } : {})
    };

    if (editingId) {
      updateGraduateTrack(editingId, payload);
    } else {
      addGraduateTrack(payload);
    }
    setIsModalOpen(false);
  };

  const handleToggleIndicatorInCard = (rec: GraduateTrackRecord, idx: number) => {
    const nextIndicators = rec.alignmentIndicators.map((ind, i) =>
      i === idx ? { ...ind, matched: !ind.matched } : ind
    );
    updateGraduateTrack(rec.id, { alignmentIndicators: nextIndicators });
  };

  const handlePrintRecord = (rec: GraduateTrackRecord) => {
    setPrintRecord(rec);
    setTimeout(() => triggerCourseReportPrint(), 80);
  };

  const handleDownloadOverviewPdf = async () => {
    if (!overviewPdfRef.current || isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      await new Promise(resolve => setTimeout(resolve, 140));
      await downloadElementAsPdf({
        element: overviewPdfRef.current,
        fileName: `تقرير_مسارات_وملاحظات_الخريجين_${new Date().toISOString().slice(0, 10)}`
      });
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleDownloadRecordPdf = async (rec: GraduateTrackRecord) => {
    if (isExportingPdf) return;
    setIsExportingPdf(true);
    setPdfStagingRecord(rec);
    try {
      await new Promise(resolve => setTimeout(resolve, 260));
      if (recordPdfRef.current) {
        await downloadElementAsPdf({
          element: recordPdfRef.current,
          fileName: `مسار_خريج_${rec.graduateName}`
        });
      }
    } finally {
      setPdfStagingRecord(null);
      setIsExportingPdf(false);
    }
  };

  return (
    <div className="space-y-5 text-[#2C1D11]" dir="rtl">
      {/* Section Header */}
      {!hideHeaderToolbar && (
        <div className="p-5 rounded-3xl bg-white border border-[#DDD0C0] shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold text-[#8A5832]">
              <GraduationCap className="w-4 h-4 shrink-0" />
              <span>استمارات تحديد مسارات وملاحظات الخريجين (4 مسارات رئيسية)</span>
            </div>
            <h3 className="text-lg font-black text-[#2B180D]">
              تتبع مواءمة مخرجات الدبلوم مع البكالوريوس وسوق العمل والعمل الحر والترقيات الوظيفية
            </h3>
            <p className="text-xs text-[#6B5344]">
              قياس نسبة التوافق ({trackCounts.compatibleRate}%)، رصد أبرز 3 متطلبات مفتقدة في الخطة التدريبية، وتوجيه مقترحات التطوير.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {driveFile && (
              <>
                <a
                  href={driveFile.localUrl}
                  download={driveFile.title}
                  className="px-3.5 py-2.5 rounded-xl bg-[#EBF3EC] hover:bg-[#DCEBDD] border border-[#C5DEC9] text-[#3A5A40] font-bold text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>تحميل النموذج (.docx)</span>
                </a>
                <a
                  href={driveFile.driveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#D8C7B5] text-[#3E2718] font-bold text-xs inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-[#8A5832]" />
                  <span>Drive</span>
                </a>
              </>
            )}

            <button
              type="button"
              onClick={handleDownloadOverviewPdf}
              disabled={isExportingPdf}
              className="px-3.5 py-2.5 rounded-xl bg-[#FAF0E4] hover:bg-[#F2E0CE] border border-[#E0CEBA] text-[#8A5832] font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>{isExportingPdf ? 'جارٍ التصدير...' : 'تصدير PDF'}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                openCreateModal(trackFilter === 'all' ? 'employment_job' : trackFilter)
              }
              className="px-4 py-2.5 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] text-[#FAF7F2] font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer shadow-sm whitespace-nowrap"
            >
              <Plus className="w-4 h-4 text-[#E2B77D]" />
              <span>تسجيل مسار وملاحظات خريج</span>
            </button>
          </div>
        </div>
      )}

      {/* Overview Wrapper for PDF Capture */}
      <div ref={overviewPdfRef} className="space-y-4">
        {/* 4 Track Selector Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        {TRACK_KEYS.map(key => {
          const meta = TRACK_METADATA[key];
          const isSelected = trackFilter === key;
          const TrackIcon =
            key === 'bachelor_continuation'
              ? GraduationCap
              : key === 'employment_job'
              ? Briefcase
              : key === 'self_employment'
              ? Sparkles
              : TrendingUp;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setTrackFilter(isSelected ? 'all' : key)}
              className={`text-right p-4 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                isSelected
                  ? 'bg-[#3E2718] border-[#8A5832] text-[#FAF7F2] shadow-sm'
                  : 'bg-[#FAF7F2] border-[#E0D5C7] hover:border-[#8A5832] text-[#2B180D]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`text-xs font-black ${
                    isSelected ? 'text-[#E2B77D]' : 'text-[#8A5832]'
                  }`}
                >
                  {meta.shortLabel}
                </span>
                <TrackIcon
                  className={`w-4 h-4 ${isSelected ? 'text-[#E2B77D]' : 'text-[#3A5A40]'}`}
                />
              </div>
              <div className="text-2xl font-black tabular-nums">{trackCounts.counts[key]}</div>
              <div
                className={`text-[11px] leading-snug line-clamp-2 ${
                  isSelected ? 'text-[#EAE0D5]' : 'text-[#6B5344]'
                }`}
              >
                {meta.description}
              </div>
            </button>
          );
        })}
        </div>

        {/* Graduate Tracks Recharts Analytics */}
        <GraduateTracksOverviewChart tracks={filteredTracks} />
      </div>

      {/* Search & Filter Row */}
      <div className="flex flex-col md:flex-row items-center gap-3 bg-[#FAF7F2] p-3.5 rounded-2xl border border-[#DDD0C0]">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-[#8A7363] absolute right-3 top-2.5" />
          <input
            type="text"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            placeholder="بحث باسم الخريج، التخصص، جهة العمل، أو المسمى الوظيفي..."
            className="w-full pl-3 pr-9 py-2 bg-white border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
          />
        </div>

        {!scopedDepartmentId && (
          <select
            value={deptFilter}
            onChange={e => setDeptFilter(e.target.value as DepartmentId | 'all')}
            className="py-2 px-3 bg-white border border-[#D8C7B5] rounded-xl text-xs font-bold text-[#2B180D]"
          >
            <option value="all">كافة الأقسام</option>
            {departments.map(d => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        )}

        <select
          value={statusFilter}
          onChange={e =>
            setStatusFilter(
              e.target.value as 'all' | 'موظف' | 'غير موظف' | 'عمل حر' | 'مستمر بالدراسة'
            )
          }
          className="py-2 px-3 bg-white border border-[#D8C7B5] rounded-xl text-xs font-bold text-[#2B180D]"
        >
          <option value="all">جميع حالات التوظيف</option>
          <option value="موظف">موظف</option>
          <option value="مستمر بالدراسة">مستمر بالدراسة (تجسير)</option>
          <option value="عمل حر">عمل حر</option>
          <option value="غير موظف">غير موظف</option>
        </select>

        {trackFilter !== 'all' && (
          <button
            type="button"
            onClick={() => setTrackFilter('all')}
            className="px-3 py-2 rounded-xl bg-white border border-[#D8C7B5] text-xs font-bold text-[#8A5832] cursor-pointer whitespace-nowrap"
          >
            عرض جميع المسارات
          </button>
        )}
      </div>

      {/* Graduate Track Cards */}
      {filteredTracks.length === 0 ? (
        <div className="py-12 text-center bg-white border border-[#DDD0C0] rounded-3xl text-xs text-[#7A6354]">
          <GraduationCap className="w-10 h-10 mx-auto mb-2 text-[#C4B19F]" />
          <p className="font-bold text-sm text-[#2B180D]">لا توجد سجلات خريجين مطابقة للتصفية الحالية</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredTracks.map(rec => {
            const trackInfo = TRACK_METADATA[rec.selectedTrack];
            const deptName =
              departments.find(d => d.id === rec.departmentId)?.name || rec.specialization;
            const matchedCount = rec.alignmentIndicators.filter(i => i.matched).length;

            return (
              <div
                key={rec.id}
                className="bg-white border border-[#DDD0C0] hover:border-[#8A5832] rounded-3xl overflow-hidden flex flex-col justify-between shadow-xs"
              >
                {/* Distinct Visual Identity Banner */}
                <div className="w-full h-24 sm:h-28 overflow-hidden bg-[#161438] border-b border-[#EFE6DC]">
                  <img
                    src={generateEvaluationModelBanner({
                      modelKey: rec.selectedTrack,
                      title: rec.graduateName,
                      subtitle: `${trackInfo.shortLabel} · ${rec.specialization}`,
                      indicatorCode: 'مسارات الخريجين',
                      departmentId: rec.departmentId
                    })}
                    alt={rec.graduateName}
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="font-bold text-[#8A5832]">{trackInfo.label}</span>
                      <div className="flex items-center gap-2 font-black">
                        <span className={rec.trackCompatible ? 'text-[#3A5A40]' : 'text-[#A24838]'}>
                          {rec.trackCompatible ? 'متوافق مع المسار' : 'غير متوافق'}
                        </span>
                        <span className="text-[#C4B19F]">·</span>
                        <span className="text-[#4B3425]">{rec.employmentStatus}</span>
                      </div>
                    </div>

                  <div>
                    <h4 className="font-black text-base text-[#2B180D]">{rec.graduateName}</h4>
                    <div className="text-[11px] text-[#6B5344] mt-0.5">
                      {deptName} · {rec.specialization} · المعدل: <strong>{rec.gpaOrGrade}</strong>
                    </div>
                    {(rec.employerOrEntity || rec.jobTitle) && (
                      <div className="text-[11px] text-[#3A5A40] font-bold mt-0.5">
                        {rec.jobTitle} {rec.employerOrEntity ? `— ${rec.employerOrEntity}` : ''}
                      </div>
                    )}
                  </div>

                  {rec.selectedTrack === 'bachelor_continuation' && rec.bachelorRequirementsStatus && (
                    <div className="p-2.5 rounded-xl bg-[#E8F1F5] border border-[#C4DBE6] text-[11px] text-[#2C4F6B]">
                      استيفاء اشتراطات البكالوريوس: <strong>{rec.bachelorRequirementsStatus}</strong>
                      {rec.bachelorMissingDetails && ` — ${rec.bachelorMissingDetails}`}
                    </div>
                  )}

                  {/* Per-Graduate Recharts Compatibility Bar */}
                  <GraduateRecordChart record={rec} />

                  {/* Interactive Alignment Indicators Checklist */}
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-black text-[#4B3425] flex items-center justify-between">
                      <span>مؤشرات المواءمة والتحقق (اضغط للتبديل)</span>
                      <span className="text-[#8A5832] tabular-nums">
                        {matchedCount} / {rec.alignmentIndicators.length} متحقق
                      </span>
                    </div>
                    <div className="space-y-1">
                      {rec.alignmentIndicators.map((ind, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleToggleIndicatorInCard(rec, idx)}
                          className={`w-full text-right px-2.5 py-1.5 rounded-xl border text-[11px] flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                            ind.matched
                              ? 'bg-[#EBF3EC]/70 border-[#C5DEC9] text-[#2C4A32]'
                              : 'bg-[#FDF0EE]/70 border-[#F2C4BE] text-[#8E3528]'
                          }`}
                        >
                          <span className="flex items-center gap-1.5">
                            <Check className={`w-3.5 h-3.5 shrink-0 ${ind.matched ? 'opacity-100' : 'opacity-30'}`} />
                            <span>{ind.criterion}</span>
                          </span>
                          <span className="font-bold shrink-0">
                            {ind.matched ? 'متوافق' : 'بحاجة لدعم'}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {rec.missingRequirementsTop3 && rec.missingRequirementsTop3.length > 0 && (
                    <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E6DACD] space-y-1 text-[11px]">
                      <div className="font-black text-[#8A5832]">أبرز المتطلبات والمهارات المفتقدة:</div>
                      <ul className="list-disc pr-4 text-[#4B3425] space-y-0.5">
                        {rec.missingRequirementsTop3.map((m, i) => (
                          <li key={i}>{m}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {rec.suggestions && (
                    <div className="text-[11px] text-[#4B3425] bg-[#FAF0E4]/50 px-3 py-2 rounded-xl border border-[#E6DACD]">
                      <strong className="text-[#2B180D]">مقترحات التطوير:</strong> {rec.suggestions}
                    </div>
                  )}
                </div>

                {/* Footer Actions */}
                <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#EFE6DC]">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditModal(rec)}
                      className="px-3 py-1.5 rounded-xl bg-[#FAF0E4] hover:bg-[#F2E0CE] text-[#8A5832] border border-[#E0CEBA] font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>تعديل البيانات</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadRecordPdf(rec)}
                      disabled={isExportingPdf}
                      className="px-3 py-1.5 rounded-xl bg-[#EBF3EC] hover:bg-[#DCEBDD] border border-[#C5DEC9] text-[#2C4A32] font-bold text-xs inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <FileDown className="w-3.5 h-3.5 text-[#3A5A40]" />
                      <span>PDF</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePrintRecord(rec)}
                      className="px-3 py-1.5 rounded-xl bg-[#FAF7F2] hover:bg-[#FAF0E4] border border-[#D8C7B5] text-[#3E2718] font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5 text-[#8A5832]" />
                      <span>طباعة</span>
                    </button>
                  </div>

                  {pendingDeleteId === rec.id ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          deleteGraduateTrack(rec.id);
                          setPendingDeleteId(null);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[#A24838] text-white font-bold text-[11px] cursor-pointer"
                      >
                        تأكيد
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDeleteId(null)}
                        className="px-2.5 py-1 rounded-lg bg-[#EDE3D6] text-[#4B3425] font-bold text-[11px] cursor-pointer"
                      >
                        إلغاء
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setPendingDeleteId(rec.id)}
                      className="p-2 rounded-xl text-[#A24838] hover:bg-[#FDF0EE] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Printable Summary Sheet */}
      {printRecord && (
        <div className="hidden print:block print-course-report-sheet p-5 text-xs" dir="rtl">
          <div className="w-full h-24 rounded-xl overflow-hidden mb-3 border border-[#E6DACD]">
            <img
              src={generateEvaluationModelBanner({
                modelKey: printRecord.selectedTrack,
                title: printRecord.graduateName,
                subtitle: `${TRACK_METADATA[printRecord.selectedTrack].shortLabel} · ${printRecord.specialization}`,
                indicatorCode: 'مسارات الخريجين',
                departmentId: printRecord.departmentId
              })}
              alt={printRecord.graduateName}
              className="w-full h-full object-cover"
            />
          </div>
          <h2 className="text-base font-black border-b-2 border-[#3E2718] pb-2 mb-3">
            استمارة مسارات وملاحظات الخريجين — {TRACK_METADATA[printRecord.selectedTrack].label}
          </h2>
          <p className="mb-2">
            اسم الخريج: <strong>{printRecord.graduateName}</strong> · التخصص: {printRecord.specialization} · المعدل:{' '}
            {printRecord.gpaOrGrade}
          </p>
          <p className="mb-3">
            حالة التوظيف: {printRecord.employmentStatus} · الجهة: {printRecord.employerOrEntity || '—'} · المسمى:{' '}
            {printRecord.jobTitle || '—'}
          </p>
          <div className="mb-3">
            <GraduateRecordChart record={printRecord} disableAnimation />
          </div>
          <table className="w-full border-collapse border border-black mb-3">
            <thead>
              <tr>
                <th className="border border-black p-1.5">المؤشر</th>
                <th className="border border-black p-1.5 text-center">التوافق</th>
              </tr>
            </thead>
            <tbody>
              {printRecord.alignmentIndicators.map((ind, i) => (
                <tr key={i}>
                  <td className="border border-black p-1.5">{ind.criterion}</td>
                  <td className="border border-black p-1.5 text-center">
                    {ind.matched ? 'نعم' : 'لا'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {printRecord.suggestions && <p>المقترحات: {printRecord.suggestions}</p>}
        </div>
      )}

      {/* Offscreen Visible Staging Sheet for Direct PDF Download */}
      {pdfStagingRecord && (
        <div
          ref={recordPdfRef}
          dir="rtl"
          className="fixed -left-[99999px] top-0 w-[960px] bg-white p-6 space-y-4 pointer-events-none text-xs text-[#2B180D]"
        >
          <div className="w-full h-24 rounded-xl overflow-hidden border border-[#E6DACD]">
            <img
              src={generateEvaluationModelBanner({
                modelKey: pdfStagingRecord.selectedTrack,
                title: pdfStagingRecord.graduateName,
                subtitle: `${TRACK_METADATA[pdfStagingRecord.selectedTrack].shortLabel} · ${pdfStagingRecord.specialization}`,
                indicatorCode: 'مسارات الخريجين',
                departmentId: pdfStagingRecord.departmentId
              })}
              alt={pdfStagingRecord.graduateName}
              className="w-full h-full object-cover"
            />
          </div>
          <div className="border-b-2 border-[#3E2718] pb-2">
            <div className="text-[11px] font-bold text-[#8A5832]">
              معهد أجا العالي للتدريب · استمارة مسارات وملاحظات الخريجين
            </div>
            <h2 className="text-base font-black">
              {pdfStagingRecord.graduateName} — {TRACK_METADATA[pdfStagingRecord.selectedTrack].label}
            </h2>
            <p className="text-[11px] text-[#6B5344]">
              التخصص: {pdfStagingRecord.specialization} · المعدل: {pdfStagingRecord.gpaOrGrade} · الحالة: {pdfStagingRecord.employmentStatus}
            </p>
          </div>
          <GraduateRecordChart record={pdfStagingRecord} disableAnimation />
          <table className="w-full border-collapse border border-[#D8C7B5] text-[11px]">
            <thead>
              <tr className="bg-[#FAF7F2]">
                <th className="border border-[#D8C7B5] p-2">معيار المواءمة والتحقق</th>
                <th className="border border-[#D8C7B5] p-2 text-center">الحالة</th>
              </tr>
            </thead>
            <tbody>
              {pdfStagingRecord.alignmentIndicators.map((ind, i) => (
                <tr key={i}>
                  <td className="border border-[#D8C7B5] p-2 font-bold">{ind.criterion}</td>
                  <td className="border border-[#D8C7B5] p-2 text-center font-bold">
                    {ind.matched ? 'متوافق ✓' : 'بحاجة لدعم'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {pdfStagingRecord.suggestions && (
            <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E6DACD]">
              <strong>مقترحات التطوير:</strong> {pdfStagingRecord.suggestions}
            </div>
          )}
        </div>
      )}

      {/* Create / Edit Graduate Track Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#2B180D]/80 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#FAF7F2] border border-[#DDD0C0] rounded-3xl max-w-3xl w-full p-6 shadow-2xl space-y-4 my-6 max-h-[92vh] overflow-y-auto text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-[#E6DACD]">
              <div className="flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-[#8A5832]" />
                <h4 className="font-black text-sm text-[#2B180D]">
                  {editingId ? 'تعديل استمارة مسار وملاحظات الخريج' : 'تسجيل استمارة مسار وملاحظات خريج'}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-[#8A7363] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="w-full h-24 rounded-2xl overflow-hidden border border-[#E0D5C7]">
              <img
                src={generateEvaluationModelBanner({
                  modelKey: gTrack,
                  title: gName || 'استمارة مسار وملاحظات خريج',
                  subtitle: `${TRACK_METADATA[gTrack].shortLabel} · ${gSpec}`,
                  indicatorCode: 'مسارات الخريجين',
                  departmentId: gDeptId
                })}
                alt={TRACK_METADATA[gTrack].shortLabel}
                className="w-full h-full object-cover"
              />
            </div>

            <form onSubmit={handleSaveGraduateTrack} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 bg-white p-4 rounded-2xl border border-[#E0D5C7]">
                <div>
                  <label className="block font-bold mb-1">اسم الخريج *</label>
                  <input
                    type="text"
                    required
                    value={gName}
                    onChange={e => setGName(e.target.value)}
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">القسم *</label>
                  <select
                    value={gDeptId}
                    onChange={e => setGDeptId(e.target.value as DepartmentId)}
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl font-bold"
                  >
                    {departments.map(d => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">المسار المختار *</label>
                  <select
                    value={gTrack}
                    onChange={e => handleTrackSelectionChange(e.target.value as GraduateTrackKey)}
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl font-bold"
                  >
                    {TRACK_KEYS.map(k => (
                      <option key={k} value={k}>
                        {TRACK_METADATA[k].shortLabel}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">التخصص *</label>
                  <input
                    type="text"
                    required
                    value={gSpec}
                    onChange={e => setGSpec(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">المعدل التراكمي</label>
                  <input
                    type="text"
                    value={gGpa}
                    onChange={e => setGGpa(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">الحالة الحالية</label>
                  <select
                    value={gEmpStatus}
                    onChange={e =>
                      setGEmpStatus(
                        e.target.value as 'موظف' | 'غير موظف' | 'عمل حر' | 'مستمر بالدراسة'
                      )
                    }
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl font-bold"
                  >
                    <option value="موظف">موظف</option>
                    <option value="مستمر بالدراسة">مستمر بالدراسة</option>
                    <option value="عمل حر">عمل حر</option>
                    <option value="غير موظف">غير موظف</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">جهة العمل / الجامعة</label>
                  <input
                    type="text"
                    value={gEmployer}
                    onChange={e => setGEmployer(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">المسمى الوظيفي</label>
                  <input
                    type="text"
                    value={gJobTitle}
                    onChange={e => setGJobTitle(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">تاريخ التخرج</label>
                  <input
                    type="date"
                    value={gGradDate}
                    onChange={e => setGGradDate(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl"
                  />
                </div>
              </div>

              {/* Track compatibility + Bachelor specifics */}
              <div className="bg-white p-4 rounded-2xl border border-[#E0D5C7] space-y-3">
                <div className="flex flex-wrap items-center gap-4">
                  <label className="inline-flex items-center gap-2 font-black text-[#2B180D] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={gCompatible}
                      onChange={e => setGCompatible(e.target.checked)}
                    />
                    <span>مؤهل الدبلوم متوافق مع مسار الخريج المحدد</span>
                  </label>
                </div>
                {!gCompatible && (
                  <div>
                    <label className="block font-bold text-[#A24838] mb-1">سبب عدم التوافق</label>
                    <input
                      type="text"
                      value={gIncompatReason}
                      onChange={e => setGIncompatReason(e.target.value)}
                      className="w-full px-3 py-2 bg-[#FDF0EE] border border-[#F2C4BE] rounded-xl"
                    />
                  </div>
                )}

                {gTrack === 'bachelor_continuation' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#EFE6DC]">
                    <div>
                      <label className="block font-bold mb-1">استيفاء اشتراطات البكالوريوس</label>
                      <select
                        value={gBachelorStatus}
                        onChange={e =>
                          setGBachelorStatus(
                            e.target.value as
                              | 'مستوفية للاشتراطات'
                              | 'غير مستوفية'
                              | 'يوجد بعض النواقص'
                          )
                        }
                        className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl font-bold"
                      >
                        <option value="مستوفية للاشتراطات">مستوفية للاشتراطات</option>
                        <option value="يوجد بعض النواقص">يوجد بعض النواقص</option>
                        <option value="غير مستوفية">غير مستوفية</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-bold mb-1">تفاصيل اشتراطات التجسير</label>
                      <input
                        type="text"
                        value={gBachelorDetails}
                        onChange={e => setGBachelorDetails(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl"
                      />
                    </div>
                  </div>
                )}

                {/* Indicators Checkboxes */}
                <div className="space-y-1.5 pt-2 border-t border-[#EFE6DC]">
                  <div className="font-black text-[#2B180D]">مؤشرات تحقق المسار</div>
                  {gIndicators.map((ind, idx) => (
                    <label
                      key={idx}
                      className="flex items-center gap-2 p-2 rounded-xl bg-[#FAF7F2] border border-[#E6DACD] cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={ind.matched}
                        onChange={e =>
                          setGIndicators(prev =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, matched: e.target.checked } : item
                            )
                          )
                        }
                      />
                      <span className="font-semibold text-[#2B180D]">{ind.criterion}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-white p-4 rounded-2xl border border-[#E0D5C7]">
                <div>
                  <label className="block font-bold mb-1">
                    أبرز 3 متطلبات مفتقدة في الخطة (سطر لكل متطلب)
                  </label>
                  <textarea
                    rows={3}
                    value={gMissingText}
                    onChange={e => setGMissingText(e.target.value)}
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">المقترحات التطويرية للخريج</label>
                  <textarea
                    rows={3}
                    value={gSuggestions}
                    onChange={e => setGSuggestions(e.target.value)}
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-[#3E2718] text-[#FAF7F2] font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-4 h-4 text-[#E2B77D]" />
                  <span>{editingId ? 'حفظ التعديلات' : 'اعتماد وحفظ استمارة الخريج'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-[#EDE3D6] text-[#4B3425] font-bold text-xs cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
