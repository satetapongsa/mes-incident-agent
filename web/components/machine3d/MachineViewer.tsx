"use client";
// Blueprint-style 3D view of one machine. Drag to rotate, wheel to zoom, right-drag to pan.
// Anatomy mode spreads the parts apart, x-ray fades the covers; faulty parts glow red like an anatomy chart.
// Pins and labels are plain DOM elements over the canvas, moved every frame from the projected 3D position.
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { CameraControls, Edges, Grid } from "@react-three/drei";
import { forwardRef, useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import * as THREE from "three";
import type { Fault } from "./faults";
import { bounds, type Vec3 } from "./kit";
import type { MachineModel, Part, Shape } from "./parts";

const C = {
  bg: "#06182f",
  fill: "#4fb3ff",
  edge: "#8fd3ff",
  hover: "#ffffff",
  select: "#ffd166",
  alarm: "#ff3355",
  warn: "#ffb020",
};

export interface ViewerProps {
  model: MachineModel;
  faults: Fault[];
  state: string;
  selected: string | null;
  onSelect: (id: string | null) => void;
  onDouble: (id: string) => void;
  t: (s: string, v?: Record<string, string | number>) => string;
  title: string;
}

type Anchors = MutableRefObject<Record<string, HTMLElement | null>>;

function ShapeGeometry({ s }: { s: Shape }) {
  switch (s.kind) {
    case "box": return <boxGeometry args={s.size} />;
    case "cyl": return <cylinderGeometry args={[s.rTop ?? s.r, s.r, s.h, s.seg ?? 28]} />;
    case "torus": return <torusGeometry args={[s.r, s.tube, 10, 48]} />;
    case "sphere": return <sphereGeometry args={[s.r, 18, 12]} />;
  }
}

/** Height of the top of a part above its origin, so pins sit on top of it. */
function topOf(p: Part) {
  const ys = p.shapes.map((s) => (s.pos?.[1] ?? 0) + (s.kind === "box" ? s.size[1] / 2 : s.kind === "cyl" ? s.h / 2 : s.kind === "torus" ? s.tube : s.r));
  return Math.max(...ys, 0.05);
}

/** Camera that frames the whole machine (or the spread-out anatomy view), from the model's size. */
function framing(model: MachineModel, e: number) {
  const { min, max } = bounds(model.parts, e);
  const c: Vec3 = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];
  const r = Math.hypot(max[0] - min[0], max[1] - min[1], max[2] - min[2]) / 2;
  const dist = (r / Math.sin((38 * Math.PI) / 360)) * 0.66;
  const dir: Vec3 = [0.6, 0.45, 0.66];
  const n = Math.hypot(...dir);
  const eye: Vec3 = [c[0] + (dir[0] / n) * dist, c[1] + (dir[1] / n) * dist, c[2] + (dir[2] / n) * dist];
  return { c, eye, dist, r };
}

function lampColor(i: number, state: string, hasFault: boolean) {
  // shapes 1..3 of the tower: bottom green, amber, top red
  const lit = state === "Down" ? 3 : hasFault || state === "Engineering" ? 2 : state === "Productive" ? 1 : 0;
  return { color: ["", "#22c55e", "#f59e0b", "#ef4444"][i], on: lit === i };
}

