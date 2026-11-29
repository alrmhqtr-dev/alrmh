import { useState } from 'react';
import { ArrowLeft, Printer } from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, errorMessage } from './lib/api';
import { useAuth } from './lib/auth';
import { MEASURE_FIELDS, date, measureLabel } from './lib/format';
import { L, t } from './lib/i18n';
import { Field, Input, PageHead, Select, TextArea, confirmSave, openPrint, useToast } from './ui';
import { MEASURE_PRINT_KEY } from './print/cart';
import { ThobePreview } from './thobe-preview';
import { StyleRemarks, cleanNotes, drawnStyles, type StyleNotes, type StyleOptions } from './thobe-options';

export type Measurement = Record<(typeof MEASURE_FIELDS)[number][0], number> & { id?: string; taken_at: string; tailor_name: string; remarks: string | null; method?: string };

/** Only the remarks written against a collar, cuff or detail ("collar:<id>", "cuff:<id>", "detail:<id>"). */
export const styleNotesOf = (n: Record<string, string> | null | undefined): StyleNotes => Object.fromEntries(Object.entries(n ?? {}).filter(([k]) => k.includes(':')));
/** The remarks compared as saved (blank ones left out, keys in order). */
const notesKey = (n: Record<string, string> | null | undefined) => JSON.stringify(Object.entries(cleanNotes(styleNotesOf(n)) ?? {}).sort(([a], [b]) => a.localeCompare(b)));

/**
 * The Measurements page, the one place measurements are shown, recorded and changed: the seven
 * measurements and the notes, the preview marked as they're typed, and every collar, cuff and detail
 * with its own remarks box. Records new measurements pre-filled from the last ones; with `edit`,
 * corrects that saved measurement instead (asks before saving; the date it was taken stays).
 * The collar, cuff and detail remarks are saved for the person with the same Save button.
 */
