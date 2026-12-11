import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Shell, StatePanel } from './components/layout';
import { CompanyPage } from './pages/CompanyPage';
import { Dashboard } from './pages/Dashboard';
import './styles.css';

function App() {
    const match = window.location.pathname.match(/^\/companies\/([^/]+)\/?$/);
    if (!match) return <Shell><Dashboard /></Shell>;
    let companyId: string;
    try {
        companyId = decodeURIComponent(match[1]);
    } catch {
        return <Shell><StatePanel title="Invalid company link" description="Return to the portfolio to select a company." /></Shell>;
    }
    return <Shell><CompanyPage companyId={companyId} /></Shell>;
}

const root = document.getElementById('root');
if (root) createRoot(root).render(<StrictMode><App /></StrictMode>);
