import { useRef, type ReactNode, type ButtonHTMLAttributes } from 'react'
import { motion, useMotionValue, useSpring, type HTMLMotionProps } from 'motion/react'
import { cx } from '../lib/format'
import { useReducedMotion } from '../lib/store'

/** Element that leans toward the pointer. */
export function Magnetic({ children, strength = 0.35, className }: { children: ReactNode; strength?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotion()
  const x = useSpring(useMotionValue(0), { stiffness: 220, damping: 16, mass: 0.4 })
  const y = useSpring(useMotionValue(0), { stiffness: 220, damping: 16, mass: 0.4 })
  return (
    <motion.div
      ref={ref}
      className={cx('inline-block', className)}
      style={{ x, y }}
      onPointerMove={(e) => {
        if (reduced || e.pointerType !== 'mouse' || !ref.current) return
        const r = ref.current.getBoundingClientRect()
        x.set((e.clientX - r.left - r.width / 2) * strength)
        y.set((e.clientY - r.top - r.height / 2) * strength)
      }}
      onPointerLeave={() => { x.set(0); y.set(0) }}
    >
      {children}
    </motion.div>
  )
}

type BtnVariant = 'accent' | 'ghost' | 'solid' | 'outline'
export function Button({
  variant = 'solid', className, children, ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant }) {
  const styles: Record<BtnVariant, string> = {
    accent: 'bg-accent text-accent-ink hover:brightness-110',
    solid: 'bg-fg text-bg hover:opacity-90',
    ghost: 'hover:bg-card text-fg',
    outline: 'border hairline hover:border-fg/40 text-fg',
  }
  return (
    <button
      className={cx(
        'group relative inline-flex items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-semibold transition-all duration-300 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40',
        styles[variant], className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
}

/** Fade + rise when scrolled into view. */
export function Reveal({ children, delay = 0, className, y = 28, ...rest }: HTMLMotionProps<'div'> & { delay?: number; y?: number }) {
  const reduced = useReducedMotion()
  return (
    <motion.div
      className={className}
      initial={reduced ? false : { opacity: 0, y, filter: 'blur(6px)' }}
      whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      viewport={{ once: true, margin: '-10% 0px' }}
      transition={{ duration: 0.9, delay, ease: [0.16, 1, 0.3, 1] }}
      {...rest}
    >
      {children}
    </motion.div>
  )
}

/** Word-by-word masked reveal for big headlines. */
export function SplitWords({ text, className, delay = 0, stagger = 0.06 }: { text: string; className?: string; delay?: number; stagger?: number }) {
  const reduced = useReducedMotion()
  return (
    <span className={className} aria-label={text}>
      {text.split(' ').map((w, i) => (
        <span key={`${w}-${i}`} className="inline-block overflow-hidden pb-[0.08em] align-bottom" aria-hidden>
          <motion.span
            className="inline-block"
            initial={reduced ? false : { y: '110%', rotate: 4 }}
            animate={{ y: '0%', rotate: 0 }}
            transition={{ duration: 1, delay: delay + i * stagger, ease: [0.16, 1, 0.3, 1] }}
          >
            {w}&nbsp;
          </motion.span>
        </span>
      ))}
    </span>
  )
}

export function Segmented<T extends string>({
  value, options, onChange, size = 'md', layoutId,
}: { value: T; options: { value: T; label: ReactNode }[]; onChange: (v: T) => void; size?: 'sm' | 'md'; layoutId: string }) {
  return (
    <div className="relative flex rounded-full border hairline bg-card p-1" role="radiogroup">
      {options.map((o) => (
        <button
          key={o.value}
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cx(
            'relative z-10 rounded-full font-semibold transition-colors',
            size === 'sm' ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-sm',
            value === o.value ? 'text-accent-ink' : 'text-muted hover:text-fg',
          )}
        >
          {value === o.value && (
            <motion.span layoutId={layoutId} className="absolute inset-0 -z-10 rounded-full bg-accent" transition={{ type: 'spring', stiffness: 380, damping: 30 }} />
          )}
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex w-full items-center justify-between gap-4 rounded-2xl border hairline bg-card px-5 py-4 text-left transition-colors hover:border-fg/20"
    >
      <span className="text-sm font-medium">{label}</span>
      <span className={cx('relative h-6 w-11 rounded-full transition-colors', checked ? 'bg-accent' : 'bg-line')}>
        <motion.span
          className={cx('absolute top-1 h-4 w-4 rounded-full', checked ? 'bg-accent-ink' : 'bg-muted')}
          animate={{ left: checked ? 24 : 4 }}
          transition={{ type: 'spring', stiffness: 500, damping: 30 }}
        />
      </span>
    </button>
  )
}

export function Stars({ value, size = 16, fill = 'text-fg dark:text-accent' }: { value: number; size?: number; fill?: string }) {
  return (
    <span className="relative inline-flex" aria-label={`${value} / 5`}>
      <span className="flex opacity-25">{'★★★★★'.split('').map((s, i) => <span key={i} style={{ fontSize: size }}>{s}</span>)}</span>
      <span className={`absolute inset-0 flex overflow-hidden ${fill}`} style={{ width: `${(value / 5) * 100}%` }}>
        {'★★★★★'.split('').map((s, i) => <span key={i} style={{ fontSize: size }}>{s}</span>)}
      </span>
    </span>
  )
}

export function Modal({ open, onClose, children, wide }: { open: boolean; onClose: () => void; children: ReactNode; wide?: boolean }) {
  if (!open) return null
  return (
    <motion.div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/50 p-4 backdrop-blur-sm sm:items-center"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }}
      onClick={onClose}
      data-lenis-prevent
    >
      <motion.div
        role="dialog" aria-modal
        className={cx('glass max-h-[90dvh] w-full overflow-y-auto rounded-3xl p-6 shadow-[var(--shadow)] sm:p-8', wide ? 'max-w-3xl' : 'max-w-xl')}
        initial={{ y: 40, scale: 0.96, opacity: 0 }} animate={{ y: 0, scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 260, damping: 26 }}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </motion.div>
    </motion.div>
  )
}
