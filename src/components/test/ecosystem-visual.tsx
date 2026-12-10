"use client";

import React, { useRef } from "react";
import Image from "next/image";
import { Link } from "@/i18n/routing";
import {
    motion,
    useMotionValue,
    useSpring,
    useReducedMotion,
    type MotionValue,
} from "framer-motion";

export interface EcosystemNode {
    title: string;
    href: string;
    logoSrc: string;
    logoSrcDark?: string;
}

/**
 * Signature For Humo ecosystem visualization.
 * Central identity orb connected to orbiting project nodes with fine lines.
 * Pure SVG + DOM + Framer Motion — no WebGL, graceful on reduced motion.
 * Only used by the /test homepage redesign trial.
 */
export function EcosystemVisual({ nodes }: { nodes: EcosystemNode[] }) {
    const reduce = useReducedMotion();
    const wrapRef = useRef<HTMLDivElement>(null);

    const mx = useMotionValue(0);
    const my = useMotionValue(0);
    const px = useSpring(mx, { stiffness: 60, damping: 18, mass: 0.4 });
    const py = useSpring(my, { stiffness: 60, damping: 18, mass: 0.4 });

    function onMove(e: React.MouseEvent) {
        if (reduce) return;
        const el = wrapRef.current;
        if (!el) return;
        const r = el.getBoundingClientRect();
        const nx = (e.clientX - r.left) / r.width - 0.5;
        const ny = (e.clientY - r.top) / r.height - 0.5;
        mx.set(nx * 26);
        my.set(ny * 26);
    }
    function onLeave() {
        mx.set(0);
        my.set(0);
    }

    // Evenly distribute nodes on a circle, starting at the top.
    const R = 40;
    const pts = nodes.map((n, i) => {
        const a = (-90 + (360 / nodes.length) * i) * (Math.PI / 180);
        return { ...n, x: 50 + R * Math.cos(a), y: 50 + R * Math.sin(a) };
    });

    return (
        <div
            ref={wrapRef}
            onMouseMove={onMove}
            onMouseLeave={onLeave}
            className="relative mx-auto aspect-square w-full max-w-[480px]"
            role="img"
            aria-label="For Humo ekotizimi: markaziy identity atrofida bog'langan loyihalar"
        >
            {/* soft ambient glow */}
            <div
                className="pointer-events-none absolute inset-[12%] rounded-full blur-3xl opacity-60"
                style={{ background: "radial-gradient(circle, hsl(var(--primary)/0.22), transparent 70%)" }}
            />

            <motion.div
                className="absolute inset-0"
                style={{ x: px, y: py }}
                animate={reduce ? undefined : { y: [-6, 6, -6] }}
                transition={reduce ? undefined : { repeat: Infinity, duration: 9, ease: "easeInOut" }}
            >
                {/* connecting lines + orbit ring */}
                <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full overflow-visible">
                    <circle
                        cx="50" cy="50" r={R}
                        fill="none"
                        stroke="hsl(var(--primary))"
                        strokeOpacity="0.14"
                        strokeWidth="0.4"
                        strokeDasharray="1.4 2.2"
                    />
                    {pts.map((p, i) => (
                        <motion.line
                            key={p.title}
                            x1="50" y1="50" x2={p.x} y2={p.y}
                            stroke="hsl(var(--primary))"
                            strokeWidth="0.4"
                            strokeLinecap="round"
                            initial={false}
                            animate={reduce ? { strokeOpacity: 0.28 } : { strokeOpacity: [0.12, 0.5, 0.12] }}
                            transition={reduce ? undefined : { repeat: Infinity, duration: 4.5, delay: i * 0.35, ease: "easeInOut" }}
                        />
                    ))}
                </svg>

                {/* center identity orb */}
                <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
                    <motion.div
                        animate={reduce ? undefined : { scale: [1, 1.05, 1] }}
                        transition={reduce ? undefined : { repeat: Infinity, duration: 5, ease: "easeInOut" }}
                        className="relative flex h-24 w-24 items-center justify-center rounded-full
                            border border-primary/30 bg-card/80 backdrop-blur-xl
                            shadow-[0_0_40px_-8px_hsl(var(--primary)/0.6)] sm:h-28 sm:w-28"
                    >
                        <div className="relative h-14 w-14 sm:h-16 sm:w-16">
                            <Image src="/logo.png" alt="For Humo" fill sizes="64px" className="object-contain" priority />
                        </div>
                    </motion.div>
                </div>

                {/* project nodes */}
                {pts.map((p, i) => (
                    <NodeDisc key={p.title} node={p} reduce={!!reduce} index={i} px={px} py={py} />
                ))}
            </motion.div>
        </div>
    );
}

function NodeDisc({
    node, reduce, index, px, py,
}: {
    node: EcosystemNode & { x: number; y: number };
    reduce: boolean;
    index: number;
    px: MotionValue<number>;
    py: MotionValue<number>;
}) {
    return (
        <Link
            href={node.href}
            aria-label={node.title}
            className="group absolute z-10 -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${node.x}%`, top: `${node.y}%` }}
        >
            <motion.div
                initial={{ opacity: 0, scale: 0.4 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.3 + index * 0.08, type: "spring", stiffness: 140, damping: 14 }}
                /* subtle extra parallax so nodes feel closer than the lines */
                style={{ x: reduce ? 0 : px, y: reduce ? 0 : py }}
            >
                <div className="relative flex h-[52px] w-[52px] items-center justify-center rounded-2xl
                    border border-border bg-card/90 backdrop-blur-md
                    shadow-[0_4px_20px_-8px_hsl(var(--primary)/0.4)]
                    transition-all duration-300
                    group-hover:-translate-y-1 group-hover:border-primary/50
                    group-hover:shadow-[0_8px_28px_-6px_hsl(var(--primary)/0.6)]
                    sm:h-[60px] sm:w-[60px]">
                    <div className="relative h-8 w-8 sm:h-9 sm:w-9">
                        <Image
                            src={node.logoSrc}
                            alt={node.title}
                            fill
                            sizes="40px"
                            className={`object-contain ${node.logoSrcDark ? "block dark:hidden" : ""}`}
                        />
                        {node.logoSrcDark && (
                            <Image
                                src={node.logoSrcDark}
                                alt={node.title}
                                fill
                                sizes="40px"
                                className="hidden object-contain dark:block"
                            />
                        )}
                    </div>
                </div>
                <span className="pointer-events-none absolute left-1/2 top-full mt-1.5 -translate-x-1/2 whitespace-nowrap
                    rounded-md bg-foreground/90 px-2 py-0.5 text-[11px] font-medium text-background
                    opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                    {node.title}
                </span>
            </motion.div>
        </Link>
    );
}
