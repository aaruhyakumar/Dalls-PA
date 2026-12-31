import React, { useRef } from 'react';
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';

/**
 * Tactile pointer/touch-reactive 3D card with subtle moving specular highlight.
 * Uses CSS preserve-3d on the card frame only so sibling text stays razor-sharp.
 */
export function TiltCard3D({
  children,
  className = '',
  maxTilt = 10,
  glare = true,
  idleFloat = true,
  style = {},
}) {
  const ref = useRef(null);
  const mx = useMotionValue(0);
  const my = useMotionValue(0);

  const smoothX = useSpring(mx, { stiffness: 180, damping: 18, mass: 0.5 });
  const smoothY = useSpring(my, { stiffness: 180, damping: 18, mass: 0.5 });

  const rotateY = useTransform(smoothX, [-0.5, 0.5], [-maxTilt, maxTilt]);
  const rotateX = useTransform(smoothY, [-0.5, 0.5], [maxTilt, -maxTilt]);
  const glareX = useTransform(smoothX, [-0.5, 0.5], ['20%', '80%']);
  const glareY = useTransform(smoothY, [-0.5, 0.5], ['20%', '80%']);

  const handleMove = (clientX, clientY) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = (clientX - rect.left) / rect.width - 0.5;
    const ny = (clientY - rect.top) / rect.height - 0.5;
    mx.set(Math.max(-0.5, Math.min(0.5, nx)));
    my.set(Math.max(-0.5, Math.min(0.5, ny)));
  };

  const resetTilt = () => {
    mx.set(0);
    my.set(0);
  };

  return (
    <div style={{ perspective: '1000px' }} className="w-full">
      <motion.div
        ref={ref}
        onPointerMove={(e) => handleMove(e.clientX, e.clientY)}
        onPointerLeave={resetTilt}
        onPointerUp={resetTilt}
        onPointerCancel={resetTilt}
        animate={
          idleFloat
            ? { y: [0, -5, 0] }
            : undefined
        }
        transition={
          idleFloat
            ? { duration: 4.8, repeat: Infinity, ease: 'easeInOut' }
            : undefined
        }
        style={{
          rotateX,
          rotateY,
          transformStyle: 'preserve-3d',
          ...style,
        }}
        className={`relative ${className}`}
      >
        {children}
        {glare && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-[inherit] overflow-hidden"
          >
            <motion.div
              className="absolute rounded-full opacity-20"
              style={{
                background:
                  'radial-gradient(circle at center, rgba(255,255,255,0.75) 0%, rgba(255,255,255,0) 62%)',
                left: glareX,
                top: glareY,
                transform: 'translate(-50%, -50%)',
                width: '220px',
                height: '220px',
              }}
            />
          </div>
        )}
      </motion.div>
    </div>
  );
}

/**
 * 3D-shaded DALLS mascot with extruded lip, glossy cap, rosy cheeks, and ground shadow.
 */
export function Mascot3D({
  size = 86,
  className = '',
  bounce = true,
  withShadow = true,
}) {
  return (
    <motion.div
      animate={
        bounce
          ? { y: [0, -7, 0], rotate: [-1.8, 1.8, -1.8] }
          : undefined
      }
      transition={
        bounce
          ? { duration: 3.6, repeat: Infinity, ease: 'easeInOut' }
          : undefined
      }
      whileTap={{ scale: 0.9, rotate: -6 }}
      className={`inline-flex flex-col items-center justify-center select-none ${className}`}
    >
      <div
        className="relative rounded-[28%] overflow-hidden"
        style={{
          width: size,
          height: size,
          filter: 'drop-shadow(0 12px 18px rgba(91, 69, 232, 0.35))',
        }}
      >
        <img
          src="/assets/dalls-logo.png"
          alt="DALLS"
          draggable={false}
          className="w-full h-full object-cover select-none"
        />
      </div>
      {withShadow && (
        <motion.span
          aria-hidden="true"
          animate={{ scaleX: [1, 0.8, 1], opacity: [0.35, 0.18, 0.35] }}
          transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
          className="block rounded-full bg-black/35 -mt-0.5"
          style={{ width: size * 0.65, height: 7 }}
        />
      )}
    </motion.div>
  );
}

/**
 * True CSS 3D tilted orbital rings: outer wrapper holds the fixed rotateX/rotateY tilt,
 * inner motion.div spins rotateZ cleanly without overwriting the tilt!
 */