const PartMesh = forwardRef<THREE.Group, {
  p: Part; fault?: Fault; explode: MutableRefObject<number>; xray: boolean; hovered: boolean; selected: boolean; state: string;
  anyFault: boolean; reduced: boolean; onOver: (id: string | null) => void; onPick: (id: string) => void; onDouble: (id: string) => void;
}>(function PartMesh({ p, fault, explode, xray, hovered, selected, state, anyFault, reduced, onOver, onPick, onDouble }, ref) {
  const group = useRef<THREE.Group | null>(null);
  const mats = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  const target = useMemo(() => new THREE.Vector3(), []);

  const color = fault ? (fault.level === "alarm" ? C.alarm : C.warn) : selected ? C.select : C.fill;
  const edge = fault ? (fault.level === "alarm" ? C.alarm : C.warn) : selected ? C.select : hovered ? C.hover : C.edge;
  const baseOpacity = p.shell ? (xray ? 0.015 : 0.06) : fault ? 0.28 : selected || hovered ? 0.24 : 0.1;
  const edgeOpacity = p.shell && xray ? 0.18 : 1;

  useFrame(({ clock }, dt) => {
    const g = group.current;
    if (!g) return;
    const e = explode.current;
    target.set(p.pos[0] + p.explode[0] * e, p.pos[1] + p.explode[1] * e, p.pos[2] + p.explode[2] * e);
    g.position.lerp(target, 1 - Math.exp(-dt * 7));
    if (fault) {
      const pulse = reduced ? 0.15 : 0.18 * (1 + Math.sin(clock.elapsedTime * (fault.level === "alarm" ? 5 : 3)));
      for (const m of mats.current) if (m) m.opacity = baseOpacity + pulse;
    }
  });

  const stop = (fn: () => void) => (ev: ThreeEvent<PointerEvent | MouseEvent>) => {
    ev.stopPropagation();
    fn();
  };

  return (
    <group
      ref={(g) => {
        group.current = g;
        if (typeof ref === "function") ref(g);
        else if (ref) ref.current = g;
      }}
      position={p.pos}
      rotation={p.rot}
      onPointerOver={stop(() => onOver(p.id))}
      onPointerOut={stop(() => onOver(null))}
      onClick={stop(() => onPick(p.id))}
      onDoubleClick={stop(() => onDouble(p.id))}
    >
      {p.shapes.map((s, i) => {
        const lamp = p.role === "tower" && i >= 1 && i <= 3 ? lampColor(i, state, anyFault) : null;
        return (
          <mesh key={i} position={s.pos} rotation={"rot" in s && s.rot ? s.rot : undefined}>
            <ShapeGeometry s={s} />
            {lamp ? (
              <meshBasicMaterial color={lamp.color} transparent opacity={lamp.on ? 0.95 : 0.12} />
            ) : (
              <meshBasicMaterial ref={(m) => { mats.current[i] = m; }} color={color} transparent opacity={baseOpacity}
                                 depthWrite={false} side={THREE.DoubleSide} />
            )}
            <Edges threshold={20} color={lamp?.on ? lamp.color : edge} transparent opacity={edgeOpacity} />
          </mesh>
        );
      })}
    </group>
  );
});

