import { useState } from 'react';
import { Minus, Plus, Search, Shirt, X } from 'lucide-react';
import { mediaUrl } from './lib/api';
import { money, num } from './lib/format';
import { L, t } from './lib/i18n';
import { Field, TextArea } from './ui';

export type Style = { id: string; name_en: string; name_ar: string; image_url?: string | null };
export type Cloth = { id: string; name_en: string; name_ar: string; price: number; metres_per_thobe: number; stock?: number | null; sku?: string | null };

/** Cloth lengths: 0.5 to 20 m, to the centimetre; the buttons move half a metre. */
export const METRE_STEP = 0.5;
export const MIN_METRES = 0.5;
export const MAX_METRES = 20;
export const roundMetres = (m: number) => Math.round(m * 100) / 100;
export const validMetres = (v: string | number) => {
  const m = Number(v);
  return Number.isFinite(m) && m >= MIN_METRES && m <= MAX_METRES && roundMetres(m) === m;
};
/** One thobe: metres × the cloth's price per metre. */
export const thobePrice = (cloth: Cloth | undefined, metres: string | number) => (cloth && validMetres(metres) ? Math.round(cloth.price * Number(metres) * 100) / 100 : 0);

/** Collars or cuffs as pictures to tap. A style without a picture shows its name on a plain tile. */
export function StylePicker({ label, items, value, onChange, testid }: { label: string; items: Style[]; value: string; onChange: (id: string) => void; testid: string }) {
  return (
    <Field label={label}>
      <div className="style-grid" role="radiogroup" aria-label={label}>
        {items.map((s) => (
          <button
            key={s.id}
            type="button"
            role="radio"
            aria-checked={value === s.id}
            className={`style-tile ${value === s.id ? 'on' : ''}`}
            data-testid={`${testid}-${s.id}`}
            onClick={() => onChange(s.id)}
          >
            {s.image_url ? <img src={mediaUrl(s.image_url)} alt="" /> : <span className="ph"><Shirt size={26} strokeWidth={1.4} /></span>}
            <span className="small">{L(s)}</span>
          </button>
        ))}
      </div>
    </Field>
  );
}

/** Metres of cloth for one thobe: − and + move 0.5 m, or type the length (two decimals). */
export function MetresInput({ value, onChange, testid, label }: { value: string; onChange: (v: string) => void; testid: string; label?: string }) {
  const n = Number(value) || 0;
  const step = (d: number) => onChange(roundMetres(Math.min(MAX_METRES, Math.max(MIN_METRES, n + d))).toFixed(2));
  const ok = validMetres(value);
  return (
    <Field label={label ?? t('Cloth length (m)', 'طول القماش (م)')} error={value !== '' && !ok ? t('0.5 to 20 m, up to 2 decimals.', 'من 0.5 إلى 20 م، حتى رقمين عشريين.') : null}>
      <div className="metres">
        <button type="button" className="btn sm secondary" aria-label={t('Half a metre less', 'نصف متر أقل')} data-testid={`${testid}-less`} onClick={() => step(-METRE_STEP)} disabled={n <= MIN_METRES}><Minus size={14} /></button>
        <input
          className="input num"
          dir="ltr"
          data-testid={testid}
          type="number"
          inputMode="decimal"
          step="0.01"
          min={MIN_METRES}
          max={MAX_METRES}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={() => validMetres(value) && onChange(Number(value).toFixed(2))}
          aria-label={label ?? t('Cloth length in metres', 'طول القماش بالمتر')}
        />
        <button type="button" className="btn sm secondary" aria-label={t('Half a metre more', 'نصف متر أكثر')} data-testid={`${testid}-more`} onClick={() => step(METRE_STEP)} disabled={n >= MAX_METRES}><Plus size={14} /></button>
      </div>
    </Field>
  );
}

/** Cloth names compared without case, Arabic letter forms or spaces, so "japanese", "Japanese Cotton" and "قطن ياباني" all find it. */
const fold = (v: string) =>
  v
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[\u064B-\u0652]/g, '')
    .replace(/\s+/g, '');

const clothLabel = (f: Cloth) => `${L(f)} · ${money(f.price)}/${t('m', 'م')}${f.stock != null ? ` · ${num(f.stock)} ${t('m in stock', 'م في المخزون')}` : ''}`;

/**
 * The cloth list, with a search icon in front of it. The icon swaps the list for a search field of the
 * same size, with the matches under it (English or Arabic name, or the code); Enter or a click picks one,
 * Esc goes back to the list.
 */