export function OrbitRings3D({ size = 210, isDark = true, accent = '#FFD34D' }) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
    >
      <div
        className="absolute flex items-center justify-center"
        style={{
          width: size,
          height: size,
          transform: 'rotateX(68deg) rotateY(-14deg)',
        }}
      >
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 14, repeat: Infinity, ease: 'linear' }}
          className="w-full h-full rounded-full border-2 border-dashed relative"
          style={{ borderColor: isDark ? 'rgba(201,190,255,0.5)' : 'rgba(91,69,232,0.45)' }}
        >
          <span
            className="absolute -top-2 left-1/2 -translate-x-1/2 w-4 h-4 rounded-full"
            style={{ backgroundColor: accent, boxShadow: `0 0 12px ${accent}` }}
          />
        </motion.div>
      </div>

      <div
        className="absolute flex items-center justify-center"
        style={{
          width: size * 0.84,
          height: size * 0.84,
          transform: 'rotateX(66deg) rotateY(22deg)',
        }}
      >
        <motion.div
          animate={{ rotate: -360 }}
          transition={{ duration: 18, repeat: Infinity, ease: 'linear' }}
          className="w-full h-full rounded-full border-[1.5px] relative"
          style={{ borderColor: isDark ? 'rgba(255,211,77,0.5)' : 'rgba(242,120,75,0.55)' }}
        >
          <span
            className="absolute -bottom-1.5 right-6 w-3 h-3 rounded-full"
            style={{ backgroundColor: '#B9E6B8', boxShadow: '0 0 10px #B9E6B8' }}
          />
        </motion.div>
      </div>
    </div>
  );
}

/**
 * Ambient drifting depth glow + floating 3D-shaded shapes.
 * Isolated inside overflow-hidden + contain: strict so it never affects sibling text layers.
 */
export function DepthBackground3D({ isDark = true, variant = 'splash' }) {
  const palette = {
    splash: {
      a: 'radial-gradient(circle at 30% 30%, #FFAE8A, #F2784B 72%)',
      b: 'radial-gradient(circle at 30% 30%, #FFF0A6, #FFD34D 72%)',
      c: 'radial-gradient(circle at 30% 30%, #ECE6FF, #C9BEFF 72%)',
      glow1: isDark ? 'rgba(91, 69, 232, 0.24)' : 'rgba(91, 69, 232, 0.14)',
      glow2: isDark ? 'rgba(255, 211, 77, 0.14)' : 'rgba(255, 211, 77, 0.24)',
    },
    login: {
      a: 'radial-gradient(circle at 30% 30%, #E2DBFF, #5B45E8 75%)',
      b: 'radial-gradient(circle at 30% 30%, #E8FDE7, #B9E6B8 72%)',
      c: 'radial-gradient(circle at 30% 30%, #FFF0A6, #FFD34D 72%)',
      glow1: isDark ? 'rgba(91, 69, 232, 0.22)' : 'rgba(201, 190, 255, 0.34)',
      glow2: isDark ? 'rgba(185, 230, 184, 0.12)' : 'rgba(185, 230, 184, 0.26)',
    },
  };
  const colors = palette[variant] || palette.splash;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden z-0"
      style={{ contain: 'layout paint' }}
    >
      <div
        className="absolute -top-24 -left-24 w-72 h-72 rounded-full blur-3xl"
        style={{ background: colors.glow1 }}
      />
      <div
        className="absolute -bottom-24 -right-24 w-72 h-72 rounded-full blur-3xl"
        style={{ background: colors.glow2 }}
      />

      <motion.div
        animate={{ y: [0, 10, 0], rotate: [12, 20, 12] }}
        transition={{ duration: 6.5, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -top-10 -left-10 w-32 h-32 rounded-3xl shadow-xl"
        style={{ background: colors.a }}
      />

      <motion.div
        animate={{ y: [0, -12, 0] }}
        transition={{ duration: 7.5, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute top-16 -right-12 w-28 h-28 rounded-full shadow-xl"
        style={{ background: colors.b }}
      />

      <motion.div
        animate={{ y: [0, -8, 0], rotate: [-12, -2, -12] }}
        transition={{ duration: 8.2, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute bottom-28 -left-9 w-24 h-24 rounded-3xl shadow-lg opacity-90"
        style={{ background: colors.c }}
      />

      <motion.div
        animate={{ rotate: 360 }}
        transition={{ duration: 28, repeat: Infinity, ease: 'linear' }}
        className={`absolute bottom-20 -right-12 w-32 h-32 rounded-full border-2 border-dashed ${
          isDark ? 'border-white/20' : 'border-black/15'
        }`}
      />
    </div>
  );
}