function Scene({ model, faults, state, selected, onSelect, onDouble, explode, anatomy, xray, autoRotate, resetKey, hover, setHover, anchors }:
  ViewerProps & { explode: MutableRefObject<number>; anatomy: boolean; xray: boolean; autoRotate: boolean; resetKey: number;
    hover: string | null; setHover: (id: string | null) => void; anchors: Anchors }) {
  const controls = useRef<CameraControls>(null);
  const refs = useRef<Record<string, THREE.Group | null>>({});
  const { gl, camera, size } = useThree();
  const reduced = useMemo(() => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches, []);
  const faultBy = useMemo(() => Object.fromEntries(faults.map((f) => [f.partId, f])), [faults]);
  const tops = useMemo(() => Object.fromEntries(model.parts.map((p) => [p.id, topOf(p)])), [model]);
  const v = useMemo(() => new THREE.Vector3(), []);
  const big = framing(model, 0).r > 2;

  useEffect(() => {
    gl.domElement.style.cursor = hover ? "pointer" : "grab";
  }, [hover, gl]);

  // fly to the selected part
  useEffect(() => {
    const g = selected ? refs.current[selected] : null;
    if (g && controls.current) {
      const box = new THREE.Box3().setFromObject(g);
      controls.current.fitToBox(box, true, { paddingTop: 0.4, paddingBottom: 0.4, paddingLeft: 0.4, paddingRight: 0.4 });
    }
  }, [selected]);
  // whole machine in view; pull back further when the parts are spread apart
  const view = useMemo(() => ({ normal: framing(model, 0), anatomy: framing(model, 1) }), [model]);
  const first = useRef(true);
  useEffect(() => {
    const f = anatomy ? view.anatomy : view.normal;
    controls.current?.setLookAt(...f.eye, ...f.c, !first.current);
    first.current = false;
  }, [resetKey, anatomy, view]);

  useFrame((_, dt) => {
    if (autoRotate && !reduced && controls.current && !selected) controls.current.azimuthAngle += dt * 0.15;
    // move the DOM pins / labels to where their part is on screen
    for (const [key, el] of Object.entries(anchors.current)) {
      if (!el) continue;
      const [kind, id] = key.split(":");
      const g = refs.current[id];
      if (!g) continue;
      g.getWorldPosition(v);
      v.y += kind === "pin" ? tops[id] + 0.06 : kind === "hover" ? -0.04 : 0;
      v.project(camera);
      const x = (v.x * 0.5 + 0.5) * size.width;
      const y = (-v.y * 0.5 + 0.5) * size.height;
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, ${kind === "pin" ? "-100%" : "-50%"})`;
      el.style.visibility = v.z < 1 ? "visible" : "hidden";
    }
  });

  return (
    <>
      <color attach="background" args={[C.bg]} />
      <fog attach="fog" args={[C.bg, view.anatomy.dist * 1.1, view.anatomy.dist * 2.6]} />
      <Grid position={[0, -0.063, 0]} args={[20, 20]} cellSize={big ? 0.25 : 0.1} cellThickness={0.6} cellColor="#16406e"
            sectionSize={big ? 1 : 0.5} sectionThickness={1.1} sectionColor="#2f6eaa" fadeDistance={view.anatomy.dist * 2.2}
            fadeStrength={1.5} infiniteGrid />
      {model.parts.map((p) => (
        <PartMesh key={p.id} ref={(g) => { refs.current[p.id] = g; }} p={p} fault={faultBy[p.id]} explode={explode} xray={xray}
                  hovered={hover === p.id} selected={selected === p.id} state={state} anyFault={faults.length > 0} reduced={reduced}
                  onOver={setHover} onPick={(id) => onSelect(id)} onDouble={onDouble} />
      ))}
      <CameraControls ref={controls} makeDefault minDistance={0.3} maxDistance={view.anatomy.dist * 2.5} smoothTime={0.35} maxPolarAngle={Math.PI * 0.49} />
    </>
  );
}

function Toggle({ on, set, children }: { on: boolean; set: (v: boolean) => void; children: React.ReactNode }) {
  return <button onClick={() => set(!on)} aria-pressed={on} className={`bp-btn ${on ? "bp-btn-on" : ""}`}>{children}</button>;
}

export default function MachineViewer(props: ViewerProps) {
  const { t, faults, model, title, onSelect } = props;
  const [anatomy, setAnatomy] = useState(false);
  const [xray, setXray] = useState(false);
  const [labels, setLabels] = useState(false);
  const [autoRotate, setAutoRotate] = useState(false);
  const [resetKey, setResetKey] = useState(0);
  const [hover, setHover] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const explode = useRef(0);
  const anchors = useRef<Record<string, HTMLElement | null>>({});

  // glide the parts apart / together (read every frame by the parts, no React re-render)
  useEffect(() => {
    let raf = 0;
    const goal = anatomy ? 1 : 0;
    const step = () => {
      explode.current += (goal - explode.current) * 0.1;
      if (Math.abs(goal - explode.current) > 0.002) raf = requestAnimationFrame(step);
      else explode.current = goal;
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [anatomy]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onSelect(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onSelect]);

  const anchor = (key: string) => (el: HTMLElement | null) => { anchors.current[key] = el; };
  const faultIds = new Set(faults.map((f) => f.partId));
  const hoverPart = hover ? model.parts.find((p) => p.id === hover) : null;

  return (
    <div className="bp-frame relative h-full w-full overflow-hidden">
      <Canvas dpr={[1, 2]} camera={{ position: framing(model, 0).eye, fov: 38, near: 0.02, far: 120 }}
              onPointerMissed={() => onSelect(null)} gl={{ antialias: true }}
              onCreated={({ gl: r }) => { requestAnimationFrame(() => setReady(true)); r.setClearColor(C.bg); }}>
        <Scene {...props} explode={explode} anatomy={anatomy} xray={xray} autoRotate={autoRotate} resetKey={resetKey}
               hover={hover} setHover={setHover} anchors={anchors} />
      </Canvas>

      {!ready && (
        <div className="absolute inset-0 grid place-items-center bg-[#06182f] text-sm text-[#8fd3ff]">{t("Building 3D model...")}</div>
      )}

      {/* DOM overlay: positioned every frame by the scene */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {labels && model.parts.filter((p) => !p.shell && !faultIds.has(p.id)).map((p) => (
          <span key={`l-${p.id}`} ref={anchor(`label:${p.id}`)} className="bp-label absolute left-0 top-0">{t(p.name)}</span>
        ))}
        {faults.map((f) => {
          const p = model.parts.find((x) => x.id === f.partId);
          if (!p) return null;
          return (
            <button key={`p-${f.partId}`} ref={anchor(`pin:${p.id}`)} onClick={() => onSelect(p.id)}
                    className={`fault-pin pointer-events-auto absolute left-0 top-0 ${f.level === "alarm" ? "fault-pin-alarm" : "fault-pin-warn"}`}
                    title={t(f.reason, f.vars)}>
              <span className="fault-pin-dot">!</span>
              <span>{t(p.name)}</span>
            </button>
          );
        })}
        {hoverPart && hoverPart.id !== props.selected && (
          <span key={`h-${hoverPart.id}`} ref={anchor(`hover:${hoverPart.id}`)} className="bp-hover absolute left-0 top-0">{t(hoverPart.name)}</span>
        )}
      </div>

      <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-wrap items-start justify-between gap-2 p-3">
        <div className="pointer-events-auto flex flex-wrap gap-1.5">
          <Toggle on={anatomy} set={setAnatomy}>{t("Anatomy view")}</Toggle>
          <Toggle on={xray} set={setXray}>{t("X-ray")}</Toggle>
          <Toggle on={labels} set={setLabels}>{t("Labels")}</Toggle>
          <Toggle on={autoRotate} set={setAutoRotate}>{t("Auto rotate")}</Toggle>
          <button className="bp-btn" onClick={() => { onSelect(null); setResetKey((k) => k + 1); }}>{t("Reset view")}</button>
        </div>
        <div className="bp-legend">
          <span><i style={{ background: C.alarm }} />{t("Fault")}</span>
          <span><i style={{ background: C.warn }} />{t("Warning")}</span>
          <span><i style={{ background: C.select }} />{t("Selected")}</span>
        </div>
      </div>

      <div className="pointer-events-none absolute bottom-3 left-3 max-w-[60%] text-[11px] leading-4 text-[#8fd3ff]/80">
        {t("Drag to rotate · wheel to zoom · right-drag to move · click a part · double-click to open a ticket")}
      </div>

      <div className="bp-titleblock">
        <div className="bp-tb-row"><span>{t("Drawing")}</span><b>MES-{title}</b></div>
        <div className="bp-tb-row"><span>{t("Machine")}</span><b>{t(model.title)}</b></div>
        <div className="bp-tb-row"><span>{t("Parts")}</span><b>{model.parts.length}</b></div>
        <div className="bp-tb-row"><span>{t("Faults")}</span><b className={faults.length ? "text-[#ff6b81]" : ""}>{faults.length}</b></div>
        <div className="bp-tb-row"><span>{t("Data")}</span><b>{t("Live from MES")}</b></div>
      </div>
    </div>
  );
}