export function ClothSelect({ cloths, value, onChange, testid }: { cloths: Cloth[]; value: string; onChange: (c: Cloth | undefined) => void; testid: string }) {
  const [searching, setSearching] = useState(false);
  const [q, setQ] = useState('');
  const needle = fold(q);
  const found = needle ? cloths.filter((c) => fold(`${c.name_en} ${c.name_ar} ${c.sku ?? ''}`).includes(needle)) : cloths;
  const close = () => { setSearching(false); setQ(''); };
  const pick = (c: Cloth) => { onChange(c); close(); };
  return (
    <Field label={t('Cloth', 'القماش')}>
      <div className="cloth-pick">
        <button
          type="button"
          className={`btn secondary icon-btn cloth-find ${searching ? 'on' : ''}`}
          data-testid={`${testid}-find`}
          aria-label={searching ? t('Back to the cloth list', 'العودة إلى قائمة الأقمشة') : t('Search cloth', 'ابحث عن القماش')}
          title={searching ? t('Back to the cloth list', 'العودة إلى قائمة الأقمشة') : t('Search cloth', 'ابحث عن القماش')}
          aria-expanded={searching}
          onClick={() => (searching ? close() : setSearching(true))}
        >
          {searching ? <X size={16} /> : <Search size={16} />}
        </button>
        {searching ? (
          <div className="cloth-find-box">
            <input
              className="input"
              type="search"
              autoFocus
              data-testid={`${testid}-search`}
              aria-label={t('Search cloth', 'ابحث عن القماش')}
              placeholder={t('Name or code', 'الاسم أو الرمز')}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') { e.preventDefault(); close(); }
                if (e.key === 'Enter' && found.length) { e.preventDefault(); pick(found[0]); }
              }}
            />
            <ul className="cloth-hits" role="listbox" aria-label={t('Cloths found', 'الأقمشة الموجودة')} data-testid={`${testid}-hits`}>
              {found.length ? found.slice(0, 30).map((c) => (
                <li key={c.id} role="option" aria-selected={c.id === value}>
                  <button type="button" data-testid={`${testid}-hit-${c.id}`} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(c)}>{clothLabel(c)}</button>
                </li>
              )) : <li className="cloth-none" data-testid={`${testid}-none`}>{t('No cloth matches that search.', 'لا يوجد قماش بهذا الاسم.')}</li>}
            </ul>
          </div>
        ) : (
          <select className="input" data-testid={testid} aria-label={t('Cloth', 'القماش')} value={value} onChange={(e) => onChange(cloths.find((c) => c.id === e.target.value))}>
            <option value="">{t('Choose…', 'اختر…')}</option>
            {cloths.map((f) => <option key={f.id} value={f.id}>{clothLabel(f)}</option>)}
          </select>
        )}
      </div>
    </Field>
  );
}

/** A style chosen by picture, with a remarks box for the tailor about it. */
export function StyleWithNote({ label, items, value, onChange, testid, note, onNote }: { label: string; items: Style[]; value: string; onChange: (id: string) => void; testid: string; note: string; onNote: (v: string) => void }) {
  return (
    <div className="style-with-note">
      <StylePicker label={label} items={items} value={value} onChange={onChange} testid={testid} />
      <TextArea
        className="input"
        rows={2}
        maxLength={300}
        data-testid={`${testid}-note`}
        aria-label={t(`${label} remarks`, `ملاحظات ${label}`)}
        placeholder={t(`${label} remarks`, `ملاحظات ${label}`)}
        value={note}
        onChange={(e) => onNote(e.target.value)}
      />
    </div>
  );
}

/** Every option a thobe can be written up with: collars, cuffs and the other details. */
export type StyleOptions = { collars: Style[]; cuffs: Style[]; details: Style[] };
export type StyleNotes = Record<string, string>;

/** The options as groups, each option keyed "collar:<id>", "cuff:<id>" or "detail:<id>". */
export const styleGroups = (o: StyleOptions) =>
  [
    { kind: 'collar', label: t('Collar', 'الياقة'), tone: 'collar', items: o.collars },
    { kind: 'cuff', label: t('Cuff', 'الكبك'), tone: 'cuff', items: o.cuffs },
    { kind: 'detail', label: t('Details', 'تفاصيل'), tone: 'detail', items: o.details },
  ].filter((g) => g.items.length);

/** The remarks with the empty ones left out, or null when there are none. */
export const cleanNotes = (n: StyleNotes): StyleNotes | null => {
  const out = Object.fromEntries(Object.entries(n).map(([k, v]) => [k, v.trim()]).filter(([, v]) => v));
  return Object.keys(out).length ? out : null;
};

/** For the drawing: the first collar and cuff with remarks, and the chest pocket when it has remarks. */
export function drawnStyles(o: StyleOptions, n: StyleNotes | null | undefined) {
  const has = (k: string) => Boolean(n?.[k]?.trim());
  return {
    collar: o.collars.find((c) => has(`collar:${c.id}`)),
    cuff: o.cuffs.find((c) => has(`cuff:${c.id}`)),
    pocket: has('detail:pocket'),
  };
}

/**
 * Every collar, cuff and detail listed with its picture and a remarks box in front, as on the tailor's sheet.
 * Nothing is chosen: staff write against the ones that apply.
 */
export function StyleRemarks({ options, notes, onChange, columns }: { options: StyleOptions; notes: StyleNotes; onChange: (key: string, v: string) => void; columns?: boolean }) {
  return (
    <div className={`style-remarks${columns ? ' cols' : ''}`} data-testid="thobe-styles">
      {styleGroups(options).map((g) => (
        <div key={g.kind} className={`style-group ${g.tone}`} role="group" aria-label={g.label}>
          {g.items.map((s) => {
            const k = `${g.kind}:${s.id}`;
            return (
              <div key={k} className="style-remark">
                <div className="style-remark-pic" title={L(s)}>
                  {s.image_url ? <img src={mediaUrl(s.image_url)} alt="" /> : null}
                  <span className="small">{L(s)}</span>
                </div>
                <TextArea
                  className="input"
                  rows={2}
                  maxLength={300}
                  data-testid={`style-note-${g.kind}-${s.id}`}
                  aria-label={`${L(s)} – ${t('remarks', 'ملاحظات')}`}
                  value={notes[k] ?? ''}
                  onChange={(e) => onChange(k, e.target.value)}
                />
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
