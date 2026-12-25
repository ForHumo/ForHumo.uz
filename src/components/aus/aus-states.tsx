"use client";

// AUS Realtor — yuklanish (yaltiroq skelet) va bo'sh holatlar.
import { AUS } from "@/lib/aus-theme";

export function AusEmpty({ icon, text }: { icon: React.ReactNode; text: string }) {
    return (
        <div className="aus-rise flex flex-col items-center justify-center gap-2 py-24 text-center" style={{ color: AUS.muted }}>
            {icon}
            <p className="text-[14px]">{text}</p>
        </div>
    );
}

export function AusRowSkeleton() {
    return (
        <div className="mt-4 flex flex-col gap-3" aria-busy="true">
            {[0, 1, 2, 3].map((i) => <div key={i} className="aus-skeleton h-[106px] rounded-xl" />)}
        </div>
    );
}

export function AusCardSkeleton() {
    return (
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
            {[0, 1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="overflow-hidden rounded-xl" style={{ background: AUS.surface, border: `1px solid ${AUS.border}` }}>
                    <div className="aus-skeleton aspect-[4/3]" />
                    <div className="space-y-2.5 p-3.5">
                        <div className="aus-skeleton h-5 w-1/2 rounded" />
                        <div className="aus-skeleton h-3.5 w-4/5 rounded" />
                        <div className="aus-skeleton h-3.5 w-2/3 rounded" />
                    </div>
                </div>
            ))}
        </div>
    );
}
