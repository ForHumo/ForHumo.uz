// Har tovar uchun admin tasdig'i: jamoada 2+ odam bo'lsa 2 ta turli admin, aks holda 1 ta.

export function teamIds(ownerId: string, envIds: string[], dbIds: string[]): string[] {
    return [...new Set([ownerId, ...envIds, ...dbIds].filter(Boolean))];
}

export function requiredApprovals(teamSize: number): number {
    return Math.min(2, Math.max(1, teamSize));
}

export function approvalStep(approvedBy: string[], userId: string, required: number) {
    const already = approvedBy.includes(userId);
    const next = already ? approvedBy : [...approvedBy, userId];
    return { already, approvedBy: next, done: next.length >= required, remaining: Math.max(0, required - next.length) };
}
