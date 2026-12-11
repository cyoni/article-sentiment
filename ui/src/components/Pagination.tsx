import { ChevronLeft, ChevronRight } from 'lucide-react';
import { formatNumber } from '../data';

export function Pagination({ page, pageSize, total, onChange }: {
    page: number; pageSize: number; total: number; onChange: (page: number) => void;
}) {
    const pages = Math.ceil(total / pageSize);
    if (!total) return null;
    return <div className="pagination">
        <span>Showing {formatNumber(page * pageSize + 1)}–{formatNumber(Math.min((page + 1) * pageSize, total))} of {formatNumber(total)}</span>
        {pages > 1 && <nav aria-label="Results pages">
            <button className="icon-button" aria-label="Previous page" disabled={page === 0} onClick={() => onChange(page - 1)}><ChevronLeft size={18} /></button>
            <span>{page + 1} / {pages}</span>
            <button className="icon-button" aria-label="Next page" disabled={page + 1 >= pages} onClick={() => onChange(page + 1)}><ChevronRight size={18} /></button>
        </nav>}
    </div>;
}
