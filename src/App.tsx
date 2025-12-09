import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ExtractionView, ToastProvider } from './components/ExtractionView';
import './App.css';

const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            staleTime: 1000 * 60 * 5, // 5 minutes
            retry: 1,
        },
    },
});

function App() {
    return (
        <QueryClientProvider client={queryClient}>
            <ToastProvider>
                <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
                    <ExtractionView />
                </div>
            </ToastProvider>
        </QueryClientProvider>
    );
}

export default App;
