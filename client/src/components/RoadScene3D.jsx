import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { Maximize2, Minimize2 } from 'lucide-react';
import * as THREE from 'three';
import { cn } from './ui';
import { formatChainage, formatKm } from '../utils/format';

const ROAD_SPAN = 20;
const ROAD_WIDTH = 4.6;
const STATION_COUNT = 4;

const STATUS_STYLE = {
  approved: {
    color: '#2f855a',
    emissive: '#1f5c3f',
    intensity: 0.08,
    label: 'Approved',
  },
  under_inspection: {
    color: '#b7791f',
    emissive: '#7a4d12',
    intensity: 0.06,
    label: 'Under inspection',
  },
  rejected: {
    color: '#b91c1c',
    emissive: '#7f1d1d',
    intensity: 0.06,
    label: 'Rejected',
  },
  not_started: {
    color: '#b8c2cf',
    emissive: '#94a3b8',
    intensity: 0.02,
    label: 'Not started',
  },
};

const LEGEND = ['approved', 'under_inspection', 'rejected', 'not_started'];

function normalizeSegments(layer, lengthM) {
  if (Array.isArray(layer.segments) && layer.segments.length > 0) {
    return [...layer.segments].sort((a, b) => a.fromM - b.fromM);
  }

  const ranges = [...(layer.approvedRanges || [])].sort((a, b) => a.fromM - b.fromM);
  const segments = [];
  let cursor = 0;

  for (const range of ranges) {
    if (range.fromM > cursor) {
      segments.push({ fromM: cursor, toM: range.fromM, status: 'not_started' });
    }
    if (range.toM > range.fromM) {
      segments.push({ fromM: range.fromM, toM: range.toM, status: 'approved' });
    }
    cursor = Math.max(cursor, range.toM);
  }

  if (cursor < lengthM) {
    segments.push({ fromM: cursor, toM: lengthM, status: 'not_started' });
  }

  return segments;
}

function Road({ layers, lengthM, onSegmentClick, onHover }) {
  const group = useRef();

  useFrame((_, delta) => {
    if (!group.current) return;
    group.current.scale.y = THREE.MathUtils.damp(group.current.scale.y, 1, 3.2, delta);
  });

  const scale = ROAD_SPAN / lengthM;

  const prepared = useMemo(() => {
    const ordered = [...layers].sort((a, b) => (a.order || 0) - (b.order || 0));
    return ordered.map((layer, index) => ({
      ...layer,
      thickness: 0.34,
      baseY: index * 0.82,
      z: (index - (ordered.length - 1) / 2) * 1.15,
      width: ROAD_WIDTH - index * 0.14,
      segments: normalizeSegments(layer, lengthM),
    }));
  }, [layers, lengthM]);

  return (
    <group ref={group} scale={[1, 0.02, 1]}>
      {prepared.map((layer) =>
        layer.segments.map((segment, index) => {
          const style = STATUS_STYLE[segment.status] || STATUS_STYLE.not_started;
          const worldLength = Math.max((segment.toM - segment.fromM) * scale - 0.02, 0.02);
          const x = ((segment.fromM + segment.toM) / 2) * scale - ROAD_SPAN / 2;
          const y = layer.baseY + layer.thickness / 2;

          return (
            <mesh
              key={`${layer.layerId || layer.name}-${segment.fromM}-${segment.toM}-${index}`}
              position={[x, y, layer.z]}
              castShadow
              receiveShadow
              onPointerOver={(event) => {
                event.stopPropagation();
                document.body.style.cursor = onSegmentClick ? 'pointer' : 'default';
                onHover?.({
                  layerName: layer.name,
                  layerOrder: layer.order,
                  status: segment.status,
                  fromM: segment.fromM,
                  toM: segment.toM,
                });
              }}
              onPointerOut={() => {
                document.body.style.cursor = '';
                onHover?.(null);
              }}
              onClick={(event) => {
                event.stopPropagation();
                onSegmentClick?.({ layer, segment });
              }}
            >
              <boxGeometry args={[worldLength, layer.thickness, layer.width]} />
              <meshStandardMaterial
                color={style.color}
                emissive={style.emissive}
                emissiveIntensity={style.intensity}
                roughness={0.72}
                metalness={0.02}
              />
            </mesh>
          );
        }),
      )}
    </group>
  );
}

