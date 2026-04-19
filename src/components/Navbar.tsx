'use client';

import { motion } from 'framer-motion';

interface NavbarProps {
  active?: 'home' | 'upload' | 'browse';
}

export default function Navbar({ active = 'home' }: NavbarProps) {
  return (
    <nav className="fixed top-0 left-0 right-0 z-50 backdrop-blur-2xl bg-[#0a0a0b]/80 border-b border-white/[0.04]">
      <div className="mx-auto max-w-5xl px-6 h-16 flex items-center justify-between">
        <a href="/" className="flex items-center gap-2.5 group">
          <div className="h-8 w-8 rounded-xl bg-gradient-to-br from-[#FF6B6B] to-[#FF8A65] flex items-center justify-center shadow-lg shadow-[#FF6B6B]/20 group-hover:shadow-[#FF6B6B]/40 transition-shadow duration-300">
            <svg className="h-4 w-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <span className="text-lg font-semibold tracking-tight text-white/90">OneDay</span>
        </a>

        <div className="flex items-center gap-1">
          <NavLink href="/" active={active === 'home'}>Today</NavLink>
          <NavLink href="/browse" active={active === 'browse'}>Browse</NavLink>
          <a href="/upload">
            <motion.div
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.96 }}
              className="ml-3 flex items-center gap-2 rounded-full bg-gradient-to-r from-[#FF6B6B] to-[#FF8A65] px-5 py-2 text-sm font-semibold text-white shadow-lg shadow-[#FF6B6B]/25 hover:shadow-[#FF6B6B]/40 transition-shadow duration-300"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
              </svg>
              Add Moment
            </motion.div>
          </a>
        </div>
      </div>
    </nav>
  );
}

function NavLink({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <a
      href={href}
      className={`relative px-4 py-2 text-sm font-medium transition-colors duration-200 ${
        active ? 'text-white' : 'text-white/40 hover:text-white/70'
      }`}
    >
      {children}
      {active && (
        <motion.div
          layoutId="nav-indicator"
          className="absolute bottom-0 left-2 right-2 h-0.5 rounded-full bg-[#FF6B6B]"
          transition={{ type: 'spring', stiffness: 500, damping: 35 }}
        />
      )}
    </a>
  );
}
