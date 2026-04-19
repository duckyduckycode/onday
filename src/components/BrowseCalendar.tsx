'use client';

import { motion } from 'framer-motion';
import { useState, useEffect } from 'react';

interface DayData {
  date: string;
  clip_count: number;
}

export default function BrowseCalendar() {
  const [days, setDays] = useState<DayData[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentMonth, setCurrentMonth] = useState(new Date());

  useEffect(() => {
    fetch('/api/days')
      .then(r => r.json())
      .then(data => { setDays(data.days); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  const daysMap = new Map(days.map(d => [d.date, d.clip_count]));

  const year = currentMonth.getFullYear();
  const month = currentMonth.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const today = new Date().toISOString().split('T')[0];

  const monthName = currentMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  const prevMonth = () => setCurrentMonth(new Date(year, month - 1, 1));
  const nextMonth = () => {
    const next = new Date(year, month + 1, 1);
    if (next <= new Date()) setCurrentMonth(next);
  };

  const weeks: (string | null)[][] = [];
  let week: (string | null)[] = [];
  for (let i = 0; i < firstDay; i++) week.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    week.push(dateStr);
    if (week.length === 7) { weeks.push(week); week = []; }
  }
  if (week.length > 0) {
    while (week.length < 7) week.push(null);
    weeks.push(week);
  }

  return (
    <div className="mx-auto max-w-md">
      {/* Month Navigation */}
      <div className="flex items-center justify-between mb-8">
        <motion.button
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.9 }}
          onClick={prevMonth}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-white/[0.05] border border-white/[0.08] text-white/50 hover:text-white/80 hover:bg-white/[0.08] transition-all"
        >
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
          </svg>
        </motion.button>
        <h3 className="text-lg font-semibold text-white/90">{monthName}</h3>
        <motion.button
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.9 }}
          onClick={nextMonth}
          disabled={new Date(year, month + 1, 1) > new Date()}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-white/[0.05] border border-white/[0.08] text-white/50 hover:text-white/80 hover:bg-white/[0.08] transition-all disabled:opacity-30 disabled:cursor-not-allowed"
        >
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
          </svg>
        </motion.button>
      </div>

      {/* Day Headers */}
      <div className="grid grid-cols-7 mb-3">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
          <div key={day} className="text-center text-xs font-medium text-white/25 py-2">{day}</div>
        ))}
      </div>

      {/* Calendar Grid */}
      {loading ? (
        <div className="flex items-center justify-center py-16">
          <div className="h-8 w-8 rounded-full border-2 border-white/10 border-t-[#FF6B6B] animate-spin" />
        </div>
      ) : (
        <div className="space-y-2">
          {weeks.map((week, wi) => (
            <div key={wi} className="grid grid-cols-7 gap-2">
              {week.map((dateStr, di) => {
                if (!dateStr) return <div key={di} />;
                const count = daysMap.get(dateStr) || 0;
                const isToday = dateStr === today;
                const isFuture = dateStr > today;
                const day = parseInt(dateStr.split('-')[2]);

                return (
                  <motion.a
                    key={di}
                    href={count > 0 ? `/day/${dateStr}` : undefined}
                    whileHover={count > 0 ? { scale: 1.08 } : {}}
                    whileTap={count > 0 ? { scale: 0.95 } : {}}
                    className={`relative flex flex-col items-center justify-center rounded-2xl py-3 transition-all duration-200 ${
                      count > 0
                        ? 'bg-[#FF6B6B]/10 border border-[#FF6B6B]/20 cursor-pointer hover:bg-[#FF6B6B]/20 hover:border-[#FF6B6B]/30'
                        : isToday
                        ? 'bg-white/[0.04] border border-white/[0.08]'
                        : isFuture
                        ? 'opacity-20 cursor-default'
                        : 'bg-white/[0.02] border border-white/[0.04]'
                    }`}
                  >
                    <span className={`text-sm font-medium ${
                      count > 0 ? 'text-[#FF6B6B]' : isToday ? 'text-white/70' : 'text-white/30'
                    }`}>
                      {day}
                    </span>
                    {count > 0 && (
                      <span className="text-[10px] text-[#FF6B6B]/60 mt-0.5">{count}</span>
                    )}
                    {isToday && (
                      <div className="absolute -bottom-1 h-1 w-1 rounded-full bg-[#FF6B6B]" />
                    )}
                  </motion.a>
                );
              })}
            </div>
          ))}
        </div>
      )}

      {/* Stats */}
      {days.length > 0 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
          className="mt-8 flex items-center justify-center gap-2 text-sm text-white/30"
        >
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#FF6B6B]/40" />
            Has clips
          </span>
          <span>·</span>
          <span>{days.length} day{days.length !== 1 ? 's' : ''} with moments</span>
        </motion.div>
      )}
    </div>
  );
}
