import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { Camera, ChevronLeft, ChevronDown, ChevronRight, BookOpen, X } from 'lucide-react';
import { posts } from '../data';
import { siteConfig } from '../siteConfig';
import { useSearch } from '../contexts/SearchContext';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useLanguage } from '../contexts/LanguageContext';
import { cn } from '../lib/utils';
import { useCompactLayout } from '../hooks/useCompactLayout';
import { MobileFilters } from '../components/MobileFilters';
import { filterPosts } from '../lib/postFilters';
import { ImageLightbox } from '../App';

function HomeHero() {
  const { language } = useLanguage();
  const { title, subtitle, location } = siteConfig.home[language];
  const photos = siteConfig.home.profileImages;
  const [loaded, setLoaded] = useState<string[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  // Keep the configured order, even when a slow image arrives after the others.
  const slides = photos.filter(src => loaded.includes(src));
  const current = selected ?? slides[0];
  const index = slides.indexOf(current);
  const next = slides[index + 1] ?? slides[0];
  const previous = slides[index - 1] ?? slides[slides.length - 1];

  React.useEffect(() => {
    if (!next || next === current || lightboxOpen) return;
    const timer = window.setTimeout(() => setSelected(next), 5000);
    return () => window.clearTimeout(timer);
  }, [current, next, lightboxOpen]);

  return (
    <>
      <section className="relative isolate flex items-center justify-between gap-2.5 overflow-hidden border-b border-neutral-200 dark:border-neutral-800 max-lg:-mx-5 max-lg:px-5 max-lg:pt-[22px] max-lg:pb-6 lg:min-h-[324px] lg:rounded-[3rem] lg:border-2 lg:bg-white lg:shadow-sm lg:dark:bg-[#0d0d0d]">
        <div className="relative z-10 min-w-0 space-y-2.5 lg:w-[72%] lg:space-y-6 lg:p-16">
          <h1 lang={language} className={cn(
            'text-[clamp(1.5rem,7.25vw,2.125rem)] font-bold leading-[1.22] tracking-tighter lg:text-[min(6.5vw,4.5rem)] lg:leading-none',
            language === 'zh' ? 'max-lg:max-w-[5em]' : 'text-balance max-lg:break-words'
          )}>
            {title}
          </h1>
          <p className="text-neutral-600 dark:text-neutral-400">
            <span className="flex items-center gap-1.5 text-xs tracking-wider lg:hidden"><Camera size={14} />{location}</span>
            <span className="hidden text-[10px] font-bold uppercase tracking-[0.4em] lg:block">{subtitle}</span>
          </p>
        </div>
        <div className="relative h-[min(29vw,10.5rem)] w-[min(30vw,11rem)] shrink-0 overflow-hidden rounded-[19px] lg:absolute lg:inset-y-0 lg:right-0 lg:h-auto lg:w-2/3 lg:rounded-none">
          <button
            type="button"
            aria-label={language === 'zh' ? '放大查看照片' : 'Enlarge photo'}
            disabled={!current}
            onClick={() => {
              setSelected(current);
              setLightboxOpen(true);
            }}
            className="home-photo absolute inset-0 cursor-zoom-in grayscale transition-[filter] duration-500 hover:grayscale-0 focus-visible:grayscale-0 dark:brightness-90"
          >
            {photos.map(src => (
              <img
                key={src}
                src={src}
                alt=""
                onLoad={() => setLoaded(prev => [...prev, src])}
                className={cn(
                  'absolute inset-0 size-full object-cover object-[50%_55%] transition-opacity duration-700 motion-reduce:transition-none',
                  current === src ? 'opacity-100' : 'opacity-0'
                )}
              />
            ))}
          </button>
          {slides.length > 1 && (
            <div className="absolute bottom-6 right-10 hidden rounded-full bg-black/35 px-1 lg:flex">
              {slides.map((src, i) => (
                <button key={src} type="button" className="grid size-7 place-items-center rounded-full"
                  aria-label={language === 'zh' ? `切换到第 ${i + 1} 张照片` : `Go to image ${i + 1}`}
                  aria-pressed={src === current} onClick={() => setSelected(src)}>
                  <span className={cn('h-1.5 rounded-full transition-all', src === current ? 'w-4 bg-white' : 'w-1.5 bg-white/60')} />
                </button>
              ))}
            </div>
          )}
        </div>
      </section>
      <AnimatePresence>
        {lightboxOpen && current && (
          <ImageLightbox
            src={current}
            alt={language === 'zh' ? `照片 ${index + 1}` : `Photo ${index + 1}`}
            onClose={() => setLightboxOpen(false)}
            onPrev={slides.length > 1 ? () => setSelected(previous) : undefined}
            onNext={slides.length > 1 ? () => setSelected(next) : undefined}
          />
        )}
      </AnimatePresence>
    </>
  );
}

export const Home = () => {
  const compact = useCompactLayout();
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [selectedYear, setSelectedYear] = useState<string | null>(null);
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null);
  const { searchQuery, setSearchQuery } = useSearch();
  const { language } = useLanguage();
  const ui = siteConfig.ui[language as 'zh' | 'en'] || siteConfig.ui.zh;
  const [isSidebarExpanded, setIsSidebarExpanded] = useState(true);
  const [sectionsCollapsed, setSectionsCollapsed] = useState({
    timeline: false,
    categories: false,
    tags: false
  });
  const [currentPage, setCurrentPage] = useState(1);
  const postsPerPage = 6;
  const listTopRef = React.useRef<HTMLDivElement>(null);
  const [tagSearch, setTagSearch] = useState('');
  const [isCatExpanded, setIsCatExpanded] = useState(false);
  const [isTagExpanded, setIsTagExpanded] = useState(false);

  const scrollToTop = () => {
    listTopRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useDocumentTitle("");

  React.useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);

  const categories = Array.from(new Set(posts.map(p => p.category)));
  const allTags = Array.from(new Set(posts.flatMap(p => p.tags)));
  const years = Array.from(new Set(posts.map(p => p.date.slice(0, 4)))).sort((a, b) => b.localeCompare(a));

  const categoryCounts = posts.reduce((acc, item) => {
    acc[item.category] = (acc[item.category] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const tagCounts = posts.reduce((acc, item) => {
    item.tags.forEach(tag => {
      acc[tag] = (acc[tag] || 0) + 1;
    });
    return acc;
  }, {} as Record<string, number>);

  const yearCounts = posts.reduce((acc, item) => {
    const year = item.date.slice(0, 4);
    acc[year] = (acc[year] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const availableMonths = React.useMemo(() => {
    if (!selectedYear) return [];
    return Array.from(new Set(posts
      .filter(p => p.date.slice(0, 4) === selectedYear)
      .map(p => p.date.slice(5, 7))
    )).sort((a, b) => a.localeCompare(b));
  }, [selectedYear]);

  const sortedCategories = React.useMemo(() => {
    // Sort primarily by frequency (count), then by name
    const sortedByFreq = [...categories].sort((a, b) => {
      const countDiff = categoryCounts[b] - categoryCounts[a];
      return countDiff !== 0 ? countDiff : a.localeCompare(b);
    });
    
    // If a category is selected, keep it at the top
    if (!selectedCategory) return sortedByFreq;
    return [selectedCategory, ...sortedByFreq.filter(c => c !== selectedCategory)];
  }, [categories, selectedCategory, categoryCounts]);

  const sortedTags = React.useMemo(() => {
    // Sort primarily by frequency (count), then by name
    const sortedByFreq = [...allTags].sort((a, b) => {
      const countDiff = tagCounts[b] - tagCounts[a];
      return countDiff !== 0 ? countDiff : a.localeCompare(b);
    });

    // Apply local tag search
    const filteredBySearch = tagSearch 
      ? sortedByFreq.filter(tag => tag.toLowerCase().includes(tagSearch.toLowerCase()))
      : sortedByFreq;

    // Keep selected tags at the absolute top
    const selected = filteredBySearch.filter(tag => selectedTags.includes(tag));
    const unselected = filteredBySearch.filter(tag => !selectedTags.includes(tag));
    return [...selected, ...unselected];
  }, [allTags, selectedTags, tagCounts, tagSearch]);

  const monthNames: { [key: string]: string } = {
    '01': 'Jan', '02': 'Feb', '03': 'Mar', '04': 'Apr', '05': 'May', '06': 'Jun',
    '07': 'Jul', '08': 'Aug', '09': 'Sep', '10': 'Oct', '11': 'Nov', '12': 'Dec'
  };

  const filters = {
    category: selectedCategory, tags: selectedTags, year: selectedYear, month: selectedMonth, query: searchQuery,
  };
  const filteredPosts = filterPosts(posts, filters);

  const totalPages = Math.ceil(filteredPosts.length / postsPerPage);
  const postsToShow = filteredPosts.slice((currentPage - 1) * postsPerPage, currentPage * postsPerPage);

  const toggleTag = (tag: string) => {
    setSelectedTags(prev =>
      prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]
    );
    setCurrentPage(1);
    scrollToTop();
  };

  const handleYearSelect = (year: string | null) => {
    setSelectedYear(year);
    setSelectedMonth(null);
    setCurrentPage(1);
    scrollToTop();
  };

  const handleMonthSelect = (month: string | null) => {
    setSelectedMonth(month);
    setCurrentPage(1);
    scrollToTop();
  };

  const handleCategorySelect = (cat: string | null) => {
    setSelectedCategory(cat);
    setCurrentPage(1);
    scrollToTop();
  };

  return (
    <motion.div
      key="home"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      transition={{ duration: 0.4, ease: "easeOut" }}
      className="lg:space-y-16"
    >
      <HomeHero />

      <div className="flex flex-col lg:flex-row gap-12 items-start">
        {/* Sticky Sidebar Filter */}
        {!compact && <aside className={cn(
          "w-full lg:sticky lg:top-32 transition-all duration-500 ease-in-out",
          isSidebarExpanded ? "lg:w-[clamp(18rem,12vw+8.5rem,20rem)]" : "lg:w-20"
        )}>
          <div className="p-6 md:p-8 rounded-[2.5rem] border-2 border-neutral-200/60 dark:border-neutral-800/60 bg-neutral-50/30 dark:bg-neutral-900/10 backdrop-blur-sm shadow-sm space-y-8">
            <div className="flex items-center justify-between">
              <div className={cn("space-y-1 transition-opacity duration-300", !isSidebarExpanded && "lg:hidden")}>
                <h2 className="text-xl font-bold tracking-tight">Explore</h2>
                <p className="text-[10px] text-neutral-500 dark:text-neutral-400">Discover thoughts</p>
              </div>
              <button
                onClick={() => setIsSidebarExpanded(!isSidebarExpanded)}
                className="p-2 rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100"
              >
                <motion.div animate={{ rotate: isSidebarExpanded ? 0 : 180 }}>
                  <ChevronLeft size={18} className={cn(!isSidebarExpanded && "rotate-180")} />
                </motion.div>
              </button>
            </div>

            <AnimatePresence>
              {isSidebarExpanded && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.4, ease: "easeInOut" }}
                  className="space-y-8 overflow-hidden"
                >
                  {/* Year & Month */}
                  <div className="space-y-4">
                    <button
                      onClick={() => setSectionsCollapsed(prev => ({ ...prev, timeline: !prev.timeline }))}
                      className="w-full flex items-center justify-between group/label"
                    >
                      <div className="text-[10px] font-bold text-neutral-600 dark:text-neutral-400 uppercase tracking-[0.3em] group-hover/label:text-neutral-900 dark:group-hover/label:text-neutral-100 transition-colors">TIMELINE</div>
                      <ChevronDown size={12} className={cn("text-neutral-300 dark:text-neutral-700 transition-transform duration-300", sectionsCollapsed.timeline && "-rotate-90")} />
                    </button>
                    <AnimatePresence>
                      {!sectionsCollapsed.timeline && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          className="space-y-4 overflow-hidden"
                        >
                          <div className="flex flex-wrap gap-2">
                            <motion.button
                              layout
                              onClick={() => handleYearSelect(null)}
                              className={cn(
                                "px-3 py-1.5 rounded-full text-[11px] font-medium transition-all border-2",
                                !selectedYear
                                  ? "bg-neutral-900 text-white border-neutral-900 dark:bg-white dark:text-black dark:border-white shadow-md shadow-black/10 dark:shadow-white/5"
                                  : "bg-transparent text-neutral-600 dark:text-neutral-400 border-neutral-200 dark:border-neutral-800 hover:border-neutral-400"
                              )}
                            >
                              Any
                            </motion.button>
                            {years.map(year => (
                              <motion.button
                                layout
                                key={year}
                                onClick={() => handleYearSelect(year)}
                                className={cn(
                                  "px-3 py-1.5 rounded-full text-[11px] font-medium transition-all border-2",
                                  selectedYear === year
                                    ? "bg-neutral-900 text-white border-neutral-900 dark:bg-white dark:text-black dark:border-white shadow-md shadow-black/10 dark:shadow-white/5"
                                    : "bg-transparent text-neutral-600 dark:text-neutral-400 border-neutral-200 dark:border-neutral-800 hover:border-neutral-400"
                                )}
                              >
                                {year} <span className="opacity-50 ml-1">({yearCounts[year]})</span>
                              </motion.button>
                            ))}
                          </div>

                          {selectedYear && (
                            <motion.div
                              initial={{ opacity: 0, y: -10 }}
                              animate={{ opacity: 1, y: 0 }}
                              className="flex flex-wrap gap-2 pt-4 border-t border-neutral-200/50 dark:border-neutral-800/50"
                            >
                              <button
                                onClick={() => handleMonthSelect(null)}
                                className={cn(
                                  "px-2.5 py-1 rounded-full text-[9px] font-bold uppercase tracking-widest transition-all border-2",
                                  !selectedMonth
                                    ? "bg-neutral-900 text-white border-neutral-900 dark:bg-white dark:text-black dark:border-white"
                                    : "bg-transparent text-neutral-500 border-neutral-200 dark:border-neutral-800 hover:border-neutral-400"
                                )}
                              >
                                All
                              </button>
                              {availableMonths.map(month => (
                                <button
                                  key={month}
                                  onClick={() => handleMonthSelect(month)}
                                  className={cn(
                                    "px-2.5 py-1 rounded-full text-[9px] font-bold uppercase tracking-widest transition-all border-2",
                                    selectedMonth === month
                                      ? "bg-neutral-900 text-white border-neutral-900 dark:bg-white dark:text-black dark:border-white"
                                      : "bg-transparent text-neutral-500 border-neutral-200 dark:border-neutral-800 hover:border-neutral-400"
                                  )}
                                >
                                  {month} {monthNames[month]}
                                </button>
                              ))}
                            </motion.div>
                          )}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Categories */}
                  <div className="space-y-4">
                    <button
                      onClick={() => setSectionsCollapsed(prev => ({ ...prev, categories: !prev.categories }))}
                      className="w-full flex items-center justify-between group/label"
                    >
                      <div className="text-[10px] font-bold text-neutral-600 dark:text-neutral-400 uppercase tracking-[0.3em] group-hover/label:text-neutral-900 dark:group-hover/label:text-neutral-100 transition-colors">CATEGORIES</div>
                      <ChevronDown size={12} className={cn("text-neutral-300 dark:text-neutral-700 transition-transform duration-300", sectionsCollapsed.categories && "-rotate-90")} />
                    </button>
                    <AnimatePresence>
                      {!sectionsCollapsed.categories && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          className="space-y-4 overflow-hidden"
                        >
                          <div className={cn(
                            "flex flex-wrap gap-2 overflow-hidden custom-scrollbar transition-all duration-300",
                            isCatExpanded ? "max-h-[300px] pr-2" : "max-h-[120px] overflow-hidden mask-image-vertical"
                          )}>
                            <button
                              onClick={() => handleCategorySelect(null)}
                              className={cn(
                                "px-3 py-1.5 rounded-full text-[11px] font-medium transition-all border-2",
                                !selectedCategory 
                                  ? "bg-neutral-900 text-white border-neutral-900 dark:bg-white dark:text-black dark:border-white shadow-md shadow-black/10 dark:shadow-white/5" 
                                  : "bg-transparent text-neutral-600 dark:text-neutral-400 border-neutral-200 dark:border-neutral-800 hover:border-neutral-400"
                              )}
                            >
                              All
                            </button>
                            {(isCatExpanded ? sortedCategories : sortedCategories.slice(0, 10)).map(cat => (
                              <button
                                key={cat}
                                onClick={() => handleCategorySelect(cat)}
                                className={cn(
                                  "px-3 py-1.5 rounded-full text-[11px] font-medium transition-all border-2",
                                  selectedCategory === cat
                                    ? "bg-neutral-900 text-white border-neutral-900 dark:bg-white dark:text-black dark:border-white shadow-md shadow-black/10 dark:shadow-white/5" 
                                    : "bg-transparent text-neutral-600 dark:text-neutral-400 border-neutral-200 dark:border-neutral-800 hover:border-neutral-400"
                                )}
                              >
                                {cat} <span className="opacity-50 ml-1">({categoryCounts[cat]})</span>
                              </button>
                            ))}
                          </div>
                          {sortedCategories.length > 10 && (
                            <button 
                              onClick={() => setIsCatExpanded(!isCatExpanded)}
                              className="text-[10px] font-bold text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 transition-colors uppercase tracking-[0.2em] pt-2"
                            >
                              {isCatExpanded ? 'Show Less' : `Show All (${sortedCategories.length})`}
                            </button>
                          )}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Tags */}
                  <div className="space-y-4">
                    <button
                      onClick={() => setSectionsCollapsed(prev => ({ ...prev, tags: !prev.tags }))}
                      className="w-full flex items-center justify-between group/label"
                    >
                      <div className="text-[10px] font-bold text-neutral-600 dark:text-neutral-400 uppercase tracking-[0.3em] group-hover/label:text-neutral-900 dark:group-hover/label:text-neutral-100 transition-colors">TAGS</div>
                      <ChevronDown size={12} className={cn("text-neutral-300 dark:text-neutral-700 transition-transform duration-300", sectionsCollapsed.tags && "-rotate-90")} />
                    </button>
                    <AnimatePresence>
                      {!sectionsCollapsed.tags && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          className="space-y-4"
                        >
                          <div className="relative group/search">
                            <input 
                              type="text" 
                              placeholder="Filter tags..."
                              value={tagSearch}
                              onChange={(e) => {
                                setTagSearch(e.target.value);
                                if (e.target.value) setIsTagExpanded(true);
                              }}
                              className="w-full pl-9 pr-4 py-2 text-xs bg-neutral-100/50 dark:bg-neutral-800/50 rounded-xl border border-transparent focus:border-neutral-200 dark:focus:border-neutral-700 focus:bg-white dark:focus:bg-neutral-900 transition-all outline-none"
                            />
                            <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-neutral-400 group-focus-within/search:text-neutral-900" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                            </svg>
                            {tagSearch && (
                              <button 
                                onClick={() => setTagSearch('')}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-900"
                              >
                                <X size={12} />
                              </button>
                            )}
                          </div>
                          <div className={cn(
                            "flex flex-wrap gap-2 overflow-y-auto custom-scrollbar transition-all duration-300",
                            isTagExpanded ? "max-h-[300px] pr-2" : "max-h-[120px] overflow-hidden mask-image-vertical"
                          )}>
                            {sortedTags.length > 0 ? (
                                (isTagExpanded ? sortedTags : sortedTags.slice(0, 20)).map(tag => (
                                <button
                                    key={tag}
                                    onClick={() => toggleTag(tag)}
                                    className={cn(
                                    "px-3 py-1.5 rounded-full text-[11px] font-medium transition-all border-2",
                                    selectedTags.includes(tag)
                                        ? "bg-neutral-900 text-white border-neutral-900 dark:bg-white dark:text-black dark:border-white shadow-md shadow-black/10 dark:shadow-white/5" 
                                        : "bg-white dark:bg-neutral-950 text-neutral-600 dark:text-neutral-400 border-neutral-200 dark:border-neutral-800 hover:border-neutral-400 dark:hover:border-neutral-600"
                                    )}
                                >
                                    {tag} <span className="opacity-50 ml-1">({tagCounts[tag]})</span>
                                </button>
                                ))
                            ) : (
                                <p className="text-[10px] text-neutral-400 italic py-2">No tags match "{tagSearch}"</p>
                            )}
                          </div>
                          {!tagSearch && sortedTags.length > 20 && (
                            <button 
                              onClick={() => setIsTagExpanded(!isTagExpanded)}
                              className="text-[10px] font-bold text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 transition-colors uppercase tracking-[0.2em] pt-2"
                            >
                              {isTagExpanded ? 'Show Less' : `Show All (${sortedTags.length})`}
                            </button>
                          )}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Clear Filters */}
                  {(selectedCategory || selectedTags.length > 0 || selectedYear || selectedMonth) && (
                    <button
                      onClick={() => {
                        setSelectedCategory(null);
                        setSelectedTags([]);
                        setSelectedYear(null);
                        setSelectedMonth(null);
                        setSearchQuery('');
                        setCurrentPage(1);
                      }}
                      className="w-full py-2 text-[10px] font-bold uppercase tracking-widest border-2 border-dashed border-neutral-200 dark:border-neutral-800 rounded-xl hover:border-neutral-900 dark:hover:border-neutral-100 transition-colors flex items-center justify-center gap-2"
                    >
                      <X size={12} />
                      Clear All
                    </button>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </aside>}

        {/* Main Content Area */}
        <div className="w-full min-w-0 lg:flex-1 lg:space-y-12">
          <div ref={listTopRef} id="post-list" className="scroll-mt-[62px] lg:flex lg:scroll-mt-32 lg:items-center lg:gap-4">
            {compact ? (
              <MobileFilters filters={filters} categories={categories} years={years} tags={allTags}
                count={filteredPosts.length} onApply={next => {
                  setSelectedCategory(next.category);
                  setSelectedYear(next.year);
                  setSelectedMonth(next.month);
                  setSelectedTags(next.tags);
                  setSearchQuery(next.query);
                  setCurrentPage(1);
                }} />
            ) : (
              <>
                <span className="text-[10px] uppercase tracking-[0.3em] font-bold text-neutral-600 dark:text-neutral-400">
                  {filteredPosts.length} ARTICLES FOUND
                </span>
                <div className="h-px flex-1 bg-neutral-100 dark:bg-neutral-900" />
              </>
            )}
          </div>

          <div className="lg:space-y-12">
            {postsToShow.length > 0 ? (
              <>
                {postsToShow.map(post => compact ? (
                  <article key={post.id} className="border-t border-neutral-200 first:border-0 dark:border-neutral-800">
                    <Link to={`/post/${post.id}`} className="block pt-[19px] pb-[21px] active:opacity-60">
                      <div className="flex items-center gap-2.5 text-xs text-neutral-600 dark:text-neutral-400">
                        <span className="truncate font-semibold text-neutral-900 dark:text-neutral-100">{post.category}</span>
                        <span className="size-[3px] shrink-0 rounded-full bg-current" />
                        <time dateTime={post.date} className="shrink-0 tabular-nums">{post.date.replaceAll('-', '.')}</time>
                        <span className="ml-auto shrink-0">{post.readingTime} {ui.post.drawer.readTime}</span>
                      </div>
                      <h3 className="mt-[9px] text-balance text-[19px] leading-[1.45] font-semibold tracking-tight [overflow-wrap:anywhere]">{post.title}</h3>
                    </Link>
                  </article>
                ) : (
                  <article key={post.id} className="group relative p-8 md:p-10 rounded-[2.5rem] border-2 border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/10 hover:border-neutral-900 dark:hover:border-white transition-all duration-700 hover:shadow-[0_25px_60px_rgba(0,0,0,0.08)] dark:hover:shadow-[0_25px_60px_rgba(255,255,255,0.02)]">
                    <div className="space-y-4">
                      <Link to={`/post/${post.id}`} className="block space-y-4">
                        <div className="flex items-center gap-4">
                          <div className="px-3 py-1 rounded-full bg-neutral-100 dark:bg-neutral-800 text-[10px] font-bold text-neutral-500 dark:text-neutral-400 uppercase tracking-[0.2em] border-2 border-neutral-200/50 dark:border-neutral-700/50">
                            {post.category}
                          </div>
                          <span className="text-[10px] font-bold text-neutral-600 dark:text-neutral-400 uppercase tracking-widest">{post.date}</span>
                          <div className="flex items-center gap-1.5 text-[10px] font-bold text-neutral-600 dark:text-neutral-400 uppercase tracking-widest md:ml-auto">
                            <BookOpen size={10} />
                            {post.readingTime} {ui.post.drawer.readTime}
                          </div>
                        </div>
                        <h2 className="text-balance text-2xl md:text-3xl font-bold tracking-tight leading-tight group-hover:text-neutral-600 dark:group-hover:text-neutral-400 transition-colors">
                          {post.title}
                        </h2>
                      </Link>

                      <div className="flex flex-wrap gap-2 pt-2">
                        {post.tags.map(tag => (
                          <button
                            key={tag}
                            onClick={() => {
                              toggleTag(tag);
                            }}
                            className={cn(
                              "px-3 py-1 rounded-full text-[9px] font-bold uppercase tracking-widest transition-all duration-500 border-2 shadow-sm",
                              selectedTags.includes(tag)
                                ? "bg-neutral-900 text-white border-neutral-900 dark:bg-white dark:text-black dark:border-white"
                                : "bg-white text-neutral-600 border-neutral-100 dark:bg-neutral-950 dark:text-neutral-400 dark:border-neutral-900 hover:border-neutral-300 dark:hover:border-neutral-700 hover:text-neutral-900 dark:hover:text-neutral-100"
                            )}
                          >
                            {tag}
                          </button>
                        ))}
                      </div>

                      <Link to={`/post/${post.id}`} className="inline-flex items-center gap-2 text-[10px] font-bold tracking-[0.2em] uppercase text-neutral-400 group-hover:text-neutral-900 dark:group-hover:text-neutral-100 transition-colors pt-4 border-t-2 border-neutral-100 dark:border-neutral-900 w-full">
                        VIEW FULL ARTICLE <ChevronRight size={12} className="group-hover:translate-x-1 transition-transform" />
                      </Link>
                    </div>
                  </article>
                ))}

                {totalPages > 1 && (
                  <div className="pt-8 flex justify-center items-center gap-2">
                    <button
                      aria-label={language === 'zh' ? '上一页' : 'Previous page'}
                      onClick={() => { setCurrentPage(prev => Math.max(1, prev - 1)); scrollToTop(); }}
                      disabled={currentPage === 1}
                      className="p-3 rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      <ChevronLeft size={20} />
                    </button>

                    <span className="px-5 text-sm tabular-nums lg:hidden">{currentPage} / {totalPages}</span>
                    <div className="hidden gap-1 items-center lg:flex">
                      {Array.from({ length: totalPages }, (_, i) => i + 1).map((page, index, array) => {
                        if (
                          totalPages > 5 &&
                          page !== 1 &&
                          page !== totalPages &&
                          Math.abs(page - currentPage) > 1
                        ) {
                          // Show ellipsis only if it's the first hidden page in a sequence
                          if (
                            (page === currentPage - 2 && page > 2) ||
                            (page === currentPage + 2 && page < totalPages - 1)
                          ) {
                            return <span key={`ellipsis-${page}`} className="px-1 text-neutral-400">...</span>;
                          }
                          return null;
                        }

                        return (
                          <button
                            key={page}
                            onClick={() => { setCurrentPage(page); scrollToTop(); }}
                            className={cn(
                              "w-8 h-8 md:w-10 md:h-10 rounded-full text-xs font-bold transition-all flex items-center justify-center",
                              currentPage === page
                                ? "bg-neutral-900 text-white dark:bg-white dark:text-black shadow-lg scale-110"
                                : "bg-transparent text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                            )}
                          >
                            {page}
                          </button>
                        );
                      })}
                    </div>

                    <button
                      aria-label={language === 'zh' ? '下一页' : 'Next page'}
                      onClick={() => { setCurrentPage(prev => Math.min(totalPages, prev + 1)); scrollToTop(); }}
                      disabled={currentPage === totalPages}
                      className="p-3 rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      <ChevronRight size={20} />
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div className="py-20 text-center space-y-4">
                <p className="text-neutral-400 italic">{language === 'zh' ? '没有符合条件的文章' : 'No articles match your selection.'}</p>
                <button
                  onClick={() => { setSelectedCategory(null); setSelectedTags([]); setSelectedYear(null); setSelectedMonth(null); setSearchQuery(''); setCurrentPage(1); }}
                  className="text-sm font-bold border-b border-neutral-900 dark:border-neutral-100"
                >
                  {language === 'zh' ? '清空条件' : 'Clear filters'}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
};
