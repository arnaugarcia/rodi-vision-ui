import { DeviceMotion } from 'expo-sensors';
import { useEffect, useRef, useState } from 'react';

const UPDATE_MS = 50;
/** Ignore tiny jitter so the orbit direction locks on a real turn */
const DIRECTION_LOCK_DEG = 2.5;
const FULL_ORBIT_DEG = 360;

function radToDeg(radians: number) {
  return (radians * 180) / Math.PI;
}

/** Shortest signed delta between two headings in degrees (−180…180]. */
function shortestDelta(fromDeg: number, toDeg: number) {
  let delta = toDeg - fromDeg;
  while (delta > 180) {
    delta -= 360;
  }
  while (delta < -180) {
    delta += 360;
  }
  return delta;
}

type OrbitYaw = {
  /** Cumulative yaw in the chosen orbit direction, 0…360 */
  degrees: number;
  progress: number;
  complete: boolean;
  /** Sensor + permission available; if false, UI should fall back to time */
  tracking: boolean;
};

/**
 * Tracks walkaround progress from DeviceMotion yaw (rotation.alpha).
 * While the phone faces the car and the tech walks around it, heading
 * advances ~360°. Does not prove a perfect circle — only real rotation.
 */
export function useOrbitYaw(active: boolean): OrbitYaw {
  const [degrees, setDegrees] = useState(0);
  const [tracking, setTracking] = useState(false);
  const lastAlphaRef = useRef<number | null>(null);
  const directionRef = useRef<-1 | 0 | 1>(0);
  const cumulativeRef = useRef(0);

  useEffect(() => {
    if (!active) {
      return;
    }

    lastAlphaRef.current = null;
    directionRef.current = 0;
    cumulativeRef.current = 0;

    let subscription: { remove: () => void } | null = null;
    let cancelled = false;

    const start = async () => {
      const available = await DeviceMotion.isAvailableAsync();
      if (!available || cancelled) {
        return;
      }

      const permission = await DeviceMotion.requestPermissionsAsync();
      if (!permission.granted || cancelled) {
        return;
      }

      setDegrees(0);
      setTracking(true);
      DeviceMotion.setUpdateInterval(UPDATE_MS);
      subscription = DeviceMotion.addListener(({ rotation }) => {
        const alphaDeg = radToDeg(rotation.alpha);
        const previous = lastAlphaRef.current;
        lastAlphaRef.current = alphaDeg;
        if (previous === null) {
          return;
        }

        const delta = shortestDelta(previous, alphaDeg);
        if (directionRef.current === 0) {
          if (Math.abs(delta) < DIRECTION_LOCK_DEG) {
            return;
          }
          directionRef.current = delta > 0 ? 1 : -1;
        }

        const forward = delta * directionRef.current;
        if (forward <= 0) {
          return;
        }

        cumulativeRef.current = Math.min(FULL_ORBIT_DEG, cumulativeRef.current + forward);
        setDegrees(cumulativeRef.current);
      });
    };

    void start();

    return () => {
      cancelled = true;
      subscription?.remove();
    };
  }, [active]);

  if (!active) {
    return {
      degrees: 0,
      progress: 0,
      complete: false,
      tracking: false,
    };
  }

  const clamped = Math.min(FULL_ORBIT_DEG, Math.max(0, degrees));
  return {
    degrees: clamped,
    progress: clamped / FULL_ORBIT_DEG,
    complete: clamped >= FULL_ORBIT_DEG - 0.5,
    tracking,
  };
}