export function MeasureScreen({
  memberId,
  memberName,
  previous,
  edit,
  styles,
  styleOptions,
  onlyIfChanged,
  backLabel,
  onClose,
  onSaved,
}: {
  memberId: string;
  memberName: string;
  previous?: Measurement | null;
  edit?: Measurement & { id: string };
  /** The person's collar, cuff and detail remarks to start from. */
  styles?: Record<string, string> | null;
  /** The collars, cuffs and details, when the page that opens this already has them (the counter). */
  styleOptions?: StyleOptions;
  /** At the counter: measurements left as they are don't become a new record. */
  onlyIfChanged?: boolean;
  backLabel?: string;
  onClose: () => void;
  onSaved?: () => void;
}) {
  previous = edit ?? previous;
  const { staff } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();
  const branches = useQuery({ queryKey: ['branches'], queryFn: () => api<{ id: string; name_en: string; name_ar: string }[]>('/branches') });
  const loaded = useQuery({ queryKey: ['pos-items'], queryFn: () => api<StyleOptions>('/pos/items'), enabled: !styleOptions });
  const options = { data: styleOptions ?? loaded.data };
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(MEASURE_FIELDS.map(([k]) => [k, previous ? String(Number(previous[k])) : ''])));
  const [tailor, setTailor] = useState(edit?.tailor_name ?? staff?.name ?? '');
  const [method, setMethod] = useState<'branch' | 'home'>('branch');
  const [branchId, setBranchId] = useState<string>(staff?.branch_id ?? '');
  const [remarks, setRemarks] = useState(previous?.remarks ?? '');
  const [notes, setNotes] = useState<StyleNotes>(() => styleNotesOf(styles));
  const [busy, setBusy] = useState(false);

  const complete = MEASURE_FIELDS.every(([k]) => String(values[k] ?? '').trim() !== '' && Number.isFinite(Number(values[k])) && Number(values[k]) >= 0);
  const measChanged =
    !previous ||
    MEASURE_FIELDS.some(([k]) => Number(values[k]) !== Number(previous![k])) ||
    (remarks.trim() || null) !== (previous.remarks ?? null) ||
    (Boolean(edit) && tailor.trim() !== (edit!.tailor_name ?? ''));
  const notesChanged = notesKey(notes) !== notesKey(styles);
  // New measurements are a new record; a correction, or measurements opened at the counter, only when something changed.
  const writeMeas = edit || onlyIfChanged ? measChanged : true;
  const nothing = !writeMeas && !notesChanged;
  const drawn = options.data ? drawnStyles(options.data, notes) : { collar: undefined, cuff: undefined, pocket: false };

  const save = async () => {
    if (nothing) return onClose();
    if (edit && writeMeas && !(await confirmSave({ message: t(`Replace ${memberName}'s saved measurements with these?`, `استبدال مقاسات ${memberName} المحفوظة بهذه؟`) }))) return;
    setBusy(true);
    try {
      const body = { ...Object.fromEntries(MEASURE_FIELDS.map(([k]) => [k, Number(values[k])])), tailorName: tailor, remarks: remarks.trim() || null };
      if (writeMeas) {
        if (edit) await api(`/measurements/${edit.id}`, { method: 'PATCH', body });
        else await api(`/members/${memberId}/measurements`, { body: { ...body, method, branchId: method === 'branch' ? branchId || branches.data?.[0]?.id : null } });
      }
      if (notesChanged) await api(`/members/${memberId}/styles`, { body: { styleNotes: cleanNotes(notes) ?? {} } });
      toast(
        !writeMeas
          ? t('Collar, cuff and details remarks saved.', 'حُفظت ملاحظات الياقة والكبك والتفاصيل.')
          : edit
            ? t(`${memberName}'s measurements were corrected.`, `تم تصحيح مقاسات ${memberName}.`)
            : t(`Measurements saved for ${memberName}. The customer can see them in the app.`, `حُفظت مقاسات ${memberName} ويمكن للعميل رؤيتها في التطبيق.`),
      );
      await qc.invalidateQueries();
      onSaved?.();
      onClose();
    } catch (e) {
      toast(errorMessage(e), 'error');
      setBusy(false);
    }
  };
  const title = `${edit ? t('Edit measurements', 'تعديل المقاسات') : previous ? t('Measurements', 'المقاسات') : t('Record measurements', 'تسجيل المقاسات')} · ${memberName}`;
  // Prints the A4 measurements sheet with the values and remarks as they are on screen, saved or not.
  const print = () => {
    try {
      localStorage.setItem(MEASURE_PRINT_KEY, JSON.stringify({
        memberId,
        ...Object.fromEntries(MEASURE_FIELDS.map(([k]) => [k, values[k] === '' ? null : Number(values[k])])),
        tailor_name: tailor || null,
        remarks: remarks.trim() || null,
        taken_at: previous?.taken_at ?? new Date().toISOString(),
        styles: cleanNotes(notes) ?? {},
      }));
    } catch { /* private mode: the sheet falls back to the saved measurements */ }
    openPrint(`measure/${memberId}?typed=1`);
  };
  return (
    <div className="stack lg measure-page" aria-label={title} data-testid="measure-screen">
      <PageHead title={title}>
        <button className="btn secondary" data-testid="measure-print" onClick={print}><Printer size={16} /> {t('Print', 'طباعة')}</button>
        <button className="btn ghost" data-testid="measure-back" onClick={onClose}><ArrowLeft size={16} className="flip-rtl" /> {backLabel ?? t('Back', 'رجوع')}</button>
      </PageHead>
      <div className="thobe-desk">
        <div className="card pad stack">
          <h2>{t('Measurements (cm)', 'المقاسات (سم)')}</h2>
          {edit ? (
            <div className="note">{t('Correcting the measurements taken on', 'تصحيح المقاسات المأخوذة في')} {date(edit.taken_at)}.</div>
          ) : previous ? (
            <div className="note" data-testid="measure-taken">{t('Taken', 'أُخذت')} {date(previous.taken_at)}{previous.tailor_name ? ` · ${previous.tailor_name}` : ''}. {t('Change only what has changed.', 'غيّر ما تغيّر فقط.')}</div>
          ) : null}
          <div className="measure-grid">
            {MEASURE_FIELDS.map(([k], i) => (
              <Field key={k} label={measureLabel(k)}>
                <Input data-testid={`m-${k}`} autoFocus={i === 0 && !previous} type="number" inputMode="decimal" step="any" min={0} value={values[k]} onChange={(e) => setValues((v) => ({ ...v, [k]: e.target.value }))} />
              </Field>
            ))}
          </div>
          <div className="grid k3">
            <Field label={t('Tailor', 'الخياط')}>
              <Input value={tailor} onChange={(e) => setTailor(e.target.value)} />
            </Field>
            {edit ? null : <>
              <Field label={t('Where', 'المكان')}>
                <Select value={method} onChange={(e) => setMethod(e.target.value as 'branch' | 'home')}>
                  <option value="branch">{t('At the branch', 'في الفرع')}</option>
                  <option value="home">{t('Home visit', 'زيارة منزلية')}</option>
                </Select>
              </Field>
              {method === 'branch' ? (
                <Field label={t('Branch', 'الفرع')}>
                  <Select value={branchId} onChange={(e) => setBranchId(e.target.value)}>
                    {(branches.data ?? []).map((b) => (
                      <option key={b.id} value={b.id}>{L(b)}</option>
                    ))}
                  </Select>
                </Field>
              ) : <div />}
            </>}
          </div>
          <label className="notes-box" data-testid="measure-notes">
            <span className="notes-box-label">{t('Notes', 'ملاحظات')}</span>
            <TextArea className="input notes" value={remarks} maxLength={300} onChange={(e) => setRemarks(e.target.value)} placeholder={t('e.g. Prefers a looser fit around the chest', 'مثال: يفضّل قصة أوسع عند الصدر')} />
            <span className="small muted">{t('Shown to the customer and on the tailor sheet.', 'تظهر للعميل وفي ورقة الخياط.')}</span>
          </label>
          <div className="row" style={{ justifyContent: 'flex-end', gap: 8 }}>
            <button className="btn secondary" data-testid="measure-cancel" onClick={onClose}>{t('Cancel', 'إلغاء')}</button>
            {nothing ? (
              <button className="btn" data-testid="measure-done" onClick={onClose}>{t('Done', 'تم')}</button>
            ) : (
              <button className="btn" data-testid="measure-save" disabled={busy || (Boolean(writeMeas) && !complete)} onClick={save}>
                {!writeMeas ? t('Save', 'حفظ') : edit ? t('Save changes', 'حفظ التعديلات') : t('Save measurements', 'حفظ المقاسات')}
              </button>
            )}
          </div>
        </div>
        {/* Like the print: the preview, then every collar, cuff and detail with its own remarks under it. */}
        <aside className="thobe-desk-preview stack">
          <ThobePreview m={values} collar={drawn.collar} cuff={drawn.cuff} pocket={drawn.pocket} />
          {options.data ? (
            <div className="card pad stack" data-testid="measure-styles">
              <h2>{t('Collar, cuff and details', 'الياقة والكبك والتفاصيل')}</h2>
              <StyleRemarks options={options.data} notes={notes} onChange={(k, v) => setNotes((n) => ({ ...n, [k]: v }))} columns />
            </div>
          ) : null}
        </aside>
      </div>
    </div>
  );
}

/** Measurements always open on the Measurements page, in a tab of their own; it closes itself once they're saved. */
export function openMeasure(memberId: string, edit = false) {
  window.open(`/measure/${memberId}${edit ? '?edit=1' : ''}`, '_blank');
}
