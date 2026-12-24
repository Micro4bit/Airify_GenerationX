import { useState, useCallback, useEffect, useRef, type ReactNode } from 'react'
import {
  Animated,
  Easing,
  AccessibilityInfo,
  useAnimatedValue,
} from 'react-native'

// apps/landing/src/LoginPage.css — --fl-ease and fl-* keyframes
const ease = Easing.bezier(0.19, 1, 0.22, 1)
const frames = {
  card: [450, 10, 1],
  step: [360, 8, 0.99],
  password: [600, 6, 0.985],
  button: [520, 6, 0.985],
  notice: [220, 0, 1],
} as const

function useReducedMotion() {
  const [reduced, setReduced] = useState(false)
  useEffect(() => {
    let active = true
    const listener = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      setReduced,
    )
    void AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (active) setReduced(value)
    })
    return () => {
      active = false
      listener.remove()
    }
  }, [])
  return reduced
}

export function usePressScale() {
  const scale = useAnimatedValue(1)
  const reduced = useReducedMotion()
  const press = (down: boolean) => {
    Animated.timing(scale, {
      toValue: down && !reduced ? 0.985 : 1,
      duration: 180,
      easing: ease,
      useNativeDriver: true,
    }).start()
  }
  return { scale, press }
}

export function Reveal({
  kind,
  children,
}: {
  kind: keyof typeof frames
  children: ReactNode
}) {
  const [duration, distance, scale] = frames[kind]
  const reduced = useReducedMotion()
  const progress = useAnimatedValue(0)
  const expand = kind === 'password' || kind === 'button'
  useEffect(() => {
    if (reduced) {
      progress.setValue(1)
      return
    }
    const motion = Animated.timing(progress, {
      toValue: 1,
      duration,
      easing: ease,
      useNativeDriver: !expand,
    })
    motion.start()
    return () => motion.stop()
  }, [duration, expand, progress, reduced])
  const from = (start: number, end: number) =>
    progress.interpolate({ inputRange: [0, 1], outputRange: [start, end] })
  return (
    <Animated.View
      style={{
        opacity: progress,
        // Collapse the control and its parent gap together, keeping the input mounted.
        marginBottom: expand ? from(-64, 0) : undefined,
        transform: [
          { translateY: from(distance, 0) },
          { scale: from(scale, 1) },
        ],
      }}
    >
      {children}
    </Animated.View>
  )
}

export function useShake() {
  const reduced = useReducedMotion()
  const x = useAnimatedValue(0)
  const current = useRef<Animated.CompositeAnimation | null>(null)
  useEffect(() => () => current.current?.stop(), [])
  const shake = useCallback(() => {
    if (reduced) return
    current.current?.stop()
    x.setValue(0)
    current.current = Animated.sequence(
      [
        [-6, 55],
        [5, 66],
        [-3, 55],
        [0, 44],
      ].map(([toValue, duration]) =>
        Animated.timing(x, {
          toValue,
          duration,
          easing: Easing.bezier(0, 0, 0.58, 1),
          useNativeDriver: true,
        }),
      ),
    )
    current.current.start()
  }, [x, reduced])
  return { x, shake }
}
