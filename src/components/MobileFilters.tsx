import React, { useEffect, useRef, useState } from 'react';
import { SlidersHorizontal, X } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { posts } from '../data';
import { emptyFilters, filterPosts, type PostFilters } from '../lib/postFilters';
import { cn } from '../lib/utils';

interface Props {
  filters: PostFilters;
  categories: string[];
  years: string[];
  tags: string[];
  count: number;
  onApply: (filters: PostFilters) => void;
}

export function MobileFilters(props: Props) {
  const { categories, filters, count, onApply } = props;
  const zh = useLanguage().language === 'zh';
  const [open, setOpen] = useState(false);
  const active = [filters.query.trim(), filters.category, filters.year, filters.month, ...filters.tags].filter(Boolean).length;
  const rail = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const list = rail.current;
    const chosen = list?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]');
    if (list && chosen) {
      list.scrollLeft = filters.category ? chosen.offsetLeft - (list.clientWidth - chosen.offsetWidth) / 2 : 0;
    }
  }, [filters.category]);

  return (
    <>
      <div className="flex items-center justify-between gap-2 pt-[15px] pb-2">
        <h2 className="text-[22px] font-bold tracking-tight">
          {active ? (zh ? '筛选结果' : 'Results') : (zh ? '最新文章' : 'Latest posts')}
          <span className="ml-2 text-sm font-medium text-neutral-500 dark:text-neutral-400" aria-live="polite">{count}</span>
        </h2>
        <button className="flex min-h-12 items-center gap-2 px-1 text-sm font-medium" aria-haspopup="dialog"
          onClick={() => setOpen(true)}>
          <SlidersHorizontal size={17} />{zh ? '筛选' : 'Filters'}{active > 0 && ' · ' + active}
        </button>
      </div>
      <div ref={rail} role="group" aria-label={zh ? '文章分类' : 'Categories'}
        className="hide-scrollbar relative -mx-5 flex gap-2 overflow-x-auto px-5 pb-1">
        {[null, ...categories].map(cat => (
          <button key={cat ?? ''} aria-pressed={filters.category === cat} className="h-12 shrink-0 text-sm"
            onClick={() => onApply({ ...filters, category: cat })}>
            <span className={cn('rounded-full px-4 py-2', filters.category === cat
              ? 'bg-neutral-900 font-semibold text-white dark:bg-white dark:text-black'
              : 'bg-neutral-200/70 dark:bg-neutral-800')}>
              {cat ?? (zh ? '全部' : 'All')}
            </span>
          </button>
        ))}
      </div>
      {open && <FilterSheet {...props} onClose={() => setOpen(false)} />}
    </>
  );
}

function FilterSheet({ filters, years, categories, tags, onApply, onClose }: Props & { onClose: () => void }) {
  const zh = useLanguage().language === 'zh';
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState(filters);
  const count = filterPosts(posts, draft).length;
  const months = [...new Set(posts.filter(p => p.date.startsWith(draft.year ?? '')).map(p => p.date.slice(5, 7)))].sort();
  const field = 'mt-1 block w-full rounded-xl bg-neutral-100 p-3 text-base text-neutral-900 dark:bg-neutral-800 dark:text-neutral-100';

  useEffect(() => {
    const sheet = dialog.current!;
    const overflow = document.body.style.overflow;
    sheet.showModal();
    document.body.style.overflow = 'hidden';
    return () => {
      sheet.close();
      document.body.style.overflow = overflow;
    };
  }, []);

  return (
    <dialog ref={dialog} aria-labelledby="filter-title" onCancel={onClose}
      onClick={event => {
        if (event.target === event.currentTarget && event.clientY < event.currentTarget.getBoundingClientRect().top) onClose();
      }}
      className="fixed inset-x-0 top-auto bottom-0 mx-auto max-h-[90dvh] w-full max-w-lg overflow-auto overscroll-contain rounded-t-3xl bg-white px-5 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-inherit backdrop:bg-black/50 backdrop:backdrop-blur-sm dark:bg-neutral-950">
      <form className="space-y-4" onSubmit={event => { event.preventDefault(); onClose(); onApply(draft); }}>
        <div className="flex items-center justify-between">
          <h2 id="filter-title" className="text-xl font-bold">{zh ? '筛选文章' : 'Filter posts'}</h2>
          <button type="button" className="grid size-12 place-items-center" aria-label={zh ? '关闭' : 'Close'} onClick={onClose}><X size={20} /></button>
        </div>
        {draft.query && <button type="button" className="flex min-h-11 max-w-full items-center gap-2 text-sm"
          onClick={() => setDraft({ ...draft, query: '' })}>
          <span className="truncate">{draft.query}</span><X size={15} />
        </button>}
        <div className="flex gap-3">
          <label className="flex-1 text-sm">{zh ? '年份' : 'Year'}
            <select className={field} value={draft.year ?? ''} onChange={e => setDraft({ ...draft, year: e.target.value || null, month: null })}>
              <option value="">{zh ? '不限' : 'Any'}</option>
              {years.map(year => <option key={year}>{year}</option>)}
            </select>
          </label>
          {draft.year && <label className="flex-1 text-sm">{zh ? '月份' : 'Month'}
            <select className={field} value={draft.month ?? ''} onChange={e => setDraft({ ...draft, month: e.target.value || null })}>
              <option value="">{zh ? '不限' : 'Any'}</option>
              {months.map(month => <option key={month}>{month}</option>)}
            </select>
          </label>}
        </div>
        <label className="block text-sm">{zh ? '分类' : 'Category'}
          <select className={field} value={draft.category ?? ''} onChange={e => setDraft({ ...draft, category: e.target.value || null })}>
            <option value="">{zh ? '不限' : 'Any'}</option>
            {categories.map(category => <option key={category}>{category}</option>)}
          </select>
        </label>
        <label className="block text-sm">{zh ? '标签' : 'Tags'}
          <select className={field} value="" onChange={e => setDraft({ ...draft, tags: [...draft.tags, e.target.value] })}>
            <option value="" disabled>{zh ? '添加标签' : 'Add a tag'}</option>
            {tags.filter(tag => !draft.tags.includes(tag)).map(tag => <option key={tag}>{tag}</option>)}
          </select>
        </label>
        {draft.tags.length > 0 && <div className="flex flex-wrap gap-2">
          {draft.tags.map(tag => (
            <button type="button" key={tag} className="flex min-h-11 items-center gap-2 rounded-full border px-3 text-sm"
              onClick={() => setDraft({ ...draft, tags: draft.tags.filter(t => t !== tag) })}>{tag}<X size={14} /></button>
          ))}
        </div>}
        <div className="flex gap-3 pt-2">
          <button type="button" className="min-h-12 flex-1 rounded-full bg-neutral-100 dark:bg-neutral-800" onClick={() => setDraft(emptyFilters)}>
            {zh ? '清空条件' : 'Reset'}
          </button>
          <button className="min-h-12 flex-[2] rounded-full bg-neutral-900 font-semibold text-white dark:bg-white dark:text-black">
            {zh ? `查看 ${count} 篇文章` : `Show ${count} posts`}
          </button>
        </div>
      </form>
    </dialog>
  );
}
