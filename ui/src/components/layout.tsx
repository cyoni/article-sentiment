import type { ReactNode } from 'react';
import { Activity, CalendarDays, CircleAlert, LoaderCircle, Search, X } from 'lucide-react';

export function Shell({ children }: { children: ReactNode }) {
    return <>
        <a className="skip" href="#main">Skip to content</a>
        <header className="topbar">
            <div className="frame topbar-inner">
                <a href="/" className="brand"><span className="brand-icon"><Activity size={21} /></span> Press Monitor</a>
                <nav aria-label="Main navigation"><a href="/">Portfolio</a></nav>
            </div>
        </header>
        <main id="main" className="frame main">{children}</main>
    </>;
}

export function Period({ days }: { days: number }) {
    return <span className="period"><CalendarDays size={16} /> Last {days} days</span>;
}

export function StatePanel({ title, description, loading, retry }: {
    title: string; description?: string; loading?: boolean; retry?: () => void;
}) {
    const Icon = loading ? LoaderCircle : retry ? CircleAlert : Search;
    return <div className="state-panel" role={retry ? 'alert' : 'status'}>
        <Icon size={22} className={loading ? 'spin' : undefined} aria-hidden="true" />
        <strong>{title}</strong>
        {description && <p>{description}</p>}
        {retry && <button className="button" onClick={retry}>Try again</button>}
    </div>;
}

export function SearchBox({ value, onChange, label, placeholder }: {
    value: string; onChange: (value: string) => void; label: string; placeholder: string;
}) {
    return <div className="search-box">
        <Search size={18} aria-hidden="true" />
        <input type="text" aria-label={label} placeholder={placeholder} value={value} onChange={(event) => onChange(event.target.value)} />
        {value && <button className="icon-button" type="button" aria-label="Clear search" onClick={(event) => {
            event.currentTarget.parentElement?.querySelector('input')?.focus();
            onChange('');
        }}><X size={16} /></button>}
    </div>;
}