function ChainagePosts({ lengthM }) {
  const posts = useMemo(() => {
    const step = lengthM / STATION_COUNT;
    return Array.from({ length: STATION_COUNT + 1 }, (_, index) => {
      const metres = Math.round(index * step);
      return {
        metres,
        x: (metres / lengthM) * ROAD_SPAN - ROAD_SPAN / 2,
      };
    });
  }, [lengthM]);

  return posts.map((post) => (
    <mesh key={post.metres} position={[post.x, 0.3, ROAD_WIDTH / 2 + 0.5]}>
      <cylinderGeometry args={[0.012, 0.012, 0.6, 8]} />
      <meshStandardMaterial color="#94a3b8" />
    </mesh>
  ));
}

export default function RoadScene3D({
  layers = [],
  lengthM = 20000,
  onSegmentClick,
  className,
}) {
  const [hovered, setHovered] = useState(null);
  const [expanded, setExpanded] = useState(false);

  const approvedM = useMemo(
    () =>
      layers.reduce(
        (total, layer) =>
          total +
          normalizeSegments(layer, lengthM)
            .filter((segment) => segment.status === 'approved')
            .reduce((sum, segment) => sum + (segment.toM - segment.fromM), 0),
        0,
      ),
    [layers, lengthM],
  );

  const orderedLayers = useMemo(
    () => [...layers].sort((a, b) => (a.order || 0) - (b.order || 0)),
    [layers],
  );

  const stations = useMemo(() => {
    const step = lengthM / STATION_COUNT;
    return Array.from({ length: STATION_COUNT + 1 }, (_, index) => Math.round(index * step));
  }, [lengthM]);

  // Some embedded browsers do not fire the initial ResizeObserver callback.
  // A synthetic resize makes react-use-measure size the canvas reliably.
  useEffect(() => {
    const timers = [120, 600].map((delay) =>
      window.setTimeout(() => window.dispatchEvent(new Event('resize')), delay),
    );
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      document.body.style.cursor = '';
    };
  }, []);

  // Full-screen presentation: lock page scroll, close on Escape, re-measure canvas.
  useEffect(() => {
    if (!expanded) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setExpanded(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    const timer = window.setTimeout(() => window.dispatchEvent(new Event('resize')), 80);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [expanded]);

  return (
    <div
      className={cn(
        'overflow-hidden bg-slate-50',
        expanded ? 'fixed inset-0 z-50 h-screen w-screen' : 'relative h-full w-full',
        className,
      )}
      role="img"
      aria-label="Exploded three-dimensional pavement layer model"
    >
      <Canvas
        shadows={{ type: THREE.PCFShadowMap }}
        dpr={[1, 1.75]}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
        camera={{ position: [17, 13, 20], fov: 38, near: 0.1, far: 120 }}
      >
        <fog attach="fog" args={['#f5f7fa', 38, 72]} />
        <ambientLight intensity={0.9} />
        <hemisphereLight args={['#ffffff', '#cbd5e1', 0.65]} />
        <directionalLight
          position={[12, 20, 14]}
          intensity={1.9}
          castShadow
          shadow-mapSize-width={2048}
          shadow-mapSize-height={2048}
          shadow-camera-left={-24}
          shadow-camera-right={24}
          shadow-camera-top={24}
          shadow-camera-bottom={-24}
          shadow-bias={-0.0004}
        />
        <directionalLight position={[-10, 12, -8]} intensity={0.45} />

        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.04, 0]} receiveShadow>
          <planeGeometry args={[64, 64]} />
          <meshStandardMaterial color="#eef2f7" roughness={0.98} metalness={0} />
        </mesh>
        <gridHelper args={[52, 52, '#d3dae4', '#e6ebf2']} position={[0, 0, 0]} />

        <Road
          layers={layers}
          lengthM={lengthM}
          onSegmentClick={onSegmentClick}
          onHover={setHovered}
        />
        <ChainagePosts lengthM={lengthM} />

        <OrbitControls
          makeDefault
          target={[0, 2, 0]}
          enablePan={false}
          enableDamping
          dampingFactor={0.08}
          minDistance={11}
          maxDistance={40}
          minPolarAngle={0.32}
          maxPolarAngle={1.32}
        />
      </Canvas>

      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-4">
        <span className="inline-flex items-center gap-2 rounded border border-slate-200 bg-white/95 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-600 shadow-sm">
          <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
          3D layer model
        </span>
        <div className="flex items-center gap-2">
          <span className="hidden rounded border border-slate-200 bg-white/95 px-2.5 py-1 text-[10px] font-medium text-slate-500 shadow-sm sm:inline-flex">
            Drag to orbit · scroll to zoom
          </span>
          <button
            type="button"
            onClick={() => setExpanded((open) => !open)}
            aria-label={expanded ? 'Exit full screen diagram' : 'View diagram full screen'}
            title={expanded ? 'Exit full screen' : 'Full screen'}
            className="pointer-events-auto inline-flex h-8 w-8 items-center justify-center rounded border border-slate-200 bg-white/95 text-slate-600 shadow-sm transition hover:border-slate-300 hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-400"
          >
            {expanded ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {orderedLayers.length > 0 && (
        <div className="pointer-events-none absolute left-4 top-14 hidden space-y-1 sm:block">
          {orderedLayers.map((layer) => (
            <div
              key={layer.layerId || layer.name}
              className="flex items-center gap-1.5 rounded border border-slate-200 bg-white/90 px-1.5 py-0.5 text-[10px] text-slate-600 shadow-sm"
            >
              <span className="w-3 font-mono text-[9px] text-slate-400">{layer.order}</span>
              <span className="font-medium">{layer.name}</span>
            </div>
          ))}
        </div>
      )}

      {hovered && (
        <div className="pointer-events-none absolute right-4 top-14 w-max max-w-[190px] rounded-lg border border-slate-200 bg-white px-3 py-2 text-slate-800 shadow-soft">
          <p className="text-[11px] font-semibold">
            {hovered.layerOrder}. {hovered.layerName}
          </p>
          <p className="mt-0.5 font-mono text-[10px] text-slate-500">
            {formatChainage(hovered.fromM)} to {formatChainage(hovered.toM)}
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-[10px] font-medium">
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{
                background: (STATUS_STYLE[hovered.status] || STATUS_STYLE.not_started).color,
              }}
            />
            {(STATUS_STYLE[hovered.status] || STATUS_STYLE.not_started).label}
          </p>
        </div>
      )}

      <div className="pointer-events-none absolute inset-x-0 bottom-0 border-t border-slate-200/80 bg-white/90 px-4 py-2.5">
        <div className="flex items-center justify-between font-mono text-[9px] text-slate-500">
          {stations.map((metres) => (
            <span key={metres}>{formatChainage(metres)}</span>
          ))}
        </div>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            {LEGEND.map((key) => (
              <span key={key} className="inline-flex items-center gap-1.5 text-[10px] text-slate-600">
                <span
                  className="h-2 w-2 rounded-sm border border-black/10"
                  style={{ background: STATUS_STYLE[key].color }}
                />
                {STATUS_STYLE[key].label}
              </span>
            ))}
          </div>
          <div className="text-right">
            <p className="font-mono text-xs font-semibold text-slate-700">{formatKm(approvedM)}</p>
            <p className="text-[10px] text-slate-500">approved layer length</p>
          </div>
        </div>
      </div>
    </div>
  );
}
